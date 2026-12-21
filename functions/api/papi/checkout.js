import { ANQA_MODE } from "../../_shared/candidate-workspace-mode.js";
import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";
import { readBoundedJson } from "../../_shared/http.js";
import {
  createPapiPaymentLink,
  validPapiFee,
  allowedSandboxAttempt,
  papiSandboxEnabled,
  PAPI_PROVIDERS,
  readPapiPaymentLink,
  validatePapiSandboxStatus
} from "../../_shared/papi.js";
import { recordPapiPaymentStatus } from "../../_shared/papi-settlement.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANQA_QA_AMOUNT = 1000;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9._:-]{8,128}$/;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function providerValue(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

async function findAttempt(DB, userId, key) {
  return DB.prepare(`
    SELECT a.*, p.product_id AS productId,
      p.status AS purchaseStatus, p.net_paid_mga AS netPaidMGA,
      buyer.display_name AS client_name,
      ('Académie Numérique — ' || pr.title) AS description
    FROM papi_payment_attempts a
    JOIN purchases p ON p.id = a.purchase_id
    JOIN products pr ON pr.id = p.product_id
    JOIN users buyer ON buyer.id = a.buyer_user_id
    WHERE a.buyer_user_id = ? AND a.idempotency_key = ?
    LIMIT 1
  `).bind(userId, key).first();
}

async function markAttemptBlocked(DB, attempt, code) {
  await DB.prepare(`
    UPDATE papi_payment_attempts
    SET status = 'blocked', is_test_mode = 0, last_error_code = ?, updated_at = ?
    WHERE id = ? AND status IN ('initiating','pending','expired','disabled')
  `).bind(code, new Date().toISOString(), attempt.id).run();
}

function reconciliationRequired() {
  return json({error:"Simulation déjà initiée. Rapprochement requis avant toute nouvelle action."},409);
}

