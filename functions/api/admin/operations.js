import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../_shared/rbac.js";

const AGENT_ORIGIN = "https://operations-agent.internal";
const ADMIN_ROLES = ["admin"];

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

async function authorizeAdmin(request, env) {
  let user;
  try {
    user = await authenticateRequest(request, env);
  } catch (error) {
    return { response: authErrorResponse(error) };
  }
  if (!hasAnyRole(user, ADMIN_ROLES)) {
    return { response: forbiddenResponse() };
  }
  return { user };
}

async function hasRequestBody(request) {
  if (!request.body) return false;
  const reader = request.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return false;
      if (value?.byteLength > 0) {
        try { await reader.cancel(); } catch { /* Reject non-empty bodies. */ }
        return true;
      }
    }
  } catch {
    return true;
  } finally {
    reader.releaseLock();
  }
}

async function callOperationsAgent(env, path, method) {
  if (!env?.OPERATIONS_AGENT || typeof env.OPERATIONS_AGENT.fetch !== "function") {
    return json({ error: "Agent des opérations Preview indisponible." }, 503);
  }

  try {
    const response = await env.OPERATIONS_AGENT.fetch(new Request(
      `${AGENT_ORIGIN}${path}`,
      {
        method,
        headers: { Accept: "application/json" }
      }
    ));
    let payload;
    try {
      payload = await response.json();
    } catch {
      return json({ error: "Réponse de l'Agent des opérations invalide." }, 502);
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return json({ error: "Réponse de l'Agent des opérations invalide." }, 502);
    }
    return json(payload, response.status);
  } catch {
    return json({ error: "Agent des opérations momentanément indisponible." }, 503);
  }
}

/**
 * Admin-only: return the last 25 sanitized Preview readiness audit records.
 */
export async function onRequestGet({ request, env }) {
  const auth = await authorizeAdmin(request, env);
  if (auth.response) return auth.response;
  return callOperationsAgent(env, "/internal/runs", "GET");
}

/**
 * Admin-only: trigger the fixed, read-only Preview readiness audit.
 * Arbitrary request bodies, paths, URLs and task parameters are never accepted.
 */
export async function onRequestPost({ request, env }) {
  const auth = await authorizeAdmin(request, env);
  if (auth.response) return auth.response;

  if (await hasRequestBody(request)) {
    return json({ error: "Cette action n'accepte aucun paramètre." }, 400);
  }
  return callOperationsAgent(env, "/internal/readiness-audit", "POST");
}
