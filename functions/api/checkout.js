import { authenticateRequest, authErrorResponse } from "../_shared/rbac.js";

const PROVIDERS = new Set(["mvola", "orange_money", "airtel_money"]);
const UUID = /^[0-9a-f-]{36}$/i;

export async function onRequestPost({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }

  const idempotencyKey = request.headers.get("idempotency-key") || "";
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(idempotencyKey)) {
    return Response.json({ error: "En-tête Idempotency-Key invalide ou absent." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return Response.json({ error: "Content-Type application/json requis." }, { status: 415 });
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > 4096) return Response.json({ error: "Requête trop volumineuse." }, { status: 413 });
  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4096) return Response.json({ error: "Requête trop volumineuse." }, { status: 413 });
    body = JSON.parse(raw);
  } catch { return Response.json({ error: "Corps JSON invalide." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body) || !UUID.test(body.productId || "") || !PROVIDERS.has(body.provider)) {
    return Response.json({ error: "Produit ou prestataire invalide." }, { status: 400 });
  }

  try {
    const existing = await env.DB.prepare(`
      SELECT pa.purchase_id AS purchaseId, p.product_id AS productId, pa.merchant_reference AS merchantReference,
        pa.provider, pa.expected_amount_mga AS amountMGA, pa.currency, pa.status,
        pa.expires_at AS expiresAt
      FROM payment_attempts pa JOIN purchases p ON p.id = pa.purchase_id
      WHERE pa.buyer_user_id = ? AND pa.idempotency_key = ? LIMIT 1
    `).bind(user.id, idempotencyKey).first();
    if (existing) {
      if (existing.productId !== body.productId) return Response.json({ error: "Cette clé d'idempotence est déjà liée à un autre produit." }, { status: 409 });
      if (existing.provider !== body.provider) return Response.json({ error: "Cette clé d'idempotence est déjà liée à un autre prestataire." }, { status: 409 });
      return Response.json({ checkout: existing, reused: true }, { headers: { "Cache-Control": "no-store" } });
    }

    const product = await env.DB.prepare(`
      SELECT id, owner_user_id AS ownerId, price_mga AS priceMga
      FROM products WHERE id = ? AND status = 'approved' LIMIT 1
    `).bind(body.productId).first();
    if (!product) return Response.json({ error: "Produit indisponible." }, { status: 404 });
    if (product.ownerId === user.id) return Response.json({ error: "Vous ne pouvez pas acheter votre propre contenu." }, { status: 403 });
    const amount = Number(product.priceMga);
    if (!Number.isSafeInteger(amount) || amount < 1) return Response.json({ error: "Prix du produit invalide." }, { status: 409 });

    const purchaseId = crypto.randomUUID();
    const attemptId = crypto.randomUUID();
    const merchantReference = `AN-${crypto.randomUUID().replaceAll("-", "").toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO purchases
        (id, buyer_user_id, product_id, gross_amount_mga, discount_amount_mga, net_paid_mga, status)
        VALUES (?, ?, ?, ?, 0, ?, 'pending')`).bind(purchaseId, user.id, product.id, amount, amount),
      env.DB.prepare(`INSERT INTO payment_attempts
        (id, purchase_id, buyer_user_id, provider, merchant_reference, idempotency_key, expected_amount_mga, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(attemptId, purchaseId, user.id, body.provider, merchantReference, idempotencyKey, amount, expiresAt),
      env.DB.prepare(`INSERT INTO audit_log
        (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        VALUES (?, ?, 'checkout_created', 'purchase', ?, ?)`).bind(crypto.randomUUID(), user.id, purchaseId, JSON.stringify({ provider: body.provider, amountMGA: amount, currency: "MGA" }))
    ]);
    return Response.json({ checkout: {
      purchaseId, merchantReference, provider: body.provider, amountMGA: amount,
      currency: "MGA", status: "pending", expiresAt,
      paymentInitiation: "provider_adapter_required"
    }, reused: false }, { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ error: "Création de commande indisponible." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