async function resumeAttempt(env, attempt, requestedProvider, publicBaseUrl, freshAttemptId = null) {
  if (!allowedSandboxAttempt(env, attempt)) return json({ error: "Commande indisponible." }, 404);
  if (env.ACADEMIE_RUNTIME_MODE === ANQA_MODE &&
      (attempt.amount_mga !== ANQA_QA_AMOUNT || attempt.netPaidMGA !== ANQA_QA_AMOUNT)) {
    return reconciliationRequired();
  }
  // Provider success is historical; the current purchase controls entitlement.
  if (["refunded", "chargeback"].includes(attempt.purchaseStatus)) {
    return json({ status: attempt.purchaseStatus, purchaseId: attempt.purchase_id, error: "Cet achat a été annulé après remboursement ou contestation. Le contenu reste verrouillé." }, 409);
  }
  if (attempt.purchaseStatus === "paid") {
    return json({ status: "paid", purchaseId: attempt.purchase_id, reused: true });
  }
  if (attempt.purchaseStatus !== "pending" || attempt.status === "paid") {
    return json({ status: "blocked", purchaseId: attempt.purchase_id, error: "État de commande incohérent. Rapprochement nécessaire." }, 409);
  }
  if (attempt.status === "blocked") {
    return json({ error: "Paiement suspendu: cette référence Papi n'a pas été vérifiée comme sandbox." }, 503);
  }
  if (attempt.status === "failed") {
    return json({ error: "Cette tentative Papi a échoué. Vérifiez son statut avant de créer une nouvelle commande." }, 409);
  }

  if (attempt.payment_link && attempt.notification_token &&
      ["pending", "expired", "disabled"].includes(attempt.status)) {
    const data = await readPapiPaymentLink(env, attempt.merchant_reference);
    if (!validatePapiSandboxStatus(data, attempt) ||
        (env.ACADEMIE_RUNTIME_MODE === ANQA_MODE && data.paymentLink !== attempt.payment_link)) {
      await markAttemptBlocked(env.DB, attempt, data?.isTestMode === false ? "papi_live_shop_rejected" : "papi_status_mismatch");
      return json({ error: "Le statut Papi ne confirme pas une cotation sandbox cohérente. Aucun accès n'a été débloqué." }, 503);
    }
    if (data.linkStatus === "PAID" && data.paymentStatus === "SUCCESS") {
      if (validPapiFee(data.fee, Number(attempt.amount_mga))) {
        const settled = await recordPapiPaymentStatus(env, attempt, data, {
          rawBody: new TextEncoder().encode(JSON.stringify(data)),
          paymentReference: data.papiPaymentReference,
          paymentStatus: "SUCCESS",
          paymentMethod: data.paymentMethod,
          providerFeeMGA: data.fee
        });
        if (settled.status === "paid") return json({ status: "paid", purchaseId: attempt.purchase_id, reused: true });
      }
      return json({
        status: "confirming",
        purchaseId: attempt.purchase_id,
        message: "Papi indique un paiement réussi; le callback signé contenant les frais doit encore être rapproché."
      }, 202);
    }
    if (data.linkStatus === "EXPIRED" || data.linkStatus === "DISABLED") {
      await env.DB.prepare(`
        UPDATE papi_payment_attempts
        SET status = ?, payment_status = ?, updated_at = ?
        WHERE id = ? AND status = 'pending'
      `).bind(data.linkStatus === "EXPIRED" ? "expired" : "disabled",
        data.paymentStatus || null, new Date().toISOString(), attempt.id).run();
      // The authenticated GET has confirmed that the previous link is not
      // paid. Papi permits a new link under the same merchant reference only
      // after the former link is expired or disabled.
    } else {
      return json({
        status: "pending",
        purchaseId: attempt.purchase_id,
        provider: attempt.provider,
        paymentLink: attempt.payment_link,
        expiresAt: attempt.expires_at,
        reused: true
      });
    }
  }

  // Only the invocation that committed this new attempt may contact ANQA by POST.
  // A lost response, expired link or concurrent resume requires reconciliation.
  if (env.ACADEMIE_RUNTIME_MODE === ANQA_MODE &&
      (!freshAttemptId || attempt.id !== freshAttemptId || attempt.status !== "initiating")) {
    return reconciliationRequired();
  }
  const created = await createPapiPaymentLink(env, {
    amount: Number(attempt.amount_mga),
    reference: attempt.merchant_reference,
    clientName: attempt.client_name,
    description: attempt.description,
    provider: requestedProvider,
    publicBaseUrl
  });
  const data = await readPapiPaymentLink(env, attempt.merchant_reference);
  const candidate = {
    ...attempt,
    notification_token: created.notificationToken
  };
  if (!validatePapiSandboxStatus(data, candidate) ||
      data.linkStatus !== "ACTIVE" ||
      data.notificationToken !== created.notificationToken ||
      data.paymentLink !== created.paymentLink ||
      Number(data.amount) !== Number(attempt.amount_mga)) {
    await markAttemptBlocked(env.DB, attempt, data?.isTestMode === false ? "papi_live_shop_rejected" : "papi_sandbox_readback_invalid");
    return json({ error: "Papi n'a pas confirmé le mode sandbox et les données exactes du paiement. Aucun lien n'a été transmis." }, 503);
  }

  const expiryMs = Number(data.linkExpirationDateTime);
  if (!Number.isSafeInteger(expiryMs) || expiryMs <= Date.now()) {
    await markAttemptBlocked(env.DB, attempt, "papi_expiry_invalid");
    return json({ error: "La date d'expiration du lien Papi est invalide." }, 503);
  }
  const expiresAt = new Date(expiryMs).toISOString();
  const saved = await env.DB.prepare(`
    UPDATE papi_payment_attempts
    SET payment_link = ?, notification_token = ?, status = 'pending',
        payment_status = ?, is_test_mode = 1, expires_at = ?,
        last_error_code = NULL, updated_at = ?
    WHERE id = ? AND buyer_user_id = ? AND status IN ('initiating','pending','expired','disabled')
  `).bind(
    created.paymentLink,
    created.notificationToken,
    data.paymentStatus || null,
    expiresAt,
    new Date().toISOString(),
    attempt.id,
    attempt.buyer_user_id
  ).run();
  if (Number(saved?.meta?.changes || 0) !== 1) {
    const current = await findAttempt(env.DB, attempt.buyer_user_id, attempt.idempotency_key);
    if (current && ["refunded", "chargeback"].includes(current.purchaseStatus)) {
      return json({ status: current.purchaseStatus, purchaseId: attempt.purchase_id, error: "Cet achat a été annulé après remboursement ou contestation. Le contenu reste verrouillé." }, 409);
    }
    if (current?.purchaseStatus === "paid") {
      return json({ status: "paid", purchaseId: attempt.purchase_id, reused: true });
    }
    if (current?.purchaseStatus !== "pending" || current?.status !== "pending" || current?.payment_link !== created.paymentLink) {
      return json({ error: "Le lien sandbox n'a pas pu être enregistré de façon idempotente." }, 503);
    }
  }
  return json({
    status: "pending",
    purchaseId: attempt.purchase_id,
    provider: attempt.provider,
    amountMGA: Number(attempt.amount_mga),
    currency: "MGA",
    paymentLink: created.paymentLink,
    expiresAt,
    isTestMode: true,
    reused: false
  }, 201);
}

