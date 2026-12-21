import { approvedPolicy } from "../../_shared/media-scan-policy.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../../../config/private-media-scan-policy.js";
import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../_shared/rbac.js";
import { readBoundedJson } from "../../_shared/http.js";
import { withCoverSchema } from "../../_shared/product-cover.js";
import { planAdmission, readSellerPlan } from "../../_shared/seller-plan.js";

// Shared predicate for UI readiness and the mandatory approval check.
// Only return a boolean-like flag, never the inspection hash or storage key.
const missingInspection = `i.id IS NULL
  OR i.status != 'clean'
  OR i.scanner_name IS NULL
  OR length(trim(i.scanner_name)) = 0
  OR i.scanner_version IS NULL
  OR length(trim(i.scanner_version)) = 0
  OR i.signature_database_version IS NULL
  OR length(trim(i.signature_database_version)) = 0
  OR i.sha256 IS NULL
  OR length(i.sha256) != 64
  OR i.sha256 GLOB '*[^0-9a-f]*'
  OR i.scanned_at IS NULL
  OR length(trim(i.scanned_at)) = 0
  OR i.bytes_scanned IS NULL
  OR i.bytes_scanned <= 0
  OR i.bytes_scanned != m.byte_size
  OR i.scan_complete IS NOT 1
  OR i.limits_exceeded IS NOT 0
  OR (m.media_type = 'video' AND COALESCE(m.duration_seconds, 0) <= 0)`;

const REVIEW_ROLES = ["moderator", "admin"];

async function getReviewer(request, env) {
  const user = await authenticateRequest(request, env);
  return hasAnyRole(user, REVIEW_ROLES) ? user : null;
}

