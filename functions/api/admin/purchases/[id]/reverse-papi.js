import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";
import { CLEARING_USER_ID } from "../../../../_shared/commission-posting.js";
import { readBoundedJson } from "../../../../_shared/http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REFERENCE = /^[A-Za-z0-9._:-]{8,128}$/;
const PAPI_METHODS = new Set(["MVOLA", "ORANGE_MONEY", "AIRTEL_MONEY", "BRED"]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

/*
 * This endpoint records an administrator-confirmed external Papi refund or
 * chargeback. It never calls Papi to move money and never triggers a payout.
 * The providerReference must be copied from the Papi dashboard after the
 * external refund/chargeback has actually been confirmed there.
 */
export async function onRequestPost({ request, env, params }) {
  let admin;
  try { admin = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();

  const purchaseId = params?.id || "";
  if (!UUID.test(purchaseId)) return json({ error: "Identifiant de commande invalide." }, 400);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ error: "Content-Type application/json requis." }, 415);
  }

  const parsed = await readBoundedJson(request, 4096);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(field => !["kind", "reason", "externalReference", "providerReference"].includes(field))) {
    return json({ error: "Données de réversion Papi invalides." }, 400);
  }

  const kind = body.kind;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const externalReference = typeof body.externalReference === "string" ? body.externalReference.trim() : "";
  const providerReference = typeof body.providerReference === "string" ? body.providerReference.trim() : "";
  if (!["refund", "chargeback"].includes(kind) ||
      reason.length < 5 || reason.length > 1000 ||
      !REFERENCE.test(externalReference) ||
      !REFERENCE.test(providerReference)) {
    return json({ error: "Type, motif ou référence de preuve Papi invalide." }, 400);
  }

  try {
    const existing = await env.DB.prepare(`
      SELECT id, kind, external_reference AS externalReference,
        payment_provider AS paymentProvider, provider_reference AS providerReference
      FROM purchase_reversals
      WHERE purchase_id = ?
      LIMIT 1
    `).bind(purchaseId).first();
    if (existing) {
      if (existing.kind === kind &&
          existing.externalReference === externalReference &&
          existing.paymentProvider === "papi" &&
          existing.providerReference === providerReference) {
        return json({ status: kind, provider: "papi", idempotent: true });
      }
      return json({ error: "Cette commande a déjà fait l'objet d'une réversion." }, 409);
    }

    const usedReference = await env.DB.prepare(`
      SELECT purchase_id AS purchaseId
      FROM purchase_reversals
      WHERE external_reference = ?
      LIMIT 1
    `).bind(externalReference).first();
    if (usedReference && usedReference.purchaseId !== purchaseId) {
      return json({ error: "Cette référence externe est déjà utilisée." }, 409);
    }

    const usedProviderReference = await env.DB.prepare(`
      SELECT purchase_id AS purchaseId
      FROM purchase_reversals
      WHERE payment_provider = 'papi' AND provider_reference = ?
      LIMIT 1
    `).bind(providerReference).first();
    if (usedProviderReference && usedProviderReference.purchaseId !== purchaseId) {
      return json({ error: "Cette référence de preuve Papi est déjà utilisée." }, 409);
    }

    const purchase = await env.DB.prepare(`
      SELECT p.id, p.status AS purchaseStatus, p.buyer_user_id AS buyerUserId,
        p.net_paid_mga AS netPaidMGA, p.provider_fee_mga AS providerFeeMGA,
        a.status AS paymentStatus, a.payment_status AS providerPaymentStatus,
        a.payment_method AS paymentMethod, a.papi_payment_reference AS papiPaymentReference,
        a.is_test_mode AS isTestMode, a.amount_mga AS amountMGA,
        a.provider_fee_mga AS attemptFeeMGA
      FROM purchases p
      JOIN papi_payment_attempts a ON a.purchase_id = p.id
      WHERE p.id = ?
      LIMIT 1
    `).bind(purchaseId).first();

    if (!purchase || purchase.purchaseStatus !== "paid" ||
        purchase.paymentStatus !== "paid" ||
        Number(purchase.isTestMode) !== 1 ||
        purchase.providerPaymentStatus !== "SUCCESS" ||
        !purchase.papiPaymentReference ||
        !PAPI_METHODS.has(purchase.paymentMethod) ||
        Number(purchase.amountMGA) !== Number(purchase.netPaidMGA) ||
        Number(purchase.attemptFeeMGA) !== Number(purchase.providerFeeMGA)) {
      return json({ error: "Seule une commande Papi sandbox payée et vérifiée peut être réversée." }, 409);
    }

    const commissionsResult = await env.DB.prepare(`
      SELECT c.id, c.beneficiary_user_id AS beneficiaryUserId,
        c.beneficiary_role AS beneficiaryRole, c.amount_mga AS amountMGA,
        c.status,
        CASE WHEN c.status = 'available' AND EXISTS (
          SELECT 1
          FROM wallet_transactions wt
          JOIN wallet_ledger_entries e ON e.transaction_id = wt.id
          JOIN wallet_accounts wa ON wa.id = e.account_id
          WHERE wt.status = 'posted'
            AND wt.transaction_type = 'purchase_commission'
            AND wt.reference_type = 'purchase'
            AND wt.reference_id = c.purchase_id
            AND wt.idempotency_key = (
              'purchase-commission:' || c.purchase_id || ':' ||
              c.beneficiary_role || ':' || c.beneficiary_user_id
            )
            AND wa.user_id = c.beneficiary_user_id
            AND e.direction = 'credit'
            AND e.amount_minor = c.amount_mga
            AND e.currency = 'MGA'
        ) THEN 1 ELSE 0 END AS walletPosted
      FROM commission_ledger c
      WHERE c.purchase_id = ? AND c.reversal_of IS NULL
      ORDER BY c.created_at ASC, c.id ASC
    `).bind(purchaseId).all();
    const commissions = commissionsResult.results || [];
    if (!commissions.length) {
      return json({ error: "Le registre des commissions est absent; revue manuelle requise." }, 503);
    }
    const commissionTotalMGA = commissions.reduce((total, row) => {
      const amount = Number(row.amountMGA);
      if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(total + amount)) {
        return Number.NaN;
      }
      return total + amount;
    }, 0);
    const netPaidMGA = Number(purchase.netPaidMGA);
    if (!Number.isSafeInteger(netPaidMGA) || netPaidMGA <= 0 ||
        !Number.isSafeInteger(commissionTotalMGA) || commissionTotalMGA !== netPaidMGA) {
      return json({ error: "Le registre des commissions ne correspond pas au net payé; revue manuelle requise." }, 503);
    }
    if (commissions.some(row => row.status === "reserved")) {
      return json({ error: "Une commission est déjà réservée; traitez d'abord la réservation associée." }, 409);
    }
    if (commissions.some(row => !["pending", "available"].includes(row.status))) {
      return json({ error: "Une commission a déjà été réversée ou possède un état incohérent." }, 409);
    }
    if (commissions.some(row => row.status === "available" && Number(row.walletPosted) !== 1)) {
      return json({ error: "Une commission disponible n'a pas d'écriture wallet comptabilisée; revue manuelle requise." }, 503);
    }

    const now = new Date().toISOString();
    const reversalId = crypto.randomUUID();
    // The legacy transaction_hash column remains non-null for refunds. The
    // explicit provider_reference column stores the real Papi evidence ID;
    // the PAPI: prefix is only a unique compatibility marker, not a tx hash.
    const compatibilityReference = kind === "refund" ? "PAPI:" + providerReference : null;
    const statements = [
      env.DB.prepare(`
        INSERT INTO purchase_reversals
          (id, purchase_id, kind, external_reference, transaction_hash,
           reason, actor_user_id, payment_provider, provider_reference)
        SELECT ?, p.id, ?, ?, ?, ?, ?, 'papi', ?
        FROM purchases p
        JOIN papi_payment_attempts a ON a.purchase_id = p.id
        WHERE p.id = ? AND p.status = 'paid'
          AND a.status = 'paid' AND a.is_test_mode = 1
          AND a.payment_status = 'SUCCESS'
          AND a.papi_payment_reference IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM commission_ledger
            WHERE purchase_id = p.id AND status = 'reserved' AND reversal_of IS NULL
          )
      `).bind(
        reversalId, kind, externalReference, compatibilityReference,
        reason, admin.id, providerReference, purchaseId
      )
    ];

    const commissionUpdateIndexes = [];
    const commissionInsertIndexes = [];
    const postingIndexes = [];
    for (const commission of commissions) {
      const reversalCommissionId = crypto.randomUUID();
      commissionUpdateIndexes.push(statements.length);
      statements.push(env.DB.prepare(`
        UPDATE commission_ledger SET status = 'reversed'
        WHERE id = ? AND status IN ('pending', 'available')
          AND EXISTS (SELECT 1 FROM purchase_reversals WHERE id = ? AND purchase_id = ?)
      `).bind(commission.id, reversalId, purchaseId));

      commissionInsertIndexes.push(statements.length);
      statements.push(env.DB.prepare(`
        INSERT INTO commission_ledger
          (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
        SELECT ?, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, 'reversed', id
        FROM commission_ledger
        WHERE id = ? AND status = 'reversed'
          AND NOT EXISTS (SELECT 1 FROM commission_ledger WHERE reversal_of = ?)
          AND EXISTS (SELECT 1 FROM purchase_reversals WHERE id = ? AND purchase_id = ?)
      `).bind(reversalCommissionId, commission.id, commission.id, reversalId, purchaseId));

      if (commission.status === "available") {
        const walletTransactionId = crypto.randomUUID();
        statements.push(env.DB.prepare(`
          INSERT INTO wallet_transactions
            (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
          SELECT ?, ?, 'MGA', 'commission_reversal', 'pending', 'commission_reversal', ?
          WHERE EXISTS (SELECT 1 FROM commission_ledger WHERE id = ? AND reversal_of = ?)
        `).bind(
          walletTransactionId, `commission-reversal:${commission.id}`,
          reversalCommissionId, reversalCommissionId, commission.id
        ));

        statements.push(env.DB.prepare(`
          INSERT INTO wallet_ledger_entries
            (id, transaction_id, account_id, direction, amount_minor, currency)
          SELECT ?, ?, wa.id, 'debit', ?, 'MGA'
          FROM wallet_accounts wa
          WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'active'
            AND EXISTS (SELECT 1 FROM wallet_transactions WHERE id = ? AND status = 'pending')
        `).bind(
          crypto.randomUUID(), walletTransactionId, commission.amountMGA,
          commission.beneficiaryUserId, walletTransactionId
        ));

        statements.push(env.DB.prepare(`
          INSERT INTO wallet_ledger_entries
            (id, transaction_id, account_id, direction, amount_minor, currency)
          SELECT ?, ?, wa.id, 'credit', ?, 'MGA'
          FROM wallet_accounts wa
          WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'frozen'
            AND EXISTS (SELECT 1 FROM wallet_transactions WHERE id = ? AND status = 'pending')
        `).bind(
          crypto.randomUUID(), walletTransactionId, commission.amountMGA,
          CLEARING_USER_ID, walletTransactionId
        ));

        postingIndexes.push(statements.length);
        statements.push(env.DB.prepare(`
          UPDATE wallet_transactions SET status = 'posted', posted_at = ?
          WHERE id = ? AND status = 'pending'
        `).bind(now, walletTransactionId));
      }
    }

    // Finalize the purchase only after every commission reversal and wallet posting is in the batch.
    const purchaseUpdateIndex = statements.length;
    statements.push(env.DB.prepare(`
      UPDATE purchases SET status = ?
      WHERE id = ? AND status = 'paid'
        AND EXISTS (
          SELECT 1 FROM purchase_reversals
          WHERE id = ? AND purchase_id = ? AND kind = ?
            AND payment_provider = 'papi'
            AND external_reference = ? AND provider_reference = ?
        )
    `).bind(
      kind === "refund" ? "refunded" : "chargeback",
      purchaseId, reversalId, purchaseId, kind, externalReference, providerReference
    ));

    const auditIndex = statements.length;
    statements.push(env.DB.prepare(`
      INSERT INTO audit_log
        (id, actor_user_id, action, resource_type, resource_id, metadata_json)
      SELECT ?, ?, ?, 'purchase', ?, ?
      WHERE EXISTS (
        SELECT 1 FROM purchases p
        JOIN purchase_reversals r ON r.purchase_id = p.id
        WHERE p.id = ? AND p.status = ? AND r.id = ?
      )
    `).bind(
      crypto.randomUUID(), admin.id,
      kind === "refund" ? "papi_refund_recorded" : "papi_chargeback_recorded",
      purchaseId,
      JSON.stringify({
        kind,
        provider: "papi",
        externalReference,
        providerReference,
        papiPaymentReference: purchase.papiPaymentReference,
        paymentMethod: purchase.paymentMethod,
        amountMGA: Number(purchase.amountMGA),
        providerFeeMGA: Number(purchase.providerFeeMGA),
        commissionsReversed: commissions.length
      }),
      purchaseId,
      kind === "refund" ? "refunded" : "chargeback",
      reversalId
    ));

    let results;
    try {
      results = await env.DB.batch(statements);
    } catch (error) {
      if (String(error?.message || "").includes("wallet account cannot be overdrawn")) {
        return json({ error: "Réversion refusée: le solde MGA disponible ne couvre plus cette commission." }, 409);
      }
      throw error;
    }

    if (Number(results?.[0]?.meta?.changes || 0) !== 1 ||
        Number(results?.[purchaseUpdateIndex]?.meta?.changes || 0) !== 1) {
      return json({ error: "Commande déjà réversée ou état modifié simultanément." }, 409);
    }
    if (commissionUpdateIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1) ||
        commissionInsertIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1) ||
        postingIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1) ||
        Number(results?.[auditIndex]?.meta?.changes || 0) !== 1) {
      return json({ error: "La réversion comptable nécessite une vérification manuelle." }, 503);
    }

    return json({
      status: kind === "refund" ? "refunded" : "chargeback",
      provider: "papi",
      reversedCommissions: commissions.length,
      payout: "disabled"
    });
  } catch {
    return json({ error: "Réversion Papi indisponible pour le moment." }, 503);
  }
}
