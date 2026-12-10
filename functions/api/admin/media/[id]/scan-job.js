import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";
import { MAX_SCANNABLE_MEDIA_BYTES } from "../../../../_shared/media-limits.js";
import { isSafeMediaObjectKey, isStoredMediaMimeType } from "../../../../_shared/media-types.js";
import { deriveMediaScanToken, isValidMediaScanRunnerSecret, sha256Hex } from "../../../../_shared/media-scan-auth.js";

const JOB_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ADMIN_JOBS_PER_WINDOW = 10;
const RATE_WINDOW_MINUTES = 15;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

async function expireStaleScanState(env, adminId, media, nowIso) {
  const expiredCode = "scanner_job_expired";
  await env.DB.batch([
    env.DB.prepare(`
      UPDATE media_scan_jobs
      SET status = 'expired', error_code = ?, updated_at = ?
      WHERE inspection_id = ? AND media_id = ? AND object_key = ? AND object_size = ?
        AND status IN ('pending','running') AND callback_received_at IS NULL
        AND julianday(expires_at) <= julianday(?)
    `).bind(
      expiredCode, nowIso, media.inspection_id, media.id,
      media.private_object_key, Number(media.byte_size), nowIso
    ),
    env.DB.prepare(`
      UPDATE media_inspections
      SET status = 'error', lease_token = NULL, lease_until = NULL,
          last_error_code = CASE
            WHEN EXISTS (
              SELECT 1 FROM media_scan_jobs
              WHERE inspection_id = ? AND status = 'expired'
                AND error_code = ? AND updated_at = ?
            ) THEN ?
            ELSE 'scanner_lease_expired'
          END,
          updated_at = ?
      WHERE id = ? AND media_id = ? AND status IN ('pending','error')
        AND lease_until IS NOT NULL
        AND julianday(lease_until) <= julianday(?)
        AND NOT EXISTS (
          SELECT 1 FROM media_scan_jobs
          WHERE inspection_id = ? AND status IN ('pending','running')
        )
    `).bind(
      media.inspection_id, expiredCode, nowIso, expiredCode,
      nowIso, media.inspection_id, media.id, nowIso, media.inspection_id
    ),
    env.DB.prepare(`
      INSERT INTO audit_log (
        id, actor_user_id, action, resource_type, resource_id, metadata_json
      )
      SELECT lower(hex(randomblob(16))), ?, 'media_scan_job_expired',
             'media_scan_job', j.id,
             json_object('mediaId', j.media_id, 'attempt', j.attempt, 'expiresAt', j.expires_at)
      FROM media_scan_jobs j
      WHERE j.inspection_id = ? AND j.media_id = ?
        AND j.status = 'expired' AND j.error_code = ? AND j.updated_at = ?
    `).bind(adminId, media.inspection_id, media.id, expiredCode, nowIso)
  ]);
}

