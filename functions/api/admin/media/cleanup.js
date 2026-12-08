import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../_shared/rbac.js";
import { getMediaBucket } from "../../../_shared/b2-storage.js";
import { readBoundedJson } from "../../../_shared/http.js";

const MAX_BATCH = 20;
const DEFAULT_INACTIVITY_HOURS = 24;
const MAX_INACTIVITY_HOURS = 720;
const LEASE_MS = 5 * 60 * 1000;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXTENSION_BY_MIME = Object.freeze({ "application/pdf": "pdf", "video/mp4": "mp4", "video/webm": "webm" });

function validObjectKey(value, productId, mediaId, mimeType) {
  const extension = EXTENSION_BY_MIME[mimeType];
  return Boolean(extension && UUID.test(productId || "") && UUID.test(mediaId || "") &&
    value === `products/${productId}/${mediaId}.${extension}`);
}
async function removeClaimedUpload(env, actorId, action, upload, leaseToken) {
  const results = await env.DB.batch([
    env.DB.prepare(`
      DELETE FROM media_multipart_uploads
      WHERE id = ? AND cleanup_lease_token = ? AND cleanup_state = 'claimed'
    `).bind(upload.id, leaseToken),
    env.DB.prepare(`
      INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
      VALUES (?, ?, ?, 'media_multipart_upload', ?, ?)
    `).bind(
      crypto.randomUUID(), actorId, action, upload.media_id,
      JSON.stringify({ productId: upload.product_id, cleanupAttempt: Number(upload.cleanup_attempts || 0) })
    )
  ]);
  return Number(results?.[0]?.meta?.changes || 0) === 1;
}

async function markOrphanReview(env, actorId, upload, leaseToken, errorCode, action) {
  const results = await env.DB.batch([
    env.DB.prepare(`
      UPDATE media_multipart_uploads
      SET cleanup_state = 'orphan_review', cleanup_lease_token = NULL,
          cleanup_lease_until = NULL, cleanup_last_error = ?
      WHERE id = ? AND cleanup_lease_token = ? AND cleanup_state = 'claimed'
    `).bind(errorCode, upload.id, leaseToken),
    env.DB.prepare(`
      INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
      VALUES (?, ?, ?, 'media_multipart_upload', ?, ?)
    `).bind(
      crypto.randomUUID(), actorId, action, upload.media_id,
      JSON.stringify({ productId: upload.product_id, cleanupAttempt: Number(upload.cleanup_attempts || 0), errorCode })
    )
  ]);
  return Number(results?.[0]?.meta?.changes || 0) === 1;
}

