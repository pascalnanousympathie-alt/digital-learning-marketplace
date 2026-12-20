import { validPapiFee } from "./papi.js";
import { prepareCommissionPosting } from "./commission-posting.js";

function jsonDigestHex(bytes) {
  return crypto.subtle.digest("SHA-256", bytes).then(digest =>
    [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("")
  );
}

function statusForLink(linkStatus) {
  if (linkStatus === "ACTIVE") return "pending";
  if (linkStatus === "EXPIRED") return "expired";
  if (linkStatus === "DISABLED") return "disabled";
  if (linkStatus === "PAID") return "paid";
  return "blocked";
}

export class PapiSettlementConflict extends Error {}

export function assertSamePapiSettlement(attempt, { paymentStatus, paymentMethod, paymentReference, fee }) {
  if (attempt?.status !== "paid" || attempt.payment_status !== "SUCCESS" ||
      paymentStatus !== "SUCCESS" || attempt.payment_method !== paymentMethod ||
      attempt.papi_payment_reference !== paymentReference || attempt.provider_fee_mga !== fee) {
    throw new PapiSettlementConflict("papi_settlement_conflict");
  }
}

export async function recordPapiPaymentStatus(env, attempt, data, {
  rawBody,
  paymentReference,
  paymentStatus,
  paymentMethod,
  providerFeeMGA
}) {
  const fee = providerFeeMGA;
  if (!validPapiFee(fee, Number(attempt.amount_mga))) {
    throw new Error("papi_fee_invalid");
  }
  if (!["PENDING", "FAILED", "SUCCESS"].includes(paymentStatus) ||
      typeof paymentReference !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(paymentReference) ||
      !["MVOLA", "ORANGE_MONEY", "AIRTEL_MONEY", "BRED"].includes(paymentMethod)) {
    throw new Error("papi_payment_event_invalid");
  }
  if (paymentStatus !== data.paymentStatus || paymentMethod !== data.paymentMethod ||
      data.papiPaymentReference !== paymentReference) {
    throw new Error("papi_callback_readback_mismatch");
  }

  const payloadHash = await jsonDigestHex(rawBody);
  const eventId = paymentReference + ":" + paymentStatus;
  const now = new Date().toISOString();

  if (paymentStatus === "SUCCESS") {
    if (data.linkStatus !== "PAID" || data.paymentStatus !== "SUCCESS") {
      throw new Error("papi_payment_not_paid");
    }
    if (attempt.provider && attempt.provider !== paymentMethod) {
      throw new Error("papi_provider_mismatch");
    }

    const current = await env.DB.prepare(`
      SELECT status FROM purchases
      WHERE id = ? AND buyer_user_id = ? LIMIT 1
    `).bind(attempt.purchase_id, attempt.buyer_user_id).first();
    if (current?.status === "paid") {
      // Another request may have settled while we waited for provider read-back.
      const settled = await env.DB.prepare(`
        SELECT status, payment_status, payment_method, papi_payment_reference, provider_fee_mga
        FROM papi_payment_attempts
        WHERE id = ? AND purchase_id = ? AND buyer_user_id = ? AND is_test_mode = 1
          AND amount_mga = ? AND notification_token = ?
      `).bind(attempt.id, attempt.purchase_id, attempt.buyer_user_id,
        attempt.amount_mga, attempt.notification_token).first();
      assertSamePapiSettlement(settled, { paymentStatus, paymentMethod, paymentReference, fee });
      return { status: "paid", idempotent: true };
    }
    if (!current || current.status !== "pending") throw new Error("papi_purchase_not_pending");

    const commission = await prepareCommissionPosting(
      env.DB,
      attempt.purchase_id,
      attempt.buyer_user_id,
      now
    );
    const writes = await env.DB.batch([
      env.DB.prepare(`
        UPDATE papi_payment_attempts
        SET status = 'paid', payment_status = 'SUCCESS',
            papi_payment_reference = ?, payment_method = ?,
            provider_fee_mga = ?, is_test_mode = 1,
            last_error_code = NULL, updated_at = ?
        WHERE id = ? AND purchase_id = ? AND buyer_user_id = ?
          AND status IN ('initiating','pending','expired','disabled')
          AND is_test_mode = 1
          AND notification_token = ?
          AND amount_mga = ?
      `).bind(
        paymentReference, paymentMethod, fee, now,
        attempt.id, attempt.purchase_id, attempt.buyer_user_id,
        attempt.notification_token, attempt.amount_mga
      ),
      env.DB.prepare(`
        UPDATE purchases
        SET status = 'paid', paid_at = ?, provider_fee_mga = ?
        WHERE id = ? AND buyer_user_id = ? AND status = 'pending'
          AND net_paid_mga = ?
          AND EXISTS (
            SELECT 1 FROM papi_payment_attempts
            WHERE id = ? AND status = 'paid' AND is_test_mode = 1
              AND payment_status = 'SUCCESS'
          )
      `).bind(
        now, fee, attempt.purchase_id, attempt.buyer_user_id,
        attempt.amount_mga, attempt.id
      ),
      env.DB.prepare(`
        INSERT INTO payment_events
          (id, provider, provider_event_id, purchase_id, event_type,
           payload_sha256, processing_status, processed_at)
        SELECT ?, 'papi', ?, ?, 'SUCCESS', ?, 'processed', ?
        WHERE EXISTS (
          SELECT 1 FROM purchases
          WHERE id = ? AND buyer_user_id = ? AND status = 'paid' AND paid_at = ?
        )
          AND EXISTS (
            SELECT 1 FROM papi_payment_attempts
            WHERE id = ? AND purchase_id = ? AND status = 'paid'
              AND payment_status = 'SUCCESS' AND is_test_mode = 1
              AND notification_token = ?
          )
      `).bind(
        crypto.randomUUID(), eventId, attempt.purchase_id, payloadHash, now,
        attempt.purchase_id, attempt.buyer_user_id, now,
        attempt.id, attempt.purchase_id, attempt.notification_token
      ),
      env.DB.prepare(`
        INSERT INTO audit_log
          (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        SELECT ?, ?, 'papi_sandbox_payment_confirmed', 'purchase', ?, ?
        WHERE EXISTS (
          SELECT 1 FROM purchases WHERE id = ? AND status = 'paid' AND paid_at = ?
        )
      `).bind(
        crypto.randomUUID(), attempt.buyer_user_id, attempt.purchase_id,
        JSON.stringify({
          provider: "papi",
          paymentReference,
          paymentMethod,
          amountMGA: Number(attempt.amount_mga),
          providerFeeMGA: fee,
          isTestMode: true
        }),
        attempt.purchase_id, now
      ),
      ...commission.statements
    ]);
    if (Number(writes?.[0]?.meta?.changes || 0) !== 1 ||
        Number(writes?.[1]?.meta?.changes || 0) !== 1 ||
        Number(writes?.[2]?.meta?.changes || 0) !== 1 ||
        Number(writes?.[3]?.meta?.changes || 0) !== 1 ||
        Number(writes?.[4]?.meta?.changes || 0) !== 1) {
      throw new Error("papi_payment_commit_incomplete");
    }
    return { status: "paid", idempotent: false };
  }

  if (data.linkStatus === "PAID") throw new Error("papi_paid_link_has_non_success_status");
  const nextStatus = statusForLink(data.linkStatus);
  try {
    await env.DB.batch([
      env.DB.prepare(`
        INSERT OR IGNORE INTO payment_events
          (id, provider, provider_event_id, purchase_id, event_type,
           payload_sha256, processing_status, processed_at)
        VALUES (?, 'papi', ?, ?, ?, ?, 'processed', ?)
      `).bind(
        crypto.randomUUID(), eventId, attempt.purchase_id,
        paymentStatus, payloadHash, now
      ),
      env.DB.prepare(`
        UPDATE papi_payment_attempts
        SET status = ?, payment_status = ?, papi_payment_reference = ?,
            payment_method = ?, provider_fee_mga = ?, updated_at = ?
        WHERE id = ? AND buyer_user_id = ?
          AND status IN ('initiating','pending')
          AND is_test_mode = 1
          AND notification_token = ?
      `).bind(
        nextStatus, paymentStatus, paymentReference, paymentMethod,
        fee, now, attempt.id, attempt.buyer_user_id, attempt.notification_token
      )
    ]);
  } catch {
    throw new Error("papi_payment_status_record_failed");
  }
  return { status: nextStatus, paymentStatus, idempotent: false };
}
