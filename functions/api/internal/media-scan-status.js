const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};

function json(data, status = 200) {
  return Response.json(data, { status, headers: NO_STORE_HEADERS });
}

function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let index = 0; index < a.length; index++) mismatch |= a[index] ^ b[index];
  return mismatch === 0;
}

/**
 * Read-only aggregate queue status for the scheduled Operations Agent.
 * Never returns job IDs, media IDs, object keys, seller data or scan payloads.
 */
export async function onRequestGet({ request, env }) {
  const secret = env?.MEDIA_SCAN_STATUS_SECRET;
  if (typeof secret !== "string" || secret.length < 32 || /[\r\n\0]/.test(secret)) {
    return json({ error: "Authentification du statut scanner non configurée." }, 503);
  }
  const authorization = request.headers.get("authorization") || "";
  if (!constantTimeEqual(authorization, `Bearer ${secret}`)) {
    return json({ error: "Authentification invalide." }, 401);
  }
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    return json({ error: "Base de données indisponible." }, 503);
  }

  try {
    const now = new Date().toISOString();
    const result = await env.DB.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END), 0) AS running,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
        COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed,
        COALESCE(SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END), 0) AS expired,
        COALESCE(SUM(CASE WHEN status = 'running' AND julianday(expires_at) <= julianday(?) THEN 1 ELSE 0 END), 0) AS staleRunning
      FROM media_scan_jobs
    `).bind(now).first();

    const counts = {};
    for (const key of ["pending", "running", "completed", "failed", "expired", "staleRunning"]) {
      const value = Number(result?.[key] ?? 0);
      if (!Number.isSafeInteger(value) || value < 0) {
        return json({ error: "État agrégé de la file invalide." }, 503);
      }
      counts[key] = value;
    }
    return json({ checkedAt: now, counts });
  } catch {
    return json({ error: "État agrégé de la file indisponible." }, 503);
  }
}
