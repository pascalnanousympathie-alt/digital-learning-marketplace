import { authenticateRequest, authErrorResponse } from "../_shared/rbac.js";
import { readBoundedJson } from "../_shared/http.js";
import { withCoverSchema } from "../_shared/product-cover.js";
import { SELLER_PLAN_PROTOCOL, validatePlanCreation, readSellerPlan, planAdmission } from "../_shared/seller-plan.js";

const allowedCategories = new Set(["Business","Numérique","Design","Développement"]);

export function escapeLikePattern(value) {
  return String(value).replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function onRequestPost({ request, env }) {
  let user;
  try {
    user = await authenticateRequest(request, env, { requireTurnstile: true, turnstileAction: "seller_submission" });
  } catch (error) {
    return authErrorResponse(error);
  }

  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return Response.json({ error: "Content-Type application/json requis." }, { status: 415 });
  }

  const planned = new URL(request.url).searchParams.get("protocol")===SELLER_PLAN_PROTOCOL;
  const parsed = await readBoundedJson(request, planned?48*1024:16_384);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Objet produit requis." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const category = typeof body.category === "string" ? body.category : "";
  const price = body.priceMga;
  if (title.length < 4 || title.length > 120 ||
      description.length < 20 || description.length > 5000 ||
      !allowedCategories.has(category) ||
      !Number.isSafeInteger(price) || price < 1000 || price > 100_000_000) {
    return Response.json({ error: "Données produit invalides." }, { status: 400 });
  }

  const requestedId = request.headers.get("Idempotency-Key");
  if (requestedId !== null && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(requestedId)) {
    return Response.json({error:"Identifiant de tentative invalide."},{status:400});
  }

  let plan=null;
  if(planned||body.plan!==undefined){
    if(!planned||!requestedId)return Response.json({error:"Protocole et identifiant de dépôt requis."},{status:400});
    try{plan=await validatePlanCreation(env,body.plan);}
    catch{return Response.json({error:"Lot de fichiers invalide."},{status:400});}
    if(!plan)return Response.json({error:"Dépôt planifié indisponible."},{status:503});
  }
  try {
    // Only the D1-backed admin role may bootstrap the first formation without a paid purchase.
    // The role is loaded by authenticateRequest from D1; token claims never grant this bypass.
    const isAdminBootstrap = user.role === "admin";
    if (!isAdminBootstrap) {
      const eligibility = await env.DB.prepare(`
        SELECT COUNT(DISTINCT p.id) AS completed_count
        FROM purchases p
        JOIN products pr ON pr.id = p.product_id AND pr.status = 'approved'
        JOIN media_assets m ON m.product_id = pr.id
          AND m.review_status = 'approved'
          AND m.media_type = 'video'
        WHERE p.buyer_user_id = ? AND p.status = 'paid'
      `).bind(user.id).first();
      if (!eligibility || Number(eligibility.completed_count) < 1) {
        return Response.json({ error: "Un achat terminé est requis pour proposer un contenu." }, { status: 403 });
      }
    }

    // Optional caller-generated random UUID is also the product ID.
    // D1 enforces uniqueness; replay is owner-scoped and must match
    // every original validated field. Legacy callers are unchanged.
    const id = requestedId || crypto.randomUUID();
    const replay = async () => {
      if (!requestedId) return null;
      const saved = await env.DB.prepare(
        "SELECT p.id,p.title,p.description,p.category,p.price_mga AS priceMga,p.status, "+
        "EXISTS(SELECT 1 FROM media_assets m WHERE m.product_id=p.id) AS hasFiles, "+
        "EXISTS(SELECT 1 FROM media_multipart_uploads u WHERE u.product_id=p.id) AS hasTransfers "+
        "FROM products p WHERE p.id=? AND p.owner_user_id=? LIMIT 1"
      ).bind(id,user.id).first();
      if (!saved) return null;
      if (saved.title!==title||saved.description!==description||saved.category!==category||saved.priceMga!==price||saved.status!=="pending"||saved.hasFiles||saved.hasTransfers) {
        return Response.json({error:"Cette tentative correspond à un dépôt existant. Consultez Mes dépôts."},{status:409,headers:{"Cache-Control":"no-store"}});
      }
      // A planned retry must match every original item. An old client cannot
      // replay a planned product as an ordinary empty deposit.
      const existingPlan=await planAdmission(env.DB,id,"");
      const savedPlan=Number(existingPlan?.count||0)>0?await readSellerPlan(env.DB,id):[];
      const comparable=savedPlan.map(({mediaId,filename,byteSize,cover})=>({mediaId,filename,byteSize,cover}));
      if(JSON.stringify(comparable)!==JSON.stringify(plan||[]))return Response.json({error:"Le lot enregistré ne correspond pas."},{status:409,headers:{"Cache-Control":"no-store"}});
      return Response.json({product:{id,title,category,priceMga:price,status:"pending"},reused:true,...(plan?{planned:true}:{})},{status:200,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
    };
    const prior = await replay();
    if (prior) return prior;
    const auditAction = isAdminBootstrap ? "admin_bootstrap_product_created" : "seller_submission_created";
    const statements = [
      env.DB.prepare(
        "INSERT INTO products (id, owner_user_id, title, description, category, price_mga, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')"
      ).bind(id, user.id, title, description, category, price),
      env.DB.prepare(
        "INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json) VALUES (?, ?, ?, 'product', ?, ?)"
      ).bind(crypto.randomUUID(), user.id, auditAction, id, JSON.stringify({
        status: "pending",
        submissionType: isAdminBootstrap ? "admin_bootstrap" : "seller"
      }))
    ];
    if(plan)for(const [position,item] of plan.entries())statements.push(env.DB.prepare(
      "INSERT INTO seller_submission_items (media_id,product_id,position,filename,byte_size,is_cover) VALUES (?,?,?,?,?,?)"
    ).bind(item.mediaId,id,position,item.filename,item.byteSize,item.cover?1:0));
    try { await env.DB.batch(statements); }
    catch(error) {
      // Unique-key races or a lost D1 acknowledgment cannot create a
      // second product/audit. Only the exact existing owner row can recover.
      const committed = await replay();
      if (committed) return committed;
      if(/Seller draft conflicts with submission/.test(String(error?.message||error)))return Response.json({error:"Le brouillon a changé. Actualisez avant de soumettre."},{status:409,headers:{"Cache-Control":"no-store"}});
      throw error;
    }
    return Response.json({ product: { id, title, category, priceMga: price, status: "pending" },...(plan?{planned:true}:{}) }, {
      status: 201,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ error: "Enregistrement indisponible." }, { status: 503 });
  }
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) {
    return Response.json({ error: "Database binding DB is not configured." }, { status: 503 });
  }
  const url = new URL(request.url);
  const category = url.searchParams.get("category") || "";
  const search = (url.searchParams.get("q") || "").trim().slice(0, 80);
  const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "20", 10) || 20));
  const offset = Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0);
  if (category && !allowedCategories.has(category)) {
    return Response.json({ error: "Invalid category." }, { status: 400 });
  }

  // All refinements apply before LIMIT/OFFSET. SQL expressions are fixed, values bound.
  const format = url.searchParams.get("format") || "all";
  const duration = url.searchParams.get("duration") || "all";
  const sort = url.searchParams.get("sort") || "default";
  const budgetRaw = url.searchParams.get("budget");
  const sortOrders = new Map([
    ["default","p.created_at DESC, p.id ASC"],
    ["price-asc","p.price_mga ASC, p.created_at DESC, p.id ASC"],
    ["price-desc","p.price_mga DESC, p.created_at DESC, p.id ASC"],
    ["title","p.title COLLATE NOCASE ASC, p.id ASC"]
  ]);
  if (!["all","video","documents","mixed"].includes(format) ||
      !["all","short","medium","long"].includes(duration) ||
      !sortOrders.has(sort) ||
      (budgetRaw !== null && (!/^(0|[1-9][0-9]{0,8})$/.test(budgetRaw) || Number(budgetRaw)>100_000_000))) {
    return Response.json({error:"Filtres du catalogue invalides."},{status:400});
  }
  const conditions = ["p.status = 'approved'"];
  const aggregates = [];
  const values = [];
  if (budgetRaw !== null) { conditions.push("p.price_mga <= ?"); values.push(Number(budgetRaw)); }
  if (format === "video" || format === "mixed") aggregates.push("video_count > 0");
  if (format === "documents" || format === "mixed") aggregates.push("document_count > 0");
  // SQLite resolves HAVING duration_seconds against a single media row.
  // Filter the same aggregate returned to the client, including split lessons.
  const videoDuration = "COALESCE(SUM(CASE WHEN m.media_type = 'video' THEN m.duration_seconds ELSE 0 END), 0)";
  if (duration !== "all") {
    aggregates.push("video_count > 0", `${videoDuration} > 0`);
    if (duration === "short") aggregates.push(`${videoDuration} <= 1800`);
    if (duration === "medium") aggregates.push(`${videoDuration} > 1800`, `${videoDuration} <= 7200`);
    if (duration === "long") aggregates.push(`${videoDuration} > 7200`);
  }
  if (category) { conditions.push("p.category = ?"); values.push(category); }
  if (search) {
    conditions.push("(p.title LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\')");
    const pattern = "%" + escapeLikePattern(search) + "%";
    values.push(pattern, pattern);
  }
  values.push(limit, offset);
  const result = await withCoverSchema(hasSchema => env.DB.prepare(`
    SELECT p.id, p.title, p.description, p.category, p.price_mga, p.created_at,
      u.display_name AS seller,
      ${hasSchema?"EXISTS (SELECT 1 FROM media_assets c WHERE c.product_id=p.id AND c.is_cover=1 AND c.review_status='approved') AS has_cover,":""}
      COALESCE(SUM(CASE WHEN m.media_type = 'video' THEN 1 ELSE 0 END), 0) AS video_count,
      COALESCE(SUM(CASE WHEN m.media_type IN ('pdf','document','ebook') THEN 1 ELSE 0 END), 0) AS document_count,
      ${videoDuration} AS duration_seconds,
      COALESCE(SUM(m.byte_size), 0) AS byte_size
    FROM products p
    JOIN users u ON u.id = p.owner_user_id
    LEFT JOIN media_assets m ON m.product_id = p.id AND m.review_status = 'approved' ${hasSchema?"AND m.is_cover=0":""}
    WHERE ${conditions.join(" AND ")}
    GROUP BY p.id
    ${aggregates.length ? "HAVING "+aggregates.join(" AND ") : ""}
    ORDER BY ${sortOrders.get(sort)}
    LIMIT ? OFFSET ?`).bind(...values).all());
  return Response.json({ items: result.results || [], limit, offset, refinementVersion: 1 }, {
    headers: {
      "Cache-Control": "public, max-age=30, s-maxage=60",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
