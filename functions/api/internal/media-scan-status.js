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

function authorized(request, env) {
  const secret = env?.MEDIA_SCAN_STATUS_SECRET;
  if (typeof secret !== "string" || secret.length < 32 || /[\r\n\0]/.test(secret)) {
    return { response: json({ error: "Authentification du statut scanner non configurée." }, 503) };
  }
  const authorization = request.headers.get("authorization") || "";
  if (!constantTimeEqual(authorization, `Bearer ${secret}`)) {
    return { response: json({ error: "Authentification invalide." }, 401) };
  }
  // This service binding exists only in Pages Preview. It prevents this
  // recovery endpoint from mutating Production even if a secret is mis-set.
  if (typeof env?.OPERATIONS_AGENT?.fetch !== "function") {
    return { response: json({ error: "Agent Preview indisponible." }, 503) };
  }
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    return { response: json({ error: "Base de données indisponible." }, 503) };
  }
  return {};
}

async function requireEmptyBody(request) {
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > 0)) return false;
  if (!request.body) return true;
  const reader = request.body.getReader();
  try {
    const first = await reader.read();
    if (!first.done && first.value?.byteLength > 0) {
      try { await reader.cancel(); } catch { /* Reject unexpected body. */ }
      return false;
    }
    const second = await reader.read();
    return second.done || !second.value?.byteLength;
  } catch {
    return false;
  } finally {
    try { reader.releaseLock(); } catch { /* Stream may already be cancelled. */ }
  }
}

/**
 * Read-only aggregate queue status. No job IDs, media IDs, object keys,
 * seller data or scan payloads are returned.
 */
export async function onRequestGet({ request, env }) {
  const auth = authorized(request, env);
  if (auth.response) return auth.response;

  try {
    const now = new Date().toISOString();
    const result = await env.DB.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END), 0) AS running,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
        COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed,
        COALESCE(SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END), 0) AS expired,
        COALESCE(SUM(CASE WHEN status IN ('pending','running') AND julianday(expires_at) <= julianday(?) THEN 1 ELSE 0 END), 0) AS staleJobs
      FROM media_scan_jobs
    `).bind(now).first();

    const counts = {};
    for (const key of ["pending", "running", "completed", "failed", "expired", "staleJobs"]) {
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

/**
 * Idempotently expires only pending/running jobs whose lease has expired.
 * It never downloads media, changes review_status, publishes products or
 * retries a job. A subsequent Admin request is required to create a retry.
 */
export async function onRequestPost({ request, env }) {
  const auth = authorized(request, env);
  if (auth.response) return auth.response;
  if (!(await requireEmptyBody(request))) {
    return json({ error: "Cette action n'accepte aucun paramètre." }, 400);
  }

  const now = new Date().toISOString();
  try {
    const writes = await env.DB.batch([
      env.DB.prepare(`
        UPDATE media_scan_jobs
        SET status = 'expired', error_code = 'scanner_job_expired', updated_at = ?
        WHERE status IN ('pending','running') AND callback_received_at IS NULL
          AND julianday(expires_at) <= julianday(?)
      `).bind(now, now),
      env.DB.prepare(`
        UPDATE media_inspections
        SET status = 'error', lease_token = NULL, lease_until = NULL,
            last_error_code = CASE
              WHEN EXISTS (
                SELECT 1 FROM media_scan_jobs
                WHERE inspection_id = media_inspections.id
                  AND status = 'expired' AND error_code = 'scanner_job_expired'
                  AND updated_at = ?
              ) THEN 'scanner_job_expired'
              ELSE 'scanner_lease_expired'
            END,
            updated_at = ?
        WHERE status IN ('pending','error') AND lease_until IS NOT NULL
          AND julianday(lease_until) <= julianday(?)
          AND NOT EXISTS (
            SELECT 1 FROM media_scan_jobs
            WHERE inspection_id = media_inspections.id AND status IN ('pending','running')
          )
      `).bind(now, now, now),
      env.DB.prepare(`
        INSERT INTO audit_log (
          id, actor_user_id, action, resource_type, resource_id, metadata_json
        )
        SELECT lower(hex(randomblob(16))), NULL, 'media_scan_job_expired',
               'media_scan_job', id,
               json_object('mediaId', media_id, 'attempt', attempt, 'expiresAt', expires_at)
        FROM media_scan_jobs
        WHERE status = 'expired' AND error_code = 'scanner_job_expired'
          AND updated_at = ?
          AND NOT EXISTS (
            SELECT 1 FROM audit_log a
            WHERE a.action = 'media_scan_job_expired'
              AND a.resource_type = 'media_scan_job'
              AND a.resource_id = media_scan_jobs.id
          )
      `).bind(now)
    ]);
    const expiredJobs = Number(writes?.[0]?.meta?.changes || 0);
    const releasedLeases = Number(writes?.[1]?.meta?.changes || 0);
    if (!Number.isSafeInteger(expiredJobs) || expiredJobs < 0 ||
        !Number.isSafeInteger(releasedLeases) || releasedLeases < 0) {
      return json({ error: "Résultat de récupération invalide." }, 503);
    }
    return json({ recoveredAt: now, expiredJobs, releasedLeases });
  } catch {
    return json({ error: "Récupération de la file indisponible; les médias restent privés." }, 503);
  }
}
