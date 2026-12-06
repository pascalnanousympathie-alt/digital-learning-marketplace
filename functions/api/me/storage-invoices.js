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
      SELECT activated_at AS activatedAt, next_billing_at AS nextBillingAt
      FROM seller_storage_accounts
      WHERE seller_user_id = ? LIMIT 1
    `).bind(user.id).first();

    const storage = await env.DB.prepare(`
      SELECT COALESCE(SUM(m.byte_size), 0) AS totalBytes
      FROM products p
      JOIN media_assets m ON m.product_id = p.id
      WHERE p.owner_user_id = ? AND p.status = 'approved'
    `).bind(user.id).first();

    const invoices = await env.DB.prepare(`
      SELECT id, period_start AS periodStart, period_end AS periodEnd,
        storage_bytes AS storageBytes, usd_amount_micros AS usdAmountMicros,
        fx_rate_mga_micros AS fxRateMgaMicros, amount_mga AS amountMGA,
        fx_source AS fxSource, fx_source_url AS fxSourceUrl,
        fx_published_at AS fxPublishedAt, status, created_at AS createdAt,
        paid_at AS paidAt
      FROM seller_storage_invoices
      WHERE seller_user_id = ?
      ORDER BY period_start DESC, created_at DESC
      LIMIT 50
    `).bind(user.id).all();

    const totalBytes = Number(storage?.totalBytes || 0);
    if (!Number.isSafeInteger(totalBytes) || totalBytes < 0) {
      throw new Error("Stored media size is outside the supported range.");
    }
    return Response.json({
      currency: "MGA",
      storageBytes: totalBytes,
      activatedAt: account?.activatedAt || null,
      nextBillingAt: account?.nextBillingAt || null,
      invoices: (invoices.results || []).map(row => ({
        id: row.id,
        periodStart: row.periodStart,
        periodEnd: row.periodEnd,
        storageBytes: Number(row.storageBytes),
        usdAmountMicros: Number(row.usdAmountMicros),
        fxRateMgaMicros: Number(row.fxRateMgaMicros),
        amountMGA: Number(row.amountMGA),
        fxSource: row.fxSource,
        fxSourceUrl: row.fxSourceUrl,
        fxPublishedAt: row.fxPublishedAt,
        status: row.status,
        createdAt: row.createdAt,
        paidAt: row.paidAt
      }))
    }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ error: "Historique des frais de stockage indisponible." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
