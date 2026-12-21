import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";
import { readBoundedJson } from "../../../../_shared/http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

export async function onRequestPost({ request, env, params }) {
  let admin;
  try { admin = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();

  const requestId = params?.id || "";
  if (!UUID.test(requestId)) return json({ error: "Identifiant de demande invalide." }, 400);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ error: "Content-Type application/json requis." }, 415);
  }

  const parsed = await readBoundedJson(request, 2048);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const body = parsed.value;

  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(field => field !== "action" && field !== "reason") ||
      !["hold", "reject"].includes(body.action) ||
      typeof body.reason !== "string" || body.reason.trim().length < 5 || body.reason.trim().length > 500) {
    return json({ error: "Action ou motif de revue invalide. Seuls hold et reject sont autorisés." }, 400);
  }

  const status = body.action === "reject" ? "rejected" : "compliance_hold";
  const reason = body.reason.trim();
  const now = new Date().toISOString();
  const auditId = crypto.randomUUID();
  try {
    // In the same atomic batch, record only a still-reviewable request, then
    // bind the state transition to this exact audit event. A stale replay
    // cannot append another rejection audit merely by matching the final state.
    const results = await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO audit_log
          (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        SELECT ?, ?, ?, 'withdrawal_request', ?, ?
        WHERE EXISTS (
          SELECT 1 FROM withdrawal_requests
          WHERE id = ? AND status IN ('pending','compliance_hold')
        )
      `).bind(
        auditId, admin.id,
        body.action === "reject" ? "withdrawal_rejected" : "withdrawal_held",
        requestId,
        JSON.stringify({ action: body.action, reason, reviewedAt: now }),
        requestId
      ),
      env.DB.prepare(`
        UPDATE withdrawal_requests
        SET status = ?, risk_reason = ?
        WHERE id = ? AND status IN ('pending','compliance_hold')
          AND EXISTS (
            SELECT 1 FROM audit_log
            WHERE id = ? AND resource_type = 'withdrawal_request'
              AND resource_id = ?
          )
      `).bind(status, reason, requestId, auditId, requestId)
    ]);
    if (Number(results?.[1]?.meta?.changes || 0) !== 1) {
      return json({ error: "Demande introuvable ou déjà traitée." }, 409);
    }
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
      return json({ error: "Journal d'audit non enregistré; vérifiez la demande avant toute autre action." }, 503);
    }
    return json({ id: requestId, status, payout: "disabled" });
  } catch {
    return json({ error: "Revue de conformité indisponible." }, 503);
  }
}
