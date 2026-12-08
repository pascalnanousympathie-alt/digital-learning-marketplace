import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";
import { getMediaBucket } from "../../../../_shared/b2-storage.js";
import { readBoundedJson } from "../../../../_shared/http.js";

const MAX_BATCH = 10;
const LEASE_MS = 5 * 60 * 1000;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXTENSION_BY_MIME = Object.freeze({ "application/pdf": "pdf", "video/mp4": "mp4", "video/webm": "webm" });

function validObjectKey(value, productId, mediaId, mimeType) {
  const extension = EXTENSION_BY_MIME[mimeType];
  return Boolean(extension && UUID.test(productId || "") && UUID.test(mediaId || "") &&
    value === `products/${productId}/${mediaId}.${extension}`);
}
async function markJob(env, job, token, status, code, actorId) {
  const action = status === "orphan_review" ? "rejected_media_purge_held" : "rejected_media_purge_retry";
  return env.DB.batch([
    env.DB.prepare(`
      UPDATE media_purge_jobs
      SET status = ?, last_error_code = ?, lease_token = NULL,
          lease_until = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id = ? AND lease_token = ? AND status = 'claimed'
    `).bind(status, code, job.id, token),
    env.DB.prepare(`
      INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
      VALUES (?, ?, ?, 'media_asset', ?, ?)
    `).bind(
      crypto.randomUUID(), actorId, action, job.media_id,
      JSON.stringify({ productId: job.product_id, jobId: job.id, errorCode: code })
    )
  ]);
}