export async function onRequestPost({ request, env }) {
  let admin;
  try {
    admin = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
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

  const limit = body.limit === undefined ? 10 : Number(body.limit);
  const inactivityHours = body.inactivityHours === undefined
    ? DEFAULT_INACTIVITY_HOURS
    : Number(body.inactivityHours);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_BATCH ||
      !Number.isInteger(inactivityHours) || inactivityHours < 1 || inactivityHours > MAX_INACTIVITY_HOURS) {
    return json({ error: "Paramètres de nettoyage invalides." }, 400);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const cutoff = new Date(now.getTime() - inactivityHours * 60 * 60 * 1000).toISOString();
  const leaseUntil = new Date(now.getTime() + LEASE_MS).toISOString();
  let candidates;
  try {
    const result = await env.DB.prepare(`
      SELECT id, product_id, media_id, object_key, upload_id, mime_type, cleanup_attempts
      FROM media_multipart_uploads
      WHERE status = 'uploading'
        AND cleanup_state IN ('active','retry','claimed')
        AND julianday(last_activity_at) <= julianday(?)
        AND (cleanup_lease_until IS NULL OR julianday(cleanup_lease_until) <= julianday(?))
        AND (completion_state != 'claimed' OR completion_lease_until IS NULL
             OR julianday(completion_lease_until) <= julianday(?))
      ORDER BY last_activity_at ASC
      LIMIT ?
    `).bind(cutoff, nowIso, nowIso, limit).all();
    candidates = result.results || [];
  } catch {
    return json({ error: "Schéma ou file de nettoyage indisponible; aucune suppression effectuée." }, 503);
  }

  const summary = { examined: candidates.length, removed: 0, retainedReferenced: 0, orphanReview: 0, retry: 0, skipped: 0 };
  for (const candidate of candidates) {
    const leaseToken = crypto.randomUUID();
    let claim;
    try {
      claim = await env.DB.prepare(`
        UPDATE media_multipart_uploads
        SET cleanup_state = 'claimed',
            cleanup_lease_token = ?,
            cleanup_lease_until = ?,
            cleanup_attempts = cleanup_attempts + 1,
            cleanup_last_error = NULL
        WHERE id = ?
          AND status = 'uploading'
          AND cleanup_state IN ('active','retry','claimed')
          AND julianday(last_activity_at) <= julianday(?)
          AND (cleanup_lease_until IS NULL OR julianday(cleanup_lease_until) <= julianday(?))
          AND (completion_state != 'claimed' OR completion_lease_until IS NULL
               OR julianday(completion_lease_until) <= julianday(?))
      `).bind(leaseToken, leaseUntil, candidate.id, cutoff, nowIso, nowIso).run();
    } catch {
      summary.retry++;
      continue;
    }
    if (Number(claim?.meta?.changes || 0) !== 1) {
      summary.skipped++;
      continue;
    }

    let claimed;
    try {
      claimed = await env.DB.prepare(`
        SELECT id, product_id, media_id, object_key, upload_id, mime_type, cleanup_attempts
        FROM media_multipart_uploads
        WHERE id = ? AND cleanup_lease_token = ? AND cleanup_state = 'claimed'
        LIMIT 1
      `).bind(candidate.id, leaseToken).first();
    } catch {
      summary.retry++;
      continue;
    }
    if (!claimed || !validObjectKey(claimed.object_key, claimed.product_id, claimed.media_id, claimed.mime_type) ||
        typeof claimed.upload_id !== "string" || !claimed.upload_id) {
      try {
        await env.DB.prepare(`
          UPDATE media_multipart_uploads
          SET cleanup_state = 'orphan_review', cleanup_lease_token = NULL,
              cleanup_lease_until = NULL, cleanup_last_error = 'invalid_private_reference'
          WHERE id = ? AND cleanup_lease_token = ?
        `).bind(candidate.id, leaseToken).run();
      } catch { /* Preserve the claimed row for manual reconciliation. */ }
      summary.orphanReview++;
      continue;
    }

    try {
      await bucket.resumeMultipartUpload(claimed.object_key, claimed.upload_id).abort();
      const object = await bucket.get(claimed.object_key);
      const referenced = await env.DB.prepare(`
        SELECT id FROM media_assets WHERE private_object_key = ? LIMIT 1
      `).bind(claimed.object_key).first();
      if (referenced && object) {
        const removed = await removeClaimedUpload(env, admin.id, "seller_media_multipart_reconciled_referenced", claimed, leaseToken);
        if (removed) summary.retainedReferenced++;
        else summary.skipped++;
      } else if (referenced && !object) {
        const marked = await markOrphanReview(env, admin.id, claimed, leaseToken, "referenced_object_missing", "seller_media_multipart_orphan_review");
        if (marked) summary.orphanReview++;
        else summary.skipped++;
      } else if (object) {
        const marked = await markOrphanReview(env, admin.id, claimed, leaseToken, "completed_object_unreferenced", "seller_media_multipart_orphan_review");
        if (marked) summary.orphanReview++;
        else summary.skipped++;
      } else {
        const removed = await removeClaimedUpload(env, admin.id, "seller_media_multipart_cleaned", claimed, leaseToken);
        if (removed) summary.removed++;
        else summary.skipped++;
      }
    } catch {
      try {
        await env.DB.prepare(`
          UPDATE media_multipart_uploads
          SET cleanup_state = 'retry', cleanup_lease_token = NULL,
              cleanup_lease_until = NULL, cleanup_last_error = 'storage_reconciliation_failed'
          WHERE id = ? AND cleanup_lease_token = ? AND cleanup_state = 'claimed'
        `).bind(claimed.id, leaseToken).run();
      } catch { /* Lease expiry allows a later bounded retry. */ }
      summary.retry++;
    }
  }

  return json({ ok: true, inactivityHours, ...summary });
}