export async function onRequestPost({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (!papiSandboxEnabled(env)) {
    return json({ error: "Le checkout Papi sandbox n'est pas configuré sur cet environnement." }, 503);
  }
  if (!env?.DB || typeof env.DB.batch !== "function") return json({ error: "Base de données indisponible." }, 503);

  const anqa = env.ACADEMIE_RUNTIME_MODE === ANQA_MODE;
  if (anqa && user.id !== env.CANDIDATE_QA_USER_ID) return json({ error: "Accès réservé aux tests." }, 403);
  const key = request.headers.get("idempotency-key") || "";
  if (!IDEMPOTENCY_KEY.test(key)) return json({ error: "En-tête Idempotency-Key invalide ou absent." }, 400);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ error: "Content-Type application/json requis." }, 415);
  }
  const parsed = await readBoundedJson(request, 2048);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(field => !["productId", "provider", "referralCode", "purchaseId"].includes(field))) {
    return json({ error: "Données de checkout invalides." }, 400);
  }

  if (body.purchaseId !== undefined) {
    if (Object.keys(body).length !== 1 || !UUID.test(body.purchaseId || "")) {
      return json({ error: "Identifiant de commande de reprise invalide." }, 400);
    }
    const existingPurchase = await env.DB.prepare(`
      SELECT a.*, p.product_id AS productId, p.status AS purchaseStatus,
        p.net_paid_mga AS netPaidMGA,
        buyer.display_name AS client_name,
        ('Académie Numérique — ' || pr.title) AS description
      FROM papi_payment_attempts a
      JOIN purchases p ON p.id = a.purchase_id
      JOIN products pr ON pr.id = p.product_id
      JOIN users buyer ON buyer.id = a.buyer_user_id
      WHERE a.purchase_id = ? AND a.buyer_user_id = ?
      LIMIT 1
    `).bind(body.purchaseId, user.id).first();
    if (!existingPurchase) return json({ error: "Commande Papi introuvable." }, 404);
    return await resumeAttempt(env, existingPurchase, existingPurchase.provider, new URL(request.url).origin);
  }

  if (!UUID.test(body.productId || "") ||
      !["productId", "provider", "referralCode"].every(field => Object.hasOwn(body, field) || field === "referralCode")) {
    return json({ error: "Identifiants de commande invalides." }, 400);
  }
  const provider = providerValue(body.provider);
  if (anqa && (provider !== "MVOLA" || body.productId !== env.CANDIDATE_QA_PRODUCT_ID || body.referralCode)) {
    return json({ error: "Commande hors du périmètre de test." }, 403);
  }
  if (!PAPI_PROVIDERS.includes(provider)) {
    return json({ error: "Moyen de paiement Papi non autorisé." }, 400);
  }
  const referralCode = body.referralCode === undefined || body.referralCode === null || body.referralCode === ""
    ? ""
    : typeof body.referralCode === "string" ? body.referralCode.trim().toUpperCase() : null;
  if (referralCode === null || (referralCode && !/^[A-Z0-9-]{4,32}$/.test(referralCode))) {
    return json({ error: "Code de parrainage invalide." }, 400);
  }

  try {
    let attempt = await findAttempt(env.DB, user.id, key);
    if (attempt) {
      if (attempt.productId !== body.productId ||
          attempt.provider !== provider) {
        return json({ error: "Cette clé d'idempotence est déjà liée à un autre produit ou moyen de paiement." }, 409);
      }
      return await resumeAttempt(env, attempt, provider, new URL(request.url).origin);
    }

    const product = await env.DB.prepare(`
      SELECT p.id, p.owner_user_id AS ownerId, p.title, p.price_mga AS priceMga,
        owner.role AS ownerRole
      FROM products p
      JOIN users owner ON owner.id = p.owner_user_id
      WHERE p.id = ? AND p.status = 'approved'
      LIMIT 1
    `).bind(body.productId).first();
    if (!product) return json({ error: "Produit indisponible." }, 404);
    if (product.ownerId === user.id) return json({ error: "Vous ne pouvez pas acheter votre propre contenu." }, 403);
    if (product.ownerRole !== "admin") {
      const platformAdmin = await env.DB.prepare(
        "SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC, id ASC LIMIT 1"
      ).first();
      if (!platformAdmin?.id) return json({ error: "Le compte administrateur de la plateforme n'est pas configuré; paiement suspendu." }, 503);
    }

    const amountMGA = Number(product.priceMga);
    if (anqa && (amountMGA !== ANQA_QA_AMOUNT || product.ownerRole !== "admin")) {
      return json({error:"Formation de test hors périmètre."},409);
    }
    if (!Number.isSafeInteger(amountMGA) || amountMGA < 300) {
      return json({ error: "Le montant doit être un nombre entier MGA supérieur ou égal à 300." }, 409);
    }

    let referrerUserId = null;
    if (referralCode) {
      const referrer = await env.DB.prepare(
        "SELECT user_id AS userId FROM referral_codes WHERE code = ? LIMIT 1"
      ).bind(referralCode).first();
      if (!referrer || referrer.userId === user.id) {
        return json({ error: "Code de parrainage inconnu ou non applicable." }, 400);
      }
      referrerUserId = referrer.userId;
    }

    const purchaseId = crypto.randomUUID();
    const attemptId = crypto.randomUUID();
    const merchantReference = "AN-" + purchaseId;
    const description = ("Académie Numérique — " + String(product.title || "Contenu numérique")).slice(0, 255);
    const now = new Date().toISOString();
    // D1 serializes this conditional insert in the batch. The attempt FK
    // aborts the whole batch if another key already reserved the fixture.
    const statements = [
      anqa ? env.DB.prepare(`
        INSERT INTO purchases
          (id, buyer_user_id, product_id, gross_amount_mga,
           discount_amount_mga, net_paid_mga, provider_fee_mga, status)
        SELECT ?, ?, id, price_mga, 0, price_mga, 0, 'pending'
        FROM products WHERE id = ? AND status = 'approved' AND price_mga = ?
          AND owner_user_id = ? AND currency = 'MGA'
          AND EXISTS (SELECT 1 FROM users WHERE id = products.owner_user_id AND role = 'admin')
          AND NOT EXISTS (SELECT 1 FROM purchases WHERE product_id = ?)
      `).bind(purchaseId,user.id,product.id,amountMGA,product.ownerId,product.id)
      : env.DB.prepare(`
        INSERT INTO purchases
          (id, buyer_user_id, product_id, gross_amount_mga,
           discount_amount_mga, net_paid_mga, provider_fee_mga, status)
        VALUES (?, ?, ?, ?, 0, ?, 0, 'pending')
      `).bind(purchaseId, user.id, product.id, amountMGA, amountMGA),
      env.DB.prepare(`
        INSERT INTO papi_payment_attempts
          (id, purchase_id, buyer_user_id, merchant_reference,
           idempotency_key, provider, amount_mga, currency, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'MGA', 'initiating')
      `).bind(attemptId, purchaseId, user.id, merchantReference, key, provider, amountMGA),
      env.DB.prepare(`
        INSERT INTO audit_log
          (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        VALUES (?, ?, 'papi_sandbox_checkout_created', 'purchase', ?, ?)
      `).bind(
        crypto.randomUUID(), user.id, purchaseId,
        JSON.stringify({ provider, amountMGA, currency: "MGA", isTestModeRequired: true })
      )
    ];
    if (referrerUserId) {
      statements.push(env.DB.prepare(`
        INSERT INTO referral_attributions
          (id, purchase_id, buyer_user_id, referrer_user_id, referral_code)
        SELECT ?, ?, ?, ?, ?
        WHERE EXISTS (
          SELECT 1 FROM purchases
          WHERE id = ? AND buyer_user_id = ? AND status = 'pending'
        )
      `).bind(crypto.randomUUID(), purchaseId, user.id, referrerUserId,
        referralCode, purchaseId, user.id));
    }
    try {
      await env.DB.batch(statements);
    } catch {
      const raced = await findAttempt(env.DB, user.id, key);
      if (anqa && !raced && await env.DB.prepare(
        "SELECT 1 FROM purchases WHERE product_id = ? LIMIT 1"
      ).bind(product.id).first()) return reconciliationRequired();
      if (!raced) return json({ error: "Création du checkout Papi indisponible." }, 503);
      if (raced.productId !== body.productId || raced.provider !== provider) {
        return json({ error: "Cette clé d'idempotence est déjà liée à un autre produit ou moyen de paiement." }, 409);
      }
      return await resumeAttempt(env, raced, provider, new URL(request.url).origin);
    }

    attempt = await findAttempt(env.DB, user.id, key);
    if (!attempt || attempt.id !== attemptId) return json({ error: "Checkout Papi non enregistré." }, 503);
    return await resumeAttempt(env, attempt, provider, new URL(request.url).origin, attemptId);
  } catch {
    return json({ error: "Le checkout Papi sandbox est momentanément indisponible. Aucun contenu n'a été débloqué." }, 503);
  }
}