export async function onRequestPost({ request, env }) {
  let admin;
  try { admin = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();
  if (!env?.DB) return json({ error: "Base de données indisponible." }, 503);
  const bucket = getMediaBucket(env);
  if (!bucket) return json({ error: "Stockage privé indisponible." }, 503);

  const parsed = await readBoundedJson(request, 2048, { allowEmpty:true, emptyValue:{} });
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Objet JSON requis." }, 400);
  }
  const limit = body.limit === undefined ? 5 : Number(body.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_BATCH) {
    return json({ error: "Limite de traitement invalide (1–10)." }, 400);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const leaseUntil = new Date(now.getTime() + LEASE_MS).toISOString();
  let candidates;
  try {
    const result = await env.DB.prepare(`
      SELECT id, media_id, product_id, object_key, attempts
      FROM media_purge_jobs
      WHERE status IN ('pending','retry','claimed')
        AND (lease_until IS NULL OR julianday(lease_until) <= julianday(?))
      ORDER BY created_at ASC
      LIMIT ?
    `).bind(nowIso, limit).all();
    candidates = result.results || [];
  } catch {
    return json({ error: "File de purge indisponible; aucun objet supprimé." }, 503);
  }

  const summary = { examined: candidates.length, deleted: 0, held: 0, retry: 0, skipped: 0 };
  for (const candidate of candidates) {
    const leaseToken = crypto.randomUUID();
    let claim;
    try {
      claim = await env.DB.prepare(`
        UPDATE media_purge_jobs
        SET status = 'claimed', lease_token = ?, lease_until = ?,
            attempts = attempts + 1, last_error_code = NULL,
            updated_at = ?
        WHERE id = ? AND status IN ('pending','retry','claimed')
          AND (lease_until IS NULL OR julianday(lease_until) <= julianday(?))
      `).bind(leaseToken, leaseUntil, nowIso, candidate.id, nowIso).run();
    } catch {
      summary.retry++;
      continue;
    }
    if (Number(claim?.meta?.changes || 0) !== 1) {
      summary.skipped++;
      continue;
    }

    let job;
    try {
      job = await env.DB.prepare(`
        SELECT id, media_id, product_id, object_key, attempts
        FROM media_purge_jobs
        WHERE id = ? AND lease_token = ? AND status = 'claimed'
        LIMIT 1
      `).bind(candidate.id, leaseToken).first();
    } catch {
      summary.retry++;
      continue;
    }
    if (!job || !UUID.test(job.product_id || "") || !UUID.test(job.media_id || "")) {
      try { await markJob(env, job || candidate, leaseToken, "orphan_review", "invalid_private_reference", admin.id); } catch { /* lease expiry allows manual reconciliation */ }
      summary.held++;
      continue;
    }

    let eligibility;
    try {
      eligibility = await env.DB.prepare(`
        SELECT m.id, m.mime_type
        FROM media_assets m
        JOIN products p ON p.id = m.product_id
        WHERE m.id = ? AND m.product_id = ?
          AND m.private_object_key = ?
          AND m.review_status = 'rejected'
          AND m.purged_at IS NULL
          AND p.status = 'rejected'
          AND NOT EXISTS (
            SELECT 1 FROM purchases x
            WHERE x.product_id = m.product_id AND x.status = 'paid'
          )
        LIMIT 1
      `).bind(job.media_id, job.product_id, job.object_key).first();
    } catch {
      try { await markJob(env, job, leaseToken, "retry", "eligibility_check_failed", admin.id); } catch { /* lease expiry allows retry */ }
      summary.retry++;
      continue;
    }
    if (!eligibility || !validObjectKey(job.object_key, job.product_id, job.media_id, eligibility.mime_type)) {
      try { await markJob(env, job, leaseToken, "orphan_review", eligibility ? "private_reference_mismatch" : "media_no_longer_eligible", admin.id); } catch { /* lease expiry allows manual review */ }
      summary.held++;
      continue;
    }

    try {
      await bucket.delete(job.object_key);
    } catch {
      try { await markJob(env, job, leaseToken, "retry", "private_object_delete_failed", admin.id); } catch { /* lease expiry allows retry */ }
      summary.retry++;
      continue;
    }

    const completedAt = new Date().toISOString();
    try {
      const writes = await env.DB.batch([
        env.DB.prepare(`
          UPDATE media_assets
          SET purged_at = ?
          WHERE id = ? AND product_id = ? AND review_status = 'rejected'
            AND purged_at IS NULL
            AND EXISTS (
              SELECT 1 FROM products p
              WHERE p.id = media_assets.product_id AND p.status = 'rejected'
            )
            AND NOT EXISTS (
              SELECT 1 FROM purchases x
              WHERE x.product_id = media_assets.product_id AND x.status = 'paid'
            )
            AND EXISTS (
              SELECT 1 FROM media_purge_jobs j
              WHERE j.id = ? AND j.lease_token = ? AND j.status = 'claimed'
            )
        `).bind(completedAt, job.media_id, job.product_id, job.id, leaseToken),
        env.DB.prepare(`
          UPDATE media_purge_jobs
          SET status = 'deleted', completed_at = ?, updated_at = ?,
              lease_token = NULL, lease_until = NULL, last_error_code = NULL
          WHERE id = ? AND lease_token = ? AND status = 'claimed'
            AND EXISTS (SELECT 1 FROM media_assets WHERE id = ? AND purged_at = ?)
        `).bind(completedAt, completedAt, job.id, leaseToken, job.media_id, completedAt),
        env.DB.prepare(`
          INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
          SELECT ?, ?, 'rejected_media_object_purged', 'media_asset', ?, ?
          WHERE EXISTS (SELECT 1 FROM media_purge_jobs WHERE id = ? AND status = 'deleted')
        `).bind(
          crypto.randomUUID(), admin.id, job.media_id,
          JSON.stringify({ productId: job.product_id, jobId: job.id }),
          job.id
        )
      ]);
      if (Number(writes?.[0]?.meta?.changes || 0) === 1 &&
          Number(writes?.[1]?.meta?.changes || 0) === 1 &&
          Number(writes?.[2]?.meta?.changes || 0) === 1) {
        summary.deleted++;
      } else {
        summary.retry++;
      }
    } catch {
      // The B2 DELETE is idempotent; an expired lease can safely retry the D1 finalization.
      summary.retry++;
    }
  }

  return json({ ok: true, ...summary });
}
