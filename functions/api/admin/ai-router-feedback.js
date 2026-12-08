import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../_shared/rbac.js";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    }
  });
}

export async function onRequestPost({ request, env }) {
  let admin;
  try {
    admin = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();

  if (!env?.COARENA_API_KEY ||
      env.COARENA_DATA_STORAGE_APPROVED !== "true" ||
      env.COARENA_FREE_ONLY_CONFIRMED !== "true") {
    return json({ error: "Feedback Coarena désactivé: configuration Preview non approuvée." }, 503);
  }
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "Content-Type application/json requis." }, 415);
  }

  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4096) {
      return json({ error: "Requête trop volumineuse." }, 413);
    }
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Corps JSON invalide." }, 400);
  }

  const requestId = typeof body?.request_id === "string" ? body.request_id.trim() : "";
  const rating = body?.rating;
  if (!/^[A-Za-z0-9_-]{8,160}$/.test(requestId) || !["up", "down"].includes(rating)) {
    return json({ error: "Identifiant de réponse ou évaluation invalide." }, 400);
  }

  try {
    const response = await fetch("https://coarena.ai/api/v1/feedback", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.COARENA_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ request_id: requestId, rating }),
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      return json({ error: response.status === 401 || response.status === 403
        ? "Coarena a refusé le feedback: vérifiez la portée inference:write."
        : "Coarena n'a pas accepté le feedback." }, 502);
    }
    return json({ ok: true, message: "Évaluation transmise à Coarena." });
  } catch {
    return json({ error: "Service de feedback Coarena temporairement indisponible." }, 503);
  }
}
