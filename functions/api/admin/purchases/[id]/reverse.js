import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";
import { CLEARING_USER_ID } from "../../../../_shared/commission-posting.js";
import { readBoundedJson } from "../../../../_shared/http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const TX_HASH = /^0x[0-9a-fA-F]{64}$/;
const REFERENCE = /^[A-Za-z0-9._:-]{8,128}$/;
const TOKEN = "0x55d398326f99059fF775485246999027B3197955".toLowerCase();
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const MIN_CONFIRMATIONS = 12;

async function rpc(url, method, params) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
  });
  if (!response.ok) throw new Error("RPC unavailable");
  const payload = await response.json();
  if (payload.error || payload.id !== 1) throw new Error("RPC error");
  return payload.result;
}

function topicAddress(topic) {
  return typeof topic === "string" && /^0x[0-9a-f]{64}$/i.test(topic)
    ? `0x${topic.slice(-40)}`.toLowerCase()
    : "";
}

function matchesTransfer(receipt, { contract, sender, recipient, amount }) {
  const expected = BigInt(amount);
  return (receipt?.logs || []).filter(log =>
    log.address?.toLowerCase() === contract &&
    log.topics?.[0]?.toLowerCase() === TRANSFER_TOPIC &&
    topicAddress(log.topics?.[1]) === sender &&
    topicAddress(log.topics?.[2]) === recipient &&
    typeof log.data === "string" &&
    /^0x[0-9a-f]+$/i.test(log.data) &&
    BigInt(log.data) === expected
  );
}

async function verifyFullBscRefund(rpcUrl, purchase, refundHash) {
  if (await rpc(rpcUrl, "eth_chainId", []) !== "0x38") {
    return { error: "Le RPC ne pointe pas vers BNB Smart Chain mainnet.", status: 503 };
  }

  const contract = String(purchase.tokenContract || "").toLowerCase();
  const merchant = String(purchase.recipient || "").toLowerCase();
  const buyerWallet = String(purchase.senderWalletAddress || "").toLowerCase();
  const amount = String(purchase.expectedAmount || "");
  const paymentHash = String(purchase.paymentTransactionHash || "").toLowerCase();
  if (
    contract !== TOKEN || !ADDRESS.test(merchant) || !ADDRESS.test(buyerWallet) ||
    !TX_HASH.test(paymentHash) || paymentHash === refundHash ||
    !/^\d+$/.test(amount) || BigInt(amount) <= 0n
  ) {
    return { error: "Les données de paiement d'origine ne permettent pas de vérifier ce remboursement.", status: 409 };
  }

  const originalReceipt = await rpc(rpcUrl, "eth_getTransactionReceipt", [paymentHash]);
  if (
    !originalReceipt || originalReceipt.status !== "0x1" ||
    originalReceipt.transactionHash?.toLowerCase() !== paymentHash ||
    matchesTransfer(originalReceipt, { contract, sender: buyerWallet, recipient: merchant, amount }).length !== 1
  ) {
    return { error: "La preuve du paiement initial ne peut pas être revalidée.", status: 409 };
  }

  const refundReceipt = await rpc(rpcUrl, "eth_getTransactionReceipt", [refundHash]);
  if (!refundReceipt) {
    return { pending: true, confirmations: 0 };
  }
  if (
    refundReceipt.status !== "0x1" ||
    refundReceipt.transactionHash?.toLowerCase() !== refundHash ||
    matchesTransfer(refundReceipt, { contract, sender: merchant, recipient: buyerWallet, amount }).length !== 1
  ) {
    return { error: "Le remboursement ne correspond pas au transfert BSC intégral attendu.", status: 422 };
  }

  const currentBlock = BigInt(await rpc(rpcUrl, "eth_blockNumber", []));
  const receiptBlock = BigInt(refundReceipt.blockNumber);
  const confirmations = currentBlock >= receiptBlock ? Number(currentBlock - receiptBlock + 1n) : 0;
  if (confirmations < MIN_CONFIRMATIONS) {
    return { pending: true, confirmations };
  }
  return { confirmations };
}

