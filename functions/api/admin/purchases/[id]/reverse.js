import { authenticateRequest, authErrorResponse, forbiddenResponse } from "../../../../_shared/rbac.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CLEARING_USER_ID = "00000000-0000-4000-8000-000000000006";

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function onRequestPost({ request, env, params }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (user.role !== "admin") return forbiddenResponse();

  const purchaseId = typeof params?.id === "string" ? params.id : "";
  if (!UUID.test(purchaseId)) return json({ error: "Identifiant d'achat invalide." }, 400);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return json({ error: "Content-Type application/json requis." }, 415);

  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4096) return json({ error: "Requête trop volumineuse." }, 413);
    body = JSON.parse(raw);
  } catch { return json({ error: "Corps JSON invalide." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Objet JSON requis." }, 400);

  const targetStatus = body.decision === "refund" ? "refunded" : body.decision === "chargeback" ? "chargeback" : "";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!targetStatus || reason.length < 5 || reason.length > 1000) return json({ error: "Décision ou motif invalide." }, 400);

  try {
    const purchase = await env.DB.prepare("SELECT id, status FROM purchases WHERE id = ? LIMIT 1").bind(purchaseId).first();
    if (!purchase) return json({ error: "Achat introuvable." }, 404);
    if (purchase.status === targetStatus) return json({ status: targetStatus, replayed: true, externalRefund: false });
    if (purchase.status !== "paid") return json({ error: "Seul un achat payé peut être inversé." }, 409);

    const result = await env.DB.prepare(`
      SELECT id, beneficiary_user_id AS beneficiaryUserId,
        beneficiary_role AS beneficiaryRole, amount_mga AS amountMGA, status
      FROM commission_ledger
      WHERE purchase_id = ? AND reversal_of IS NULL
      ORDER BY created_at ASC, id ASC
    `).bind(purchaseId).all();
    const commissions = result.results || [];
    if (commissions.some(item => !["available", "pending"].includes(item.status))) {
      return json({ error: "Une commission est déjà réservée ou inversée; revue manuelle requise." }, 409);
    }

    const clearing = await env.DB.prepare(`
      SELECT wa.id, wa.status FROM wallet_accounts wa
      WHERE wa.user_id = ? AND wa.currency = 'MGA' LIMIT 1
    `).bind(CLEARING_USER_ID).first();
    if (commissions.some(item => item.status === "available") && (!clearing || clearing.status !== "frozen")) {
      return json({ error: "Compte de compensation indisponible; aucune écriture n'a été modifiée." }, 503);
    }

    for (const commission of commissions.filter(item => item.status === "available")) {
      const account = await env.DB.prepare(`
        SELECT wa.id, wa.status,
          COALESCE(SUM(CASE WHEN wt.status = 'posted' AND e.direction = 'credit' THEN e.amount_minor
                            WHEN wt.status = 'posted' AND e.direction = 'debit' THEN -e.amount_minor
                            ELSE 0 END), 0) AS balance,
          (SELECT COALESCE(SUM(amount_minor), 0) FROM withdrawal_requests
           WHERE user_id = ? AND currency = 'MGA'
             AND status IN ('pending','compliance_hold','approved')) AS reserved
        FROM wallet_accounts wa
        LEFT JOIN wallet_ledger_entries e ON e.account_id = wa.id AND e.currency = 'MGA'
        LEFT JOIN wallet_transactions wt ON wt.id = e.transaction_id AND wt.currency = 'MGA'
        WHERE wa.user_id = ? AND wa.currency = 'MGA'
        GROUP BY wa.id LIMIT 1
      `).bind(commission.beneficiaryUserId, commission.beneficiaryUserId).first();
      const balance = Number(account?.balance || 0);
      const reserved = Number(account?.reserved || 0);
      const amount = Number(commission.amountMGA);
      if (!account || account.status !== "active" ||
          !Number.isSafeInteger(balance) || !Number.isSafeInteger(reserved) ||
          !Number.isSafeInteger(amount) || amount <= 0 || balance - reserved < amount) {
        return json({ error: "Solde disponible insuffisant pour inverser une commission; revue manuelle requise." }, 409);
      }
    }

    const statements = [
      env.DB.prepare("UPDATE purchases SET status = ? WHERE id = ? AND status = 'paid'").bind(targetStatus, purchaseId)
    ];
    for (const commission of commissions) {
      statements.push(
        env.DB.prepare(`UPDATE commission_ledger SET status = 'reversed' WHERE id = ? AND status = ? AND EXISTS(SELECT 1 FROM purchases WHERE id = ? AND status = ? )`).bind(commission.id, commission.status, purchaseId, targetStatus),
        env.DB.prepare(`INSERT INTO commission_ledger (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
          SELECT ?, ?, ?, ?, ?, 'reversed', ? WHERE EXISTS(
            SELECT 1 FROM purchases WHERE id = ? AND status = ?
          )`).bind(crypto.randomUUID(), purchaseId, commission.beneficiaryUserId, commission.beneficiaryRole, commission.amountMGA, commission.id, purchaseId, targetStatus)
      );
      if (commission.status === "available") {
        const transactionId = crypto.randomUUID();
        statements.push(
          env.DB.prepare(`INSERT INTO wallet_transactions (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
            SELECT ?, ?, 'MGA', 'commission_reversal', 'pending', 'purchase', ?
            WHERE EXISTS(SELECT 1 FROM purchases WHERE id = ? AND status = ?)`).bind(
            transactionId, `purchase-reversal:${purchaseId}:${commission.id}`, purchaseId, purchaseId, targetStatus
          ),
          env.DB.prepare(`INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
            SELECT ?, ?, id, 'debit', ?, 'MGA' FROM wallet_accounts
            WHERE user_id = ? AND currency = 'MGA' AND status = 'active'
              AND EXISTS(SELECT 1 FROM purchases WHERE id = ? AND status = ?) LIMIT 1`).bind(
            crypto.randomUUID(), transactionId, commission.amountMGA, commission.beneficiaryUserId, purchaseId, targetStatus
          ),
          env.DB.prepare(`INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
            SELECT ?, ?, id, 'credit', ?, 'MGA' FROM wallet_accounts
            WHERE user_id = ? AND currency = 'MGA' AND status = 'frozen'
              AND EXISTS(SELECT 1 FROM purchases WHERE id = ? AND status = ?) LIMIT 1`).bind(
            crypto.randomUUID(), transactionId, commission.amountMGA, CLEARING_USER_ID, purchaseId, targetStatus
          ),
          env.DB.prepare(`UPDATE wallet_transactions SET status = 'posted', posted_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending' AND EXISTS(SELECT 1 FROM purchases WHERE id = ? AND status = ? )`).bind(transactionId, purchaseId, targetStatus)
        );
      }
    }
    statements.push(env.DB.prepare(`INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
      SELECT ?, ?, ?, 'purchase', ?, ? WHERE EXISTS(
        SELECT 1 FROM purchases WHERE id = ? AND status = ?
      )`).bind(
      crypto.randomUUID(), user.id, `purchase_${targetStatus}`, purchaseId,
      JSON.stringify({ reason, commissionCount: commissions.length, externalRefund: false }),
      purchaseId, targetStatus
    ));

    const results = await env.DB.batch(statements);
    if (!results?.[0]?.meta?.changes) return json({ error: "Achat déjà traité; rechargez son état avant toute nouvelle action." }, 409);
    return json({ status: targetStatus, reversedCommissions: commissions.length, externalRefund: false });
  } catch {
    return json({ error: "Inversion comptable indisponible; aucun remboursement externe n'a été envoyé." }, 503);
  }
}
