import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";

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

  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 2048) return json({ error: "Requête trop volumineuse." }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Corps JSON invalide." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(field => field !== "action" && field !== "reason") ||
      !["hold", "reject"].includes(body.action) ||
      typeof body.reason !== "string" || body.reason.trim().length < 5 || body.reason.trim().length > 500) {
    return json({ error: "Action ou motif de revue invalide. Seuls hold et reject sont autorisés." }, 400);
  }

  const status = body.action === "reject" ? "rejected" : "compliance_hold";
  const reason = body.reason.trim();
  const now = new Date().toISOString();
  try {
    const results = await env.DB.batch([
      env.DB.prepare(`
        UPDATE withdrawal_requests
        SET status = ?, risk_reason = ?
        WHERE id = ? AND status IN ('pending','compliance_hold')
      `).bind(status, reason, requestId),
      env.DB.prepare(`
        INSERT INTO audit_log
          (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        SELECT ?, ?, ?, 'withdrawal_request', ?, ?
        WHERE EXISTS (
          SELECT 1 FROM withdrawal_requests
          WHERE id = ? AND status = ? AND risk_reason = ?
        )
      `).bind(
        crypto.randomUUID(), admin.id,
        body.action === "reject" ? "withdrawal_rejected" : "withdrawal_held",
        requestId,
        JSON.stringify({ action: body.action, reason, reviewedAt: now }),
        requestId, status, reason
      )
    ]);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
      return json({ error: "Demande introuvable ou déjà traitée." }, 409);
    }
    if (Number(results?.[1]?.meta?.changes || 0) !== 1) {
      return json({ error: "Journal d'audit non enregistré; vérifiez la demande avant toute autre action." }, 503);
    }
    return json({ id: requestId, status, payout: "disabled" });
  } catch {
    return json({ error: "Revue de conformité indisponible." }, 503);
  }
}