export async function onRequestGet({ request, env }) {
  let reviewer;
  try {
    reviewer = await getReviewer(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!reviewer) return forbiddenResponse();

  try {
    const result = await env.DB.prepare(`
      SELECT p.id, p.title, p.description, p.category, p.price_mga AS priceMGA,
        p.created_at AS createdAt, u.display_name AS seller
      FROM products p
      JOIN users u ON u.id = p.owner_user_id
      WHERE p.status = 'pending'
      ORDER BY p.created_at ASC
      LIMIT 100
    `).all();
    const products = result.results || [];
    if (products.length === 0) {
      return Response.json({ items: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const placeholders = products.map(() => "?").join(",");
    const mediaResult = await withCoverSchema(hasSchema=>env.DB.prepare(`
      SELECT m.product_id AS productId, m.id, m.media_type AS mediaType,
        m.original_filename AS filename, m.mime_type AS mimeType,
        m.byte_size AS byteSize, m.duration_seconds AS durationSeconds,
        m.review_status AS reviewStatus,
        ${hasSchema?"m.is_cover AS cover,":""}
        i.status AS scanStatus, i.scanned_at AS scannedAt,
        i.scanner_name AS scannerName, i.scan_complete AS scanComplete,
        i.bytes_scanned AS bytesScanned,
        CASE WHEN NOT (${missingInspection}) THEN 1 ELSE 0 END AS inspectionVerified,
        j.status AS scanJobStatus
      FROM media_assets m
      LEFT JOIN media_inspections i ON i.media_id = m.id
      LEFT JOIN media_scan_jobs j ON j.id = (
        SELECT latest.id
        FROM media_scan_jobs latest
        WHERE latest.media_id = m.id
        ORDER BY latest.created_at DESC
        LIMIT 1
      )
      WHERE m.product_id IN (${placeholders})
      ORDER BY m.created_at ASC
    `).bind(...products.map((product) => product.id)).all());

    const mediaByProduct = new Map();
    for (const media of mediaResult.results || []) {
      const items = mediaByProduct.get(media.productId) || [];
      items.push(media);
      mediaByProduct.set(media.productId, items);
    }
    const items = products.map((product) => ({
      ...product,
      media: mediaByProduct.get(product.id) || []
    }));
    return Response.json({ items, scanPolicyApproved: approvedPolicy(PRIVATE_MEDIA_SCAN_POLICY, env) }, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return Response.json({ error: "Impossible de charger la file de modération." }, {
      status: 500,
      headers: { "Cache-Control": "no-store" }
    });
  }
}

export async function onRequestPost({ request, env }) {
  let reviewer;
  try {
    reviewer = await getReviewer(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!reviewer) return forbiddenResponse();

  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return Response.json({ error: "Content-Type application/json requis." }, { status: 415 });
  }

  const parsed = await readBoundedJson(request, 8192);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Objet de modération requis." }, { status: 400 });
  }

  const productId = typeof body.productId === "string" ? body.productId.trim() : "";
  const decision = body.decision;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!productId || productId.length > 128 || !["approved", "rejected"].includes(decision)) {
    return Response.json({ error: "Identifiant ou décision invalide." }, { status: 400 });
  }
  if (reason.length > 1000 || (decision === "rejected" && reason.length < 5)) {
    return Response.json({ error: "Un motif de refus (5 à 1000 caractères) est requis." }, { status: 400 });
  }

  if (decision === "approved") {
    let uninspectedMedia;
    try {
      const plan=await planAdmission(env.DB,productId,"");
      if(Number(plan?.count||0)>0){
        const items=await readSellerPlan(env.DB,productId);
        if(items.length!==Number(plan.count)||items.some(item=>item.state!=="recorded")){
          return Response.json({error:"Approbation bloquée : tous les fichiers du lot doivent être enregistrés."},{status:409,headers:{"Cache-Control":"no-store"}});
        }
      }
      uninspectedMedia = await withCoverSchema(hasSchema=>env.DB.prepare(`
        SELECT
          (SELECT COUNT(*) FROM media_assets WHERE product_id = ?${hasSchema?" AND is_cover=0":""}) AS media_count,
          ${hasSchema?"EXISTS (SELECT 1 FROM media_multipart_uploads WHERE product_id = ? AND is_cover=1) AS unfinished_cover,":""}
          (
            SELECT m.id
            FROM media_assets m
            LEFT JOIN media_inspections i ON i.media_id = m.id
            WHERE m.product_id = ?
              AND (
                ${missingInspection}
              )
            LIMIT 1
          ) AS uninspected_media_id
      `).bind(productId, ...(hasSchema?[productId]:[]), productId).first());
    } catch {
      return Response.json({ error: "Vérification de sécurité des fichiers indisponible." }, {
        status: 503,
        headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    if (Number(uninspectedMedia?.media_count || 0) < 1) {
      return Response.json({ error: "Approbation bloquée : ajoutez au moins un fichier (vidéo, PDF ou document) avant de publier ce contenu." }, {
        status: 409,
        headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    if (uninspectedMedia?.unfinished_cover) {
      return Response.json({error:"Approbation bloquée : le transfert de la couverture n’est pas terminé."},{status:409,headers:{"Cache-Control":"no-store"}});
    }
    if (uninspectedMedia?.uninspected_media_id) {
      return Response.json({ error: "Approbation bloquée : chaque fichier doit d'abord réussir l'inspection de sécurité." }, {
        status: 409,
        headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
  }

  const reviewedAt = new Date().toISOString();
  const eventId = crypto.randomUUID();
  const storedReason = reason || null;
  try {
    // D1 batch is atomic. A unique per-request timestamp prevents a second reviewer
    // from recording an event after another request has already changed the product.
    const results = await env.DB.batch([
      env.DB.prepare(`
        UPDATE products
        SET status = ?, rejection_reason = ?, reviewed_at = ?
        WHERE id = ? AND status = 'pending'
      `).bind(decision, storedReason, reviewedAt, productId),
      env.DB.prepare(`
        UPDATE media_assets
        SET review_status = ?
        WHERE product_id = ?
          AND EXISTS (
            SELECT 1 FROM products
            WHERE id = ? AND status = ? AND reviewed_at = ?
          )
      `).bind(decision, productId, productId, decision, reviewedAt),
      env.DB.prepare(`
        INSERT INTO moderation_events
          (id, product_id, moderator_user_id, action, reason)
        SELECT ?, ?, ?, ?, ?
        WHERE EXISTS (
          SELECT 1 FROM products
          WHERE id = ? AND status = ? AND reviewed_at = ?
        )
      `).bind(eventId, productId, reviewer.id, decision, storedReason, productId, decision, reviewedAt)
    ]);

    const eventChanges = Number(results?.[2]?.meta?.changes || 0);
    if (eventChanges !== 1) {
      return Response.json({ error: "Contenu introuvable ou déjà traité." }, {
        status: 409,
        headers: { "Cache-Control": "no-store" }
      });
    }
    return Response.json({ ok: true, productId, status: decision, reviewedAt }, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return Response.json({ error: "La décision de modération n'a pas été enregistrée." }, {
      status: 500,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
