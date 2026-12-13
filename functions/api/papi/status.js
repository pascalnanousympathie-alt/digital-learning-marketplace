import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";
import {
  validPapiFee,
  allowedSandboxAttempt,
  papiSandboxEnabled,
  readPapiPaymentLink,
  validatePapiSandboxStatus
} from "../../_shared/papi.js";
import { recordPapiPaymentStatus } from "../../_shared/papi-settlement.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROVIDERS = new Set(["MVOLA", "ORANGE_MONEY", "AIRTEL_MONEY", "BRED"]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

export async function onRequestGet({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (!papiSandboxEnabled(env)) {
    return json({ error: "Le statut Papi sandbox n'est pas configuré." }, 503);
  }

  const purchaseId = new URL(request.url).searchParams.get("purchaseId") || "";
  if (!UUID.test(purchaseId)) return json({ error: "Identifiant de commande invalide." }, 400);
  try {
    const attempt = await env.DB.prepare(`
      SELECT a.*, p.product_id AS productId, p.status AS purchaseStatus
      FROM papi_payment_attempts a
      JOIN purchases p ON p.id = a.purchase_id
      WHERE a.purchase_id = ? AND a.buyer_user_id = ?
      LIMIT 1
    `).bind(purchaseId, user.id).first();
    if (!attempt || !allowedSandboxAttempt(env, attempt)) return json({ error: "Commande Papi introuvable." }, 404);
    // Provider success is historical; the current purchase controls entitlement.
    if (["refunded", "chargeback"].includes(attempt.purchaseStatus)) {
      return json({ status: attempt.purchaseStatus, purchaseId: purchaseId, error: "Cet achat a été annulé après remboursement ou contestation. Le contenu reste verrouillé." }, 409);
    }
    if (attempt.purchaseStatus === "paid") {
      return json({ status: "paid", purchaseId, isTestMode: true });
    }
    if (attempt.purchaseStatus !== "pending" || attempt.status === "paid") {
      return json({ status: "blocked", purchaseId: purchaseId, error: "État de commande incohérent. Rapprochement nécessaire." }, 409);
    }
    if (!["initiating", "pending", "expired", "disabled"].includes(attempt.status) ||
        !attempt.payment_link || !attempt.notification_token) {
      return json({ status: attempt.status, purchaseId }, 409);
    }

    const data = await readPapiPaymentLink(env, attempt.merchant_reference);
    if (!validatePapiSandboxStatus(data, attempt)) {
      await env.DB.prepare(`
        UPDATE papi_payment_attempts
        SET status = 'blocked', is_test_mode = 0,
            last_error_code = 'papi_status_not_sandbox', updated_at = ?
        WHERE id = ? AND status IN ('initiating','pending','expired','disabled')
      `).bind(new Date().toISOString(), attempt.id).run();
      return json({ error: "Lecture Papi non conforme à l'application sandbox; aucun contenu n'est débloqué." }, 503);
    }

    if (data.linkStatus === "PAID" && data.paymentStatus === "SUCCESS") {
      if (validPapiFee(data.fee, Number(attempt.amount_mga)) &&
          typeof data.papiPaymentReference === "string" && PROVIDERS.has(data.paymentMethod)) {
        const result = await recordPapiPaymentStatus(env, attempt, data, {
          rawBody: new TextEncoder().encode(JSON.stringify(data)),
          paymentReference: data.papiPaymentReference,
          paymentStatus: "SUCCESS",
          paymentMethod: data.paymentMethod,
          providerFeeMGA: data.fee
        });
        return json({ status: result.status, purchaseId, isTestMode: true, idempotent: Boolean(result.idempotent) });
      }
      // The read-back endpoint may omit the fee. Do not invent a zero fee;
      // wait for the signed callback which includes the provider fee.
      return json({
        status: "confirming",
        purchaseId,
        message: "Paiement réussi constaté chez Papi; rapprochement du callback signé et des frais en attente."
      }, 202);
    }

    const mappedStatus = data.linkStatus === "EXPIRED" ? "expired"
      : data.linkStatus === "DISABLED" ? "disabled" : "pending";
    const expiry = Number(data.linkExpirationDateTime);
    await env.DB.prepare(`
      UPDATE papi_payment_attempts
      SET status = ?, payment_status = ?, papi_payment_reference = ?,
          payment_method = ?, expires_at = COALESCE(?, expires_at),
          updated_at = ?
      WHERE id = ? AND status IN ('initiating','pending')
    `).bind(
      mappedStatus,
      data.paymentStatus || null,
      data.papiPaymentReference || null,
      data.paymentMethod || null,
      Number.isSafeInteger(expiry) && expiry > 0 ? new Date(expiry).toISOString() : null,
      new Date().toISOString(),
      attempt.id
    ).run();

    return json({
      status: mappedStatus,
      paymentStatus: data.paymentStatus || null,
      provider: data.paymentMethod || attempt.provider,
      purchaseId,
      expiresAt: Number.isSafeInteger(expiry) && expiry > 0 ? new Date(expiry).toISOString() : attempt.expires_at,
      isTestMode: true
    });
  } catch {
    return json({ error: "Le statut du paiement Papi est momentanément indisponible." }, 503);
  }
}
