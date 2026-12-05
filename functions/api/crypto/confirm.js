import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";
import { buildCommissionAllocations, SYSTEM_CLEARING_USER_ID } from "../../_shared/commission.js";

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const TX_HASH = /^0x[0-9a-fA-F]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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

function transferMatches(receipt, { contract, sender, recipient, amount }) {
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

export async function onRequestPost({ request, env }) {
  let user;
  try {
    user = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }

  if (env.BSC_CHECKOUT_ENABLED !== "true") {
    return Response.json({ error: "Confirmation BNB désactivée. Aucun règlement ne sera enregistré." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }

  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return Response.json({ error: "Content-Type application/json requis." }, { status: 415 });
  }

  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4096) {
      return Response.json({ error: "Requête trop volumineuse." }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  if (
    !body || typeof body !== "object" || Array.isArray(body) ||
    !UUID.test(body.purchaseId || "") ||
    !TX_HASH.test(body.transactionHash || "") ||
    !ADDRESS.test(body.walletAddress || "")
  ) {
    return Response.json({ error: "Identifiants de paiement invalides." }, { status: 400 });
  }

  try {
    const receiptHash = body.transactionHash.toLowerCase();
    const sender = body.walletAddress.toLowerCase();
    const attempt = await env.DB.prepare(`
      SELECT c.id, c.purchase_id AS purchaseId,
        c.expected_amount_units AS expectedAmount,
        c.recipient_address AS recipient,
        c.token_contract AS tokenContract,
        c.status, c.transaction_hash AS transactionHash,
        c.expires_at AS expiresAt,
        p.status AS purchaseStatus
      FROM crypto_payment_attempts c
      JOIN purchases p ON p.id = c.purchase_id
      WHERE c.purchase_id = ? AND c.buyer_user_id = ?
      LIMIT 1
    `).bind(body.purchaseId, user.id).first();

    if (!attempt) {
      return Response.json({ error: "Commande introuvable." }, { status: 404 });
    }

    if (attempt.status === "paid" || attempt.purchaseStatus === "paid") {
      if (
        attempt.status === "paid" &&
        attempt.purchaseStatus === "paid" &&
        attempt.transactionHash?.toLowerCase() === receiptHash
      ) {
        return Response.json({ status: "paid", transactionHash: receiptHash, idempotent: true }, {
          headers: { "Cache-Control": "no-store" }
        });
      }
      return Response.json({ error: "Commande déjà payée avec une autre transaction." }, { status: 409 });
    }

    if (
      attempt.status !== "pending" ||
      attempt.purchaseStatus !== "pending" ||
      Date.parse(attempt.expiresAt) <= Date.now()
    ) {
      return Response.json({ error: "Cette cotation n'est plus payable." }, { status: 409 });
    }

    const reusedHash = await env.DB.prepare(`
      SELECT purchase_id AS purchaseId
      FROM crypto_payment_attempts
      WHERE transaction_hash = ?
      LIMIT 1
    `).bind(receiptHash).first();
    if (reusedHash && reusedHash.purchaseId !== attempt.purchaseId) {
      return Response.json({ error: "Cette transaction est déjà rattachée à une autre commande." }, { status: 409 });
    }

    const context = await env.DB.prepare(`
      SELECT p.net_paid_mga AS netPaidMGA,
        product.owner_user_id AS ownerUserId,
        owner.role AS ownerRole,
        ra.referrer_user_id AS referrerUserId,
        (SELECT admin.id FROM users admin
         WHERE admin.role = 'admin'
         ORDER BY admin.created_at ASC, admin.id ASC
         LIMIT 1) AS adminUserId
      FROM purchases p
      JOIN products product ON product.id = p.product_id
      JOIN users owner ON owner.id = product.owner_user_id
      LEFT JOIN referral_attributions ra
        ON ra.purchase_id = p.id AND ra.buyer_user_id = p.buyer_user_id
      WHERE p.id = ? AND p.buyer_user_id = ? AND p.status = 'pending'
      LIMIT 1
    `).bind(attempt.purchaseId, user.id).first();

    if (!context) {
      return Response.json({ error: "Données de commande ou de vendeur indisponibles." }, { status: 409 });
    }

    const allocations = buildCommissionAllocations({
      netPaidMga: Number(context.netPaidMGA),
      ownerUserId: context.ownerUserId,
      ownerRole: context.ownerRole,
      referrerUserId: context.referrerUserId || null,
      adminUserId: context.ownerRole === "admin" ? context.ownerUserId : context.adminUserId
    });

    const rpcUrl = env.BSC_RPC_URL || "https://bsc-dataseed.bnbchain.org";
    if (await rpc(rpcUrl, "eth_chainId", []) !== "0x38") {
      return Response.json({ error: "Le RPC ne pointe pas vers BNB Smart Chain mainnet." }, { status: 503 });
    }

    const receipt = await rpc(rpcUrl, "eth_getTransactionReceipt", [receiptHash]);
    if (!receipt) {
      return Response.json({ status: "confirming", confirmations: 0, required: MIN_CONFIRMATIONS }, {
        status: 202,
        headers: { "Cache-Control": "no-store" }
      });
    }
    if (receipt.status !== "0x1" || receipt.transactionHash?.toLowerCase() !== receiptHash) {
      return Response.json({ error: "Transaction échouée ou hash incohérent." }, { status: 422 });
    }

    const recipient = attempt.recipient.toLowerCase();
    const contract = attempt.tokenContract.toLowerCase();
    if (
      contract !== TOKEN ||
      transferMatches(receipt, { contract, sender, recipient, amount: attempt.expectedAmount }).length !== 1
    ) {
      return Response.json({ error: "Aucun transfert BEP-20 exact ne correspond à cette commande." }, { status: 422 });
    }

    const currentBlock = BigInt(await rpc(rpcUrl, "eth_blockNumber", []));
    const receiptBlock = BigInt(receipt.blockNumber);
    const confirmations = currentBlock >= receiptBlock ? Number(currentBlock - receiptBlock + 1n) : 0;
    if (confirmations < MIN_CONFIRMATIONS) {
      return Response.json({ status: "confirming", confirmations, required: MIN_CONFIRMATIONS }, {
        status: 202,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const now = new Date().toISOString();
    const statements = [
      env.DB.prepare(`
        UPDATE crypto_payment_attempts
        SET status = 'paid', transaction_hash = ?, sender_wallet_address = ?, updated_at = ?
        WHERE id = ? AND status = 'pending' AND transaction_hash IS NULL
          AND expires_at > ?
          AND EXISTS (
            SELECT 1 FROM purchases
            WHERE id = ? AND status = 'pending' AND buyer_user_id = ?
          )
      `).bind(receiptHash, sender, now, attempt.id, now, attempt.purchaseId, user.id),
      env.DB.prepare(`
        UPDATE purchases
        SET status = 'paid', paid_at = ?
        WHERE id = ? AND buyer_user_id = ? AND status = 'pending'
          AND EXISTS (
            SELECT 1 FROM crypto_payment_attempts
            WHERE id = ? AND status = 'paid' AND transaction_hash = ?
          )
      `).bind(now, attempt.purchaseId, user.id, attempt.id, receiptHash)
    ];

    const commissionIndexes = [];
    const postingIndexes = [];
    for (const allocation of allocations) {
      const commissionId = crypto.randomUUID();
      const walletTransactionId = crypto.randomUUID();
      const idempotencyKey = `commission:${attempt.purchaseId}:${allocation.beneficiaryRole}:${allocation.beneficiaryUserId}`;

      commissionIndexes.push(statements.length);
      statements.push(env.DB.prepare(`
        INSERT INTO commission_ledger
          (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
        SELECT ?, p.id, ?, ?, ?, 'available'
        FROM purchases p
        JOIN crypto_payment_attempts c ON c.purchase_id = p.id
        WHERE p.id = ? AND p.buyer_user_id = ? AND p.status = 'paid'
          AND p.paid_at = ? AND c.id = ? AND c.status = 'paid'
          AND c.transaction_hash = ?
      `).bind(
        commissionId, allocation.beneficiaryUserId, allocation.beneficiaryRole,
        allocation.amountMGA, attempt.purchaseId, user.id, now, attempt.id, receiptHash
      ));

      statements.push(env.DB.prepare(`
        INSERT INTO wallet_accounts (id, user_id, currency, status)
        SELECT ?, ?, 'MGA', 'active'
        WHERE EXISTS (
          SELECT 1 FROM commission_ledger WHERE id = ? AND status = 'available'
        )
        ON CONFLICT(user_id, currency) DO NOTHING
      `).bind(crypto.randomUUID(), allocation.beneficiaryUserId, commissionId));

      statements.push(env.DB.prepare(`
        INSERT INTO wallet_transactions
          (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
        SELECT ?, ?, 'MGA', 'commission_credit', 'pending', 'commission', ?
        WHERE EXISTS (
          SELECT 1 FROM commission_ledger WHERE id = ? AND status = 'available'
        )
      `).bind(walletTransactionId, idempotencyKey, commissionId, commissionId));

      statements.push(env.DB.prepare(`
        INSERT INTO wallet_ledger_entries
          (id, transaction_id, account_id, direction, amount_minor, currency)
        SELECT ?, ?, wa.id, 'credit', ?, 'MGA'
        FROM wallet_accounts wa
        WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'active'
          AND EXISTS (
            SELECT 1 FROM wallet_transactions WHERE id = ? AND status = 'pending'
          )
      `).bind(crypto.randomUUID(), walletTransactionId, allocation.amountMGA, allocation.beneficiaryUserId, walletTransactionId));

      statements.push(env.DB.prepare(`
        INSERT INTO wallet_ledger_entries
          (id, transaction_id, account_id, direction, amount_minor, currency)
        SELECT ?, ?, wa.id, 'debit', ?, 'MGA'
        FROM wallet_accounts wa
        WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'active'
          AND EXISTS (
            SELECT 1 FROM wallet_transactions WHERE id = ? AND status = 'pending'
          )
      `).bind(crypto.randomUUID(), walletTransactionId, allocation.amountMGA, SYSTEM_CLEARING_USER_ID, walletTransactionId));

      postingIndexes.push(statements.length);
      statements.push(env.DB.prepare(`
        UPDATE wallet_transactions
        SET status = 'posted', posted_at = ?
        WHERE id = ? AND status = 'pending'
      `).bind(now, walletTransactionId));
    }

    statements.push(env.DB.prepare(`
      INSERT INTO audit_log
        (id, actor_user_id, action, resource_type, resource_id, metadata_json)
      SELECT ?, ?, 'crypto_payment_confirmed', 'purchase', ?, ?
      WHERE EXISTS (
        SELECT 1 FROM purchases p
        JOIN crypto_payment_attempts c ON c.purchase_id = p.id
        WHERE p.id = ? AND p.status = 'paid' AND p.paid_at = ?
          AND c.id = ? AND c.status = 'paid' AND c.transaction_hash = ?
      )
    `).bind(
      crypto.randomUUID(), user.id, attempt.purchaseId,
      JSON.stringify({ chainId: 56, transactionHash: receiptHash, confirmations, commissionCount: allocations.length }),
      attempt.purchaseId, now, attempt.id, receiptHash
    ));

    const results = await env.DB.batch(statements);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1 || Number(results?.[1]?.meta?.changes || 0) !== 1) {
      return Response.json({
        error: "Paiement déjà traité ou cotation expirée; contactez le support si les fonds ont été transférés."
      }, { status: 409 });
    }
    if (
      commissionIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1) ||
      postingIndexes.some(index => Number(results?.[index]?.meta?.changes || 0) !== 1)
    ) {
      return Response.json({ error: "Le paiement est confirmé mais la comptabilisation requiert une vérification manuelle." }, {
        status: 503,
        headers: { "Cache-Control": "no-store" }
      });
    }

    return Response.json({
      status: "paid",
      confirmations,
      transactionHash: receiptHash,
      commissions: allocations.map(({ beneficiaryRole, amountMGA }) => ({ beneficiaryRole, amountMGA }))
    }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ error: "Vérification ou comptabilisation blockchain momentanément indisponible." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
