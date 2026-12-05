import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";

export async function onRequestGet({ request, env }) {
  let user;
  try {
    user = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }

  try {
    const account = await env.DB.prepare(`
      SELECT wa.id,
        COALESCE(SUM(CASE WHEN wt.status = 'posted' AND e.direction = 'credit' THEN e.amount_minor
                          WHEN wt.status = 'posted' AND e.direction = 'debit' THEN -e.amount_minor
                          ELSE 0 END), 0) AS ledger_balance
      FROM wallet_accounts wa
      LEFT JOIN wallet_ledger_entries e ON e.account_id = wa.id AND e.currency = wa.currency
      LEFT JOIN wallet_transactions wt ON wt.id = e.transaction_id AND wt.currency = wa.currency
      WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'active'
      GROUP BY wa.id
      LIMIT 1
    `).bind(user.id).first();

    const commissions = await env.DB.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN c.status = 'pending' THEN c.amount_mga ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN c.status = 'available' AND EXISTS (
          SELECT 1
          FROM wallet_transactions wt
          JOIN wallet_ledger_entries e ON e.transaction_id = wt.id
          JOIN wallet_accounts wa ON wa.id = e.account_id
          WHERE wt.status = 'posted'
            AND wt.reference_type = 'commission'
            AND wt.reference_id = c.id
            AND wa.user_id = c.beneficiary_user_id
            AND wa.currency = 'MGA'
            AND e.currency = 'MGA'
            AND e.direction = 'credit'
            AND e.amount_minor = c.amount_mga
        ) THEN c.amount_mga ELSE 0 END), 0) AS available
      FROM commission_ledger c
      WHERE c.beneficiary_user_id = ?
    `).bind(user.id).first();

    const reserved = await env.DB.prepare(`
      SELECT COALESCE(SUM(amount_minor), 0) AS amount
      FROM withdrawal_requests
      WHERE user_id = ? AND currency = 'MGA'
        AND status IN ('pending', 'compliance_hold', 'approved')
    `).bind(user.id).first();

    const history = await env.DB.prepare(`
      SELECT wt.id, wt.transaction_type AS type, wt.reference_type AS referenceType,
        wt.reference_id AS referenceId, wt.posted_at AS postedAt,
        SUM(CASE WHEN e.direction = 'credit' THEN e.amount_minor ELSE 0 END) AS credit,
        SUM(CASE WHEN e.direction = 'debit' THEN e.amount_minor ELSE 0 END) AS debit
      FROM wallet_accounts wa
      JOIN wallet_ledger_entries e ON e.account_id = wa.id AND e.currency = 'MGA'
      JOIN wallet_transactions wt ON wt.id = e.transaction_id AND wt.currency = 'MGA' AND wt.status = 'posted'
      WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'active'
      GROUP BY wt.id
      ORDER BY wt.posted_at DESC, wt.created_at DESC
      LIMIT 20
    `).bind(user.id).all();

    const balance = Number(account?.ledger_balance || 0);
    const reservedAmount = Number(reserved?.amount || 0);
    const pendingAmount = Number(commissions?.pending || 0);
    const availableCommissionAmount = Number(commissions?.available || 0);
    if (![balance, reservedAmount, pendingAmount, availableCommissionAmount].every(Number.isSafeInteger) ||
        balance < 0 || reservedAmount < 0 || pendingAmount < 0 || availableCommissionAmount < 0) {
      throw new Error("Wallet totals are outside the supported MGA range.");
    }

    return Response.json({
      currency: "MGA",
      balanceMGA: balance,
      reservedMGA: reservedAmount,
      availableMGA: Math.max(0, balance - reservedAmount),
      availableCommissionsMGA: availableCommissionAmount,
      pendingCommissionsMGA: pendingAmount,
      history: (history.results || []).map(row => ({
        id: row.id,
        type: row.type,
        referenceType: row.referenceType,
        referenceId: row.referenceId,
        postedAt: row.postedAt,
        creditMGA: Number(row.credit || 0),
        debitMGA: Number(row.debit || 0)
      }))
    }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ error: "Solde interne indisponible pour le moment." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