export async function onRequestPost({ request, env, params }) {
  let admin;
  try {
    admin = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();
  if (!env?.DB || typeof env.DB.batch !== "function") {
    return json({ error: "Base de données indisponible." }, 503);
  }
  const runnerSecret = env.MEDIA_SCAN_RUNNER_SECRET;
  const callbackSecret = env.MEDIA_SCAN_CALLBACK_SECRET;
  if (!isValidMediaScanRunnerSecret(runnerSecret) ||
      typeof callbackSecret !== "string" || callbackSecret.length < 32 ||
      /[\r\n\0]/.test(callbackSecret)) {
    return json({ error: "Configuration du scanner GitHub Actions absente; le média reste privé." }, 503);
  }
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null &&
      (!/^\\d+$/.test(declaredLength) || Number(declaredLength) > 0)) {
    try { await request.body?.cancel(); } catch { /* Reject unexpected request bodies. */ }
    return json({ error: "Cette opération n'accepte aucun corps de requête." }, 400);
  }
  if (request.body !== null) {
    const reader = request.body.getReader();
    try {
      const first = await reader.read();
      if (!first.done && first.value?.byteLength > 0) {
        try { await reader.cancel(); } catch { /* Reject unexpected request bodies. */ }
        return json({ error: "Cette opération n'accepte aucun corps de requête." }, 400);
      }
      // The stream may exist even when it carries zero bytes (Content-Length: 0).
      // Consume only enough to prove emptiness; no payload is persisted or parsed.
    } catch {
      try { await reader.cancel(); } catch { /* Reject uninspectable request bodies. */ }
      return json({ error: "Corps de requête impossible à vérifier." }, 400);
    } finally {
      try { reader.releaseLock(); } catch { /* Stream already cancelled. */ }
    }
  }

  const mediaId = params?.id || "";
  if (!/^[0-9a-f-]{36}$/i.test(mediaId)) {
    return json({ error: "Identifiant média invalide." }, 400);
  }

  let media;
  try {
    media = await env.DB.prepare(`
      SELECT m.id, m.product_id, m.private_object_key, m.mime_type, m.byte_size,
             m.review_status, i.id AS inspection_id, i.status AS inspection_status,
             i.attempts AS inspection_attempts, i.lease_until
      FROM media_assets m
      JOIN media_inspections i ON i.media_id = m.id
      WHERE m.id = ?
      LIMIT 1
    `).bind(mediaId).first();
  } catch {
    return json({ error: "État du média indisponible; aucun scan lancé." }, 503);
  }
  if (!media || media.review_status !== "pending") {
    return json({ error: "Média privé en attente introuvable." }, 404);
  }
  const objectSize = Number(media.byte_size);
  const validObjectKey = isSafeMediaObjectKey(media.product_id, media.id, media.private_object_key, media.mime_type);
  if (!Number.isSafeInteger(objectSize) || objectSize <= 0 || objectSize > MAX_SCANNABLE_MEDIA_BYTES ||
      !isStoredMediaMimeType(media.mime_type) || !validObjectKey) {
    return json({ error: "Format ou taille hors de l'enveloppe de scan intégral prise en charge." }, 422);
  }
  if (!["pending", "error"].includes(media.inspection_status)) {
    return json({ error: "Inspection non réessayable dans son état actuel." }, 409);
  }

  try {
    const recent = await env.DB.prepare(`
      SELECT COUNT(*) AS total
      FROM audit_log
      WHERE actor_user_id = ?
        AND action = 'media_scan_job_requested'
        AND created_at >= datetime('now', ?)
    `).bind(admin.id, "-" + RATE_WINDOW_MINUTES + " minutes").first();
    if (Number(recent?.total || 0) >= MAX_ADMIN_JOBS_PER_WINDOW) {
      return json({ error: "Limite temporaire de demandes de scan atteinte." }, 429);
    }
  } catch {
    return json({ error: "Contrôle de fréquence indisponible; aucun scan lancé." }, 503);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  try {
    await expireStaleScanState(env, admin.id, media, nowIso);
  } catch {
    return json({ error: "Réconciliation d'un scan expiré indisponible; le média reste privé." }, 503);
  }
  const expiresAt = new Date(now.getTime() + JOB_TTL_MS).toISOString();
  const jobId = crypto.randomUUID();
  let nonce, leaseToken;
  let nonceDigest, leaseDigest;
  try {
    [nonce, leaseToken] = await Promise.all([
      deriveMediaScanToken(runnerSecret, "nonce", jobId),
      deriveMediaScanToken(runnerSecret, "lease", jobId)
    ]);
    [nonceDigest, leaseDigest] = await Promise.all([
      sha256Hex(nonce),
      sha256Hex(leaseToken)
    ]);
  } catch {
    return json({ error: "Autorisation du runner indisponible; le média reste privé." }, 503);
  }
  const attempt = Math.max(0, Number(media.inspection_attempts) || 0) + 1;

  try {
    const writes = await env.DB.batch([
      env.DB.prepare(`
        UPDATE media_inspections
        SET lease_token = ?, lease_until = ?, attempts = attempts + 1,
            last_error_code = NULL, updated_at = ?
        WHERE id = ? AND status IN ('pending','error')
          AND (lease_until IS NULL OR julianday(lease_until) <= julianday(?))
          AND attempts = ?
      `).bind(leaseToken, expiresAt, nowIso, media.inspection_id, nowIso,
        Math.max(0, Number(media.inspection_attempts) || 0)),
      env.DB.prepare(`
        INSERT INTO media_scan_jobs (
          id, inspection_id, media_id, object_key, object_size, attempt,
          nonce_sha256, lease_token_sha256, expires_at, status,
          created_at, updated_at
        )
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?
        WHERE EXISTS (
          SELECT 1 FROM media_inspections
          WHERE id = ? AND lease_token = ? AND lease_until = ?
        )
      `).bind(jobId, media.inspection_id, media.id, media.private_object_key,
        objectSize, attempt, nonceDigest, leaseDigest, expiresAt, nowIso, nowIso,
        media.inspection_id, leaseToken, expiresAt),
      env.DB.prepare(`
        INSERT INTO audit_log (
          id, actor_user_id, action, resource_type, resource_id, metadata_json
        )
        SELECT ?, ?, 'media_scan_job_requested', 'media_asset', ?, ?
        WHERE EXISTS (SELECT 1 FROM media_scan_jobs WHERE id = ?)
      `).bind(crypto.randomUUID(), admin.id, media.id,
        JSON.stringify({ jobId, objectSize, mimeType: media.mime_type, attempt }),
        jobId)
    ]);
    if (Number(writes?.[0]?.meta?.changes || 0) !== 1 ||
        Number(writes?.[1]?.meta?.changes || 0) !== 1 ||
        Number(writes?.[2]?.meta?.changes || 0) !== 1) {
      return json({ error: "Le média est déjà réservé ou le job n'a pas pu être créé." }, 409);
    }
  } catch {
    return json({ error: "Création du job impossible; le média reste privé." }, 503);
  }

  // The GitHub-hosted Actions queue worker claims this durable job on its
  // scheduled run. No host, PAT, object locator, nonce or file is sent to GitHub.
  return json({ ok: true, jobId, status: "queued", expiresAt }, 202);
}