export async function onRequestPost({ request, env, params }) {
  let admin;
  try {
    admin = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();

  const purchaseId = params?.id || "";
  if (!UUID.test(purchaseId)) {
    return Response.json({ error: "Identifiant de commande invalide." }, { status: 400 });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return Response.json({ error: "Content-Type application/json requis." }, { status: 415 });
  }

  const parsed = await readBoundedJson(request, 4096);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Objet de réversion requis." }, { status: 400 });
  }

  const kind = body.kind;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const externalReference = typeof body.externalReference === "string" ? body.externalReference.trim() : "";
  const refundHash = typeof body.transactionHash === "string" ? body.transactionHash.toLowerCase() : null;
  if (!["refund", "chargeback"].includes(kind) || reason.length < 5 || reason.length > 1000 ||
      !REFERENCE.test(externalReference)) {
    return Response.json({ error: "Type, motif ou référence externe invalide." }, { status: 400 });
  }
  if ((kind === "refund" && !TX_HASH.test(refundHash || "")) ||
      (kind === "chargeback" && refundHash)) {
    return Response.json({ error: "Un remboursement exige un hash BSC; un chargeback exige une référence externe sans hash BSC." }, { status: 400 });
  }

  try {
    const existing = await env.DB.prepare(`
      SELECT id, kind, external_reference AS externalReference,
        transaction_hash AS transactionHash
      FROM purchase_reversals WHERE purchase_id = ? LIMIT 1
    `).bind(purchaseId).first();
    if (existing) {
      if (
        existing.kind === kind &&
        existing.externalReference === externalReference &&
        (existing.transactionHash || null) === refundHash
      ) {
        return Response.json({ status: kind, idempotent: true }, {
          headers: { "Cache-Control": "no-store" }
        });
      }
      return Response.json({ error: "Cette commande a déjà fait l'objet d'une réversion." }, { status: 409 });
    }

    const usedReference = await env.DB.prepare(`
      SELECT purchase_id AS purchaseId FROM purchase_reversals
      WHERE external_reference = ? LIMIT 1
    `).bind(externalReference).first();
    if (usedReference && usedReference.purchaseId !== purchaseId) {
      return Response.json({ error: "Cette référence externe est déjà utilisée." }, { status: 409 });
    }

    const purchase = await env.DB.prepare(`
      SELECT p.id, p.status AS purchaseStatus, p.buyer_user_id AS buyerUserId,
        c.status AS paymentStatus, c.transaction_hash AS paymentTransactionHash,
        c.expected_amount_units AS expectedAmount, c.token_contract AS tokenContract,
        c.recipient_address AS recipient,
        c.sender_wallet_address AS senderWalletAddress
      FROM purchases p
      JOIN crypto_payment_attempts c ON c.purchase_id = p.id
      WHERE p.id = ? LIMIT 1
    `).bind(purchaseId).first();

    if (!purchase || purchase.purchaseStatus !== "paid" || purchase.paymentStatus !== "paid") {
      return Response.json({ error: "Seule une commande crypto payée peut être réversée." }, { status: 409 });
    }

    if (kind === "refund") {
      const usedHash = await env.DB.prepare(`
        SELECT purchase_id AS purchaseId FROM crypto_payment_attempts
        WHERE transaction_hash = ? LIMIT 1
      `).bind(refundHash).first();
      if (usedHash) {
        return Response.json({ error: "Ce hash est déjà utilisé comme paiement." }, { status: 409 });
      }
      const verification = await verifyFullBscRefund(
        env.BSC_RPC_URL || "https://bsc-dataseed.bnbchain.org",
        purchase,
        refundHash
      );
      if (verification.error) {
        return Response.json({ error: verification.error }, { status: verification.status });
      }
      if (verification.pending) {
        return Response.json({
          status: "confirming",
          confirmations: verification.confirmations,
          required: MIN_CONFIRMATIONS
        }, { status: 202, headers: { "Cache-Control": "no-store" } });
      }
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
    if (commissions.some(row => row.status === "reserved")) {
      return Response.json({ error: "Une commission est déjà réservée; traitez d'abord la réservation associée." }, { status: 409 });
    }
    if (commissions.some(row => !["pending", "available"].includes(row.status))) {
      return Response.json({ error: "Une commission a déjà été réversée ou possède un état incohérent." }, { status: 409 });
    }
    if (commissions.some(row => row.status === "available" && Number(row.walletPosted) !== 1)) {
      return Response.json({ error: "Une commission disponible n'a pas d'écriture wallet comptabilisée; revue manuelle requise." }, { status: 503 });
    }

    const now = new Date().toISOString();
    const reversalId = crypto.randomUUID();
    const statements = [
      env.DB.prepare(`
        INSERT INTO purchase_reversals
          (id, purchase_id, kind, external_reference, transaction_hash, reason, actor_user_id)
        SELECT ?, p.id, ?, ?, ?, ?, ?
        FROM purchases p
        JOIN crypto_payment_attempts c ON c.purchase_id = p.id
        WHERE p.id = ? AND p.status = 'paid'
          AND c.status = 'paid' AND c.transaction_hash IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM commission_ledger
            WHERE purchase_id = p.id AND status = 'reserved' AND reversal_of IS NULL
          )
      `).bind(reversalId, kind, externalReference, refundHash, reason, admin.id, purchaseId),
      env.DB.prepare(`
        UPDATE purchases SET status = ?
        WHERE id = ? AND status = 'paid'
          AND EXISTS (
            SELECT 1 FROM purchase_reversals
            WHERE id = ? AND purchase_id = ? AND kind = ? AND external_reference = ?
          )
      `).bind(kind === "refund" ? "refunded" : "chargeback", purchaseId, reversalId, purchaseId, kind, externalReference)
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
      kind === "refund" ? "crypto_refund_recorded" : "crypto_chargeback_recorded",
      purchaseId,
      JSON.stringify({ kind, externalReference, transactionHash: refundHash, commissionCount: commissions.length }),
      purchaseId,
      kind === "refund" ? "refunded" : "chargeback",
      reversalId
    ));

    let results;
    try {
      results = await env.DB.batch(statements);
    } catch (error) {
      if (String(error?.message || "").includes("wallet account cannot be overdrawn")) {
        return Response.json({ error: "Réversion refusée: le solde MGA disponible ne couvre plus cette commission." }, { status: 409 });
      }
      throw error;
    }

    if (Number(results?.[0]?.meta?.changes || 0) !== 1 ||
        Number(results?.[1]?.meta?.changes || 0) !== 1) {
      return Response.json({ error: "Commande déjà réversée ou état modifié simultanément." }, { status: 409 });
    }
    if (
      commissionUpdateIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1) ||
      commissionInsertIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1) ||
      postingIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1)
    ) {
      return Response.json({ error: "La réversion comptable nécessite une vérification manuelle." }, { status: 503 });
    }

    return Response.json({
      status: kind === "refund" ? "refunded" : "chargeback",
      reversedCommissions: commissions.length
    }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ error: "Réversion financière indisponible pour le moment." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
