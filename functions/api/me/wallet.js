import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";

export async function onRequestGet({ request, env }) {
  let user;
  try {
    user = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }

  try {
    const accountsResult = await env.DB.prepare(`
      SELECT wa.currency,
        COALESCE(SUM(CASE WHEN wt.status = 'posted' AND e.direction = 'credit' THEN e.amount_minor
                          WHEN wt.status = 'posted' AND e.direction = 'debit' THEN -e.amount_minor
                          ELSE 0 END), 0) AS ledger_balance
      FROM wallet_accounts wa
      LEFT JOIN wallet_ledger_entries e ON e.account_id = wa.id AND e.currency = wa.currency
      LEFT JOIN wallet_transactions wt ON wt.id = e.transaction_id AND wt.currency = wa.currency
      WHERE wa.user_id = ? AND wa.status = 'active'
      GROUP BY wa.id, wa.currency
      ORDER BY wa.currency ASC
    `).bind(user.id).all();

    const reservedResult = await env.DB.prepare(`
      SELECT currency, COALESCE(SUM(amount_minor), 0) AS amount
      FROM withdrawal_requests
      WHERE user_id = ? AND status IN ('pending', 'compliance_hold', 'approved')
      GROUP BY currency
    `).bind(user.id).all();

    const pending = await env.DB.prepare(`
      SELECT COALESCE(SUM(amount_mga), 0) AS amount
      FROM commission_ledger
      WHERE beneficiary_user_id = ? AND status = 'pending'
    `).bind(user.id).first();

    const reservedByCurrency = new Map((reservedResult.results || []).map(row => [
      row.currency,
      Number(row.amount || 0)
    ]));
    const accounts = (accountsResult.results || []).map(row => {
      const currency = String(row.currency || "");
      const balanceMinor = Number(row.ledger_balance || 0);
      const reservedMinor = reservedByCurrency.get(currency) || 0;
      if (!/^[A-Z0-9]{3,10}$/.test(currency) ||
          ![balanceMinor, reservedMinor].every(Number.isSafeInteger) ||
          balanceMinor < 0 || reservedMinor < 0) {
        throw new Error("Wallet totals are outside the supported range.");
      }
      return {
        currency,
        balanceMinor,
        reservedMinor,
        availableMinor: Math.max(0, balanceMinor - reservedMinor)
      };
    });

    const mga = accounts.find(account => account.currency === "MGA") || {
      currency: "MGA", balanceMinor: 0, reservedMinor: 0, availableMinor: 0
    };
    const pendingAmount = Number(pending?.amount || 0);
    if (!Number.isSafeInteger(pendingAmount) || pendingAmount < 0) {
      throw new Error("Pending commission total is outside the supported MGA range.");
    }

    const history = await env.DB.prepare(`
      SELECT wt.id, wt.transaction_type AS type, wt.reference_type AS referenceType,
        wt.reference_id AS referenceId, wt.currency, wt.posted_at AS postedAt,
        SUM(CASE WHEN e.direction = 'credit' THEN e.amount_minor ELSE 0 END) AS credit,
        SUM(CASE WHEN e.direction = 'debit' THEN e.amount_minor ELSE 0 END) AS debit
      FROM wallet_accounts wa
      JOIN wallet_ledger_entries e ON e.account_id = wa.id AND e.currency = wa.currency
      JOIN wallet_transactions wt ON wt.id = e.transaction_id AND wt.currency = wa.currency AND wt.status = 'posted'
      WHERE wa.user_id = ? AND wa.status = 'active'
      GROUP BY wt.id, wt.currency
      ORDER BY wt.posted_at DESC, wt.created_at DESC
      LIMIT 50
    `).bind(user.id).all();

    return Response.json({
      currency: "MGA",
      balanceMGA: mga.balanceMinor,
      reservedMGA: mga.reservedMinor,
      availableMGA: mga.availableMinor,
      pendingCommissionsMGA: pendingAmount,
      accounts,
      history: (history.results || []).map(row => ({
        id: row.id,
        type: row.type,
        referenceType: row.referenceType,
        referenceId: row.referenceId,
        currency: row.currency,
        postedAt: row.postedAt,
        creditMinor: Number(row.credit || 0),
        debitMinor: Number(row.debit || 0),
        ...(row.currency === "MGA" ? {
          creditMGA: Number(row.credit || 0),
          debitMGA: Number(row.debit || 0)
        } : {})
      }))
    }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ error: "Solde interne indisponible pour le moment." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
