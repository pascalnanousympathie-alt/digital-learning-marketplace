import { authenticateRequest, authErrorResponse } from "../_shared/rbac.js";
import { readBoundedJson } from "../_shared/http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const RATE_ENV = "MGA_PER_USDT";
const TOKEN_SCALE = 10n ** 18n;
const QUOTE_SCALE = 10n ** 12n; // quote to 6 decimal places; token itself has 18 decimals

function quoteUnits(amountMga, rate) {
  const numerator = BigInt(amountMga) * TOKEN_SCALE;
  const denominator = BigInt(rate) * QUOTE_SCALE;
  const roundedSixDecimals = ((numerator + denominator - 1n) / denominator) * QUOTE_SCALE;
  return roundedSixDecimals.toString();
}
function displayUnits(units) {
  const value = BigInt(units);
  const whole = value / TOKEN_SCALE;
  const fraction = (value % TOKEN_SCALE).toString().padStart(18, "0").slice(0, 6).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export async function onRequestPost({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }


  const idempotencyKey = request.headers.get("idempotency-key") || "";
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(idempotencyKey)) {
    return Response.json({ error: "En-tête Idempotency-Key invalide ou absent." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return Response.json({ error: "Content-Type application/json requis." }, { status: 415 });
  const parsed = await readBoundedJson(request, 4096);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status, headers: { "Cache-Control": "no-store" } });
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body) || !UUID.test(body.productId || "")) return Response.json({ error: "Produit invalide." }, { status: 400 });
  const referralCode = body.referralCode === undefined || body.referralCode === null || body.referralCode === ""
    ? ""
    : typeof body.referralCode === "string" ? body.referralCode.trim().toUpperCase() : null;
  if (referralCode === null || (referralCode && !/^[A-Z0-9-]{4,32}$/i.test(referralCode))) {
    return Response.json({ error: "Code de parrainage invalide." }, { status: 400 });
  }

  if (env.BSC_CHECKOUT_ENABLED !== "true" || env.BSC_LIVE_PAYMENTS_APPROVED !== "true") {
    return Response.json({ error: "Le checkout BNB est désactivé ou non autorisé sur cet environnement." }, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }

  const rate = Number(env[RATE_ENV]);
  const recipient = String(env.BSC_PAYMENT_WALLET || "");
  if (!Number.isSafeInteger(rate) || rate <= 0 || !ADDRESS.test(recipient)) {
    return Response.json({ error: "Paiement crypto non configuré: taux MGA/USDT et adresse de réception BSC requis." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const existing = await env.DB.prepare(`SELECT c.purchase_id AS purchaseId, p.product_id AS productId,
      p.net_paid_mga AS amountMGA, c.chain_id AS chainId, c.token_contract AS tokenContract,
      c.token_decimals AS tokenDecimals, c.expected_amount_display AS amountUSDT,
      c.recipient_address AS recipient, c.status, c.expires_at AS expiresAt
      FROM crypto_payment_attempts c JOIN purchases p ON p.id = c.purchase_id
      WHERE c.buyer_user_id = ? AND c.idempotency_key = ? LIMIT 1`).bind(user.id, idempotencyKey).first();
    if (existing) {
      if (existing.productId !== body.productId) return Response.json({ error: "Clé d'idempotence déjà utilisée pour un autre produit." }, { status: 409 });
      if (existing.status === "pending" && Date.parse(existing.expiresAt) <= Date.now()) {
        return Response.json({ error: "La cotation existante a expiré. Relancez la préparation pour créer une nouvelle commande." }, { status: 409, headers: { "Cache-Control": "no-store" } });
      }
      return Response.json({ checkout: existing, reused: true }, { headers: { "Cache-Control": "no-store" } });
    }

    const product = await env.DB.prepare("SELECT p.id, p.owner_user_id AS ownerId, p.price_mga AS priceMga, owner.role AS ownerRole FROM products p JOIN users owner ON owner.id = p.owner_user_id WHERE p.id = ? AND p.status = 'approved' LIMIT 1").bind(body.productId).first();
    if (!product) return Response.json({ error: "Produit indisponible." }, { status: 404 });
    if (product.ownerId === user.id) return Response.json({ error: "Vous ne pouvez pas acheter votre propre contenu." }, { status: 403 });
    if (product.ownerRole !== "admin") {
      const platformAdmin = await env.DB.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC, id ASC LIMIT 1").first();
      if (!platformAdmin?.id) return Response.json({ error: "Le compte administrateur de la plateforme n'est pas configuré; paiement suspendu." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    let referrerUserId = null;
    if (referralCode) {
      const referrer = await env.DB.prepare("SELECT user_id AS userId FROM referral_codes WHERE code = ? LIMIT 1").bind(referralCode).first();
      if (!referrer || referrer.userId === user.id) {
        return Response.json({ error: "Code de parrainage inconnu ou non applicable." }, { status: 400 });
      }
      referrerUserId = referrer.userId;
    }
    const amountMga = Number(product.priceMga);
    if (!Number.isSafeInteger(amountMga) || amountMga < 1) return Response.json({ error: "Prix du produit invalide." }, { status: 409 });

    const units = quoteUnits(amountMga, rate);
    const amountUSDT = displayUnits(units);
    const purchaseId = crypto.randomUUID();
    const paymentId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const statements = [
      env.DB.prepare(`INSERT INTO purchases (id,buyer_user_id,product_id,gross_amount_mga,discount_amount_mga,net_paid_mga,status) VALUES (?,?,?, ?,0,?,'pending')`).bind(purchaseId,user.id,product.id,amountMga,amountMga),
      env.DB.prepare(`INSERT INTO crypto_payment_attempts (id,purchase_id,buyer_user_id,token_contract,expected_amount_units,expected_amount_display,exchange_rate_mga_per_usdt,recipient_address,idempotency_key,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(paymentId,purchaseId,user.id,TOKEN_CONTRACT,units,amountUSDT,rate,recipient,idempotencyKey,expiresAt),
      env.DB.prepare(`INSERT INTO audit_log (id,actor_user_id,action,resource_type,resource_id,metadata_json) VALUES (?,?,'crypto_checkout_created','purchase',?,?)`).bind(crypto.randomUUID(),user.id,purchaseId,JSON.stringify({ chainId:56, token:"BSC-USD", amountMga, amountUSDT, rateMGAperUSDT: rate, referred: Boolean(referrerUserId) }))
    ];
    if (referrerUserId) {
      statements.push(env.DB.prepare(`INSERT INTO referral_attributions (id, purchase_id, buyer_user_id, referrer_user_id, referral_code)
        SELECT ?, ?, ?, ?, ? WHERE EXISTS(SELECT 1 FROM purchases WHERE id = ? AND buyer_user_id = ? AND status = 'pending')`).bind(
        crypto.randomUUID(), purchaseId, user.id, referrerUserId, referralCode, purchaseId, user.id
      ));
    }
    await env.DB.batch(statements);
    return Response.json({ checkout: { purchaseId, chainId:56, chainName:"BNB Smart Chain", tokenSymbol:"BSC-USD", tokenContract:TOKEN_CONTRACT, tokenDecimals:18, amountMGA:amountMga, amountUSDT, recipient, status:"pending", expiresAt, paymentInitiation:"wallet_transfer_required" }, reused:false }, { status:201, headers:{ "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff" } });
  } catch {
    // Two requests can pass the initial SELECT concurrently. The unique
    // (buyer_user_id, idempotency_key) constraint prevents duplicate orders;
    // after a losing insert, recover the winner's persisted quote instead of
    // returning a misleading 503 to the same buyer.
    try {
      const racedCheckout = await env.DB.prepare(`SELECT c.purchase_id AS purchaseId, p.product_id AS productId,
        p.net_paid_mga AS amountMGA, c.chain_id AS chainId, c.token_contract AS tokenContract,
        c.token_decimals AS tokenDecimals, c.expected_amount_display AS amountUSDT,
        c.recipient_address AS recipient, c.status, c.expires_at AS expiresAt
        FROM crypto_payment_attempts c JOIN purchases p ON p.id = c.purchase_id
        WHERE c.buyer_user_id = ? AND c.idempotency_key = ? LIMIT 1`).bind(user.id, idempotencyKey).first();

      if (racedCheckout) {
        if (racedCheckout.productId !== body.productId) {
          return Response.json({ error: "Clé d'idempotence déjà utilisée pour un autre produit." }, {
            status: 409, headers: { "Cache-Control": "no-store" }
          });
        }
        if (racedCheckout.status === "pending" && Date.parse(racedCheckout.expiresAt) <= Date.now()) {
          return Response.json({ error: "La cotation existante a expiré. Relancez la préparation pour créer une nouvelle commande." }, {
            status: 409, headers: { "Cache-Control": "no-store" }
          });
        }
        return Response.json({ checkout: racedCheckout, reused: true }, {
          headers: { "Cache-Control": "no-store" }
        });
      }
    } catch {
      // Keep the original fail-closed response if the recovery read also fails.
    }
    return Response.json({ error: "Création de commande crypto indisponible." }, { status:503, headers:{ "Cache-Control":"no-store" } });
  }
}
