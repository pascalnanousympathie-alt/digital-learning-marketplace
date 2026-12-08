import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../_shared/rbac.js";

export async function onRequestGet({ request, env }) {
  let admin;
  try { admin = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();

  try {
    const result = await env.DB.prepare(`
      SELECT w.id, w.user_id AS userId, u.display_name AS displayName,
        u.kyc_status AS kycStatus, w.amount_minor AS amountMinor,
        w.currency, w.status, w.risk_reason AS riskReason,
        w.created_at AS createdAt
      FROM withdrawal_requests w
      JOIN users u ON u.id = w.user_id
      WHERE w.status IN ('pending','compliance_hold','approved')
      ORDER BY w.created_at ASC, w.id ASC
      LIMIT 100
    `).all();
    return Response.json({ items: result.results || [] }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ error: "File des demandes de retrait indisponible." }, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
}
