import {
  allowedSandboxAttempt,
  papiSandboxEnabled,
  readPapiCallbackBody,
  readPapiPaymentLink,
  validatePapiSandboxStatus,
  validMerchantReference,
  verifyPapiSignature
} from "../../_shared/papi.js";
import { assertSamePapiSettlement, PapiSettlementConflict, recordPapiPaymentStatus } from "../../_shared/papi-settlement.js";

const PROVIDERS = new Set(["MVOLA", "ORANGE_MONEY", "AIRTEL_MONEY", "BRED"]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

export async function onRequestPost({ request, env }) {
  if (!papiSandboxEnabled(env)) {
    return json({ error: "Notification Papi désactivée: application sandbox non configurée." }, 503);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "Content-Type application/json requis." }, 415);
  }

  let rawBody;
  try { rawBody = await readPapiCallbackBody(request); }
  catch { return json({ error: "Corps de notification invalide ou trop volumineux." }, 413); }

  const signature = request.headers.get("x-papi-signature") || "";
  if (!await verifyPapiSignature(rawBody, signature, env.PAPI_SANDBOX_SIGNING_SECRET)) {
    return json({ error: "Signature Papi invalide ou expirée." }, 401);
  }

  let payload;
  try { payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBody)); }
  catch { return json({ error: "JSON de notification invalide." }, 400); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return json({ error: "Structure de notification invalide." }, 400);
  }

  const {
    paymentStatus, paymentMethod, currency, amount, fee,
    merchantPaymentReference, paymentReference, notificationToken
  } = payload;
  if (!validMerchantReference(merchantPaymentReference) ||
      typeof notificationToken !== "string" || notificationToken.length < 16 || notificationToken.length > 128 ||
      typeof paymentReference !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(paymentReference) ||
      !["PENDING", "SUCCESS", "FAILED"].includes(paymentStatus) ||
      !PROVIDERS.has(paymentMethod) ||
      currency !== "MGA" ||
      !Number.isSafeInteger(amount) || amount < 300 ||
      !Number.isSafeInteger(fee) || fee < 0 || fee > amount) {
    return json({ error: "Champs de notification Papi invalides." }, 422);
  }

  try {
    const attempt = await env.DB.prepare(`
      SELECT a.*, p.product_id AS productId FROM papi_payment_attempts a
      JOIN purchases p ON p.id = a.purchase_id AND p.buyer_user_id = a.buyer_user_id
      WHERE merchant_reference = ? AND notification_token = ?
        AND is_test_mode = 1
      LIMIT 1
    `).bind(merchantPaymentReference, notificationToken).first();
    if (!attempt || !allowedSandboxAttempt(env, attempt)) return json({ error: "Référence ou token de notification inconnu." }, 404);
    if (Number(attempt.amount_mga) !== amount ||
        (attempt.provider && attempt.provider !== paymentMethod)) {
      return json({ error: "Montant ou fournisseur différent de la commande." }, 409);
    }
    if (attempt.status === "paid") {
      assertSamePapiSettlement(attempt, payload);
      return json({ received: true, status: "paid", duplicate: true });
    }

    const statusData = await readPapiPaymentLink(env, merchantPaymentReference);
    if (!validatePapiSandboxStatus(statusData, attempt) ||
        statusData.papiPaymentReference !== paymentReference ||
        statusData.paymentStatus !== paymentStatus ||
        statusData.paymentMethod !== paymentMethod ||
        Number(statusData.amount) !== amount ||
        (statusData.fee != null && statusData.fee !== fee) ||
        statusData.currency !== currency) {
      return json({ error: "La relecture Papi ne correspond pas à la notification signée." }, 409);
    }
    if (paymentStatus === "SUCCESS" &&
        (statusData.linkStatus !== "PAID" || statusData.isTestMode !== true)) {
      return json({ error: "Le statut Papi ne confirme pas un paiement sandbox réussi." }, 409);
    }

    const result = await recordPapiPaymentStatus(env, attempt, statusData, {
      rawBody,
      paymentReference,
      paymentStatus,
      paymentMethod,
      providerFeeMGA: fee
    });
    return json({
      received: true,
      status: result.status,
      paymentStatus,
      test: true,
      idempotent: Boolean(result.idempotent)
    });
  } catch (error) {
    if (error instanceof PapiSettlementConflict) {
      return json({ error: "Notification incompatible avec le paiement déjà enregistré." }, 409);
    }
    // Papi marks a non-2xx callback as failed; the merchant can resend it
    // from the application dashboard. Never acknowledge an uncommitted event.
    return json({ error: "Notification Papi non rapprochée; le paiement reste non confirmé." }, 503);
  }
}
