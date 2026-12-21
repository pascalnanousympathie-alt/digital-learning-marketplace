import { approvedPolicy } from "../../_shared/media-scan-policy.js";
import {
  constantTimeEqualText,
  deriveMediaScanToken,
  isValidMediaScanRunnerSecret,
  sha256Hex
} from "../../_shared/media-scan-auth.js";
import { MAX_SCANNABLE_MEDIA_BYTES } from "../../_shared/media-limits.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../../../config/private-media-scan-policy.js";
import { isSafeMediaObjectKey, isStoredMediaMimeType } from "../../_shared/media-types.js";

const MAX_REQUEST_BYTES = 1024;
const PREVIEW_ORIGIN = "https://scan-mainline-preview.academie-numerique-preview.pages.dev";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

async function readBoundedJson(request) {
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_REQUEST_BYTES)) {
    try { await request.body?.cancel(); } catch { /* Reject malformed or oversized input. */ }
    throw new Error("invalid_request_size");
  }
  if (!request.body) throw new Error("empty_request");
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
        try { await reader.cancel(); } catch { /* Reject oversized input. */ }
        throw new Error("request_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

function hasRunnerAuthorization(request, secret) {
  const header = request.headers.get("authorization") || "";
  return constantTimeEqualText(header, `Bearer ${secret}`);
}

/**
 * GitHub-hosted runner only: returns one pending job's short-lived scan data.
 * The runner credential and job-specific nonce/lease never enter workflow inputs.
 */
export async function onRequestPost({ request, env, policy = PRIVATE_MEDIA_SCAN_POLICY }) {
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    return json({ error: "Base de données indisponible." }, 503);
  }
  const runnerSecret = env.MEDIA_SCAN_RUNNER_SECRET;
  if (!isValidMediaScanRunnerSecret(runnerSecret)) {
    return json({ error: "Authentification du runner non configurée." }, 503);
  }
  if (!hasRunnerAuthorization(request, runnerSecret)) {
    return json({ error: "Authentification du runner invalide." }, 401);
  }
  if (!approvedPolicy(policy, env)) {
    return json({ error: "La politique de confidentialité, le consentement, le sous-traitant, le scope B2 ou l'approbation propriétaire ne sont pas tous validés." }, 503);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "Type de contenu invalide." }, 415);
  }

  let payload;
  try {
    payload = await readBoundedJson(request);
  } catch {
    return json({ error: "Requête de réservation invalide." }, 400);
  }
  const checking = payload && Object.hasOwn(payload, "checkLease");
  if (checking && (typeof payload.jobId !== "string" || !UUID.test(payload.jobId) ||
      typeof payload.checkLease !== "string" || !/^[a-f0-9]{64}$/.test(payload.checkLease))) {
    return json({ error: "Réservation invalide." }, 400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      Object.keys(payload).some(key => key !== "jobId" && key !== "checkLease") ||
      (Object.keys(payload).length === 1 &&
        (typeof payload.jobId !== "string" || !UUID.test(payload.jobId)))) {
    return json({ error: "Identifiant de tâche invalide." }, 400);
  }

  const requestedJobId = payload.jobId || null;
  const notice = policy.records.privacyNotice;
  const consent = policy.records.sellerConsent;
  let consentEvidence;
  try {
    consentEvidence = [notice.version, consent.version,
      ...await Promise.all([sha256Hex(notice.draftFr), sha256Hex(consent.draftFr)])];
  } catch {
    return json({ error: "Preuve de consentement de référence indisponible." }, 503);
  }
  // A probe can neither take nor extend a lease. Re-evaluate the original consent.
  if (checking) {
    try {
      const expected = await deriveMediaScanToken(runnerSecret, "lease", requestedJobId);
      if (!constantTimeEqualText(expected, payload.checkLease)) return json({ active: false }, 409);
      const db = env.DB.withSession?.("first-primary") ?? env.DB;
      const row = await db.prepare(`
        SELECT 1 AS active FROM media_scan_jobs j
        JOIN media_inspections i ON i.id = j.inspection_id AND i.media_id = j.media_id
        JOIN media_assets m ON m.id = j.media_id
        JOIN products p ON p.id = m.product_id
        JOIN media_scan_consents c ON c.media_id = m.id AND c.seller_user_id = p.owner_user_id
        WHERE j.id = ? AND j.status = 'running' AND j.callback_received_at IS NULL
          AND j.lease_token_sha256 = ? AND i.lease_token = ? AND i.lease_until = j.expires_at
          AND julianday(j.expires_at) > julianday('now') AND i.status IN ('pending','error')
          AND m.review_status = 'pending' AND m.private_object_key = j.object_key
          AND m.byte_size = j.object_size AND c.revoked_at IS NULL
          AND c.notice_version = ? AND c.consent_version = ?
          AND c.notice_text_sha256 = ? AND c.consent_text_sha256 = ?
      `).bind(requestedJobId, await sha256Hex(expected), expected, ...consentEvidence).first();
      return row?.active === 1
        ? new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } })
        : json({ active: false }, 409);
    } catch {
      return json({ active: false }, 503);
    }
  }
  let job;
  try {
    const baseQuery = `
      SELECT
        j.id, j.inspection_id, j.media_id, j.object_key, j.object_size,
        j.nonce_sha256, j.lease_token_sha256, j.expires_at, j.status,
        j.callback_received_at,
        m.product_id, m.private_object_key, m.mime_type, m.byte_size,
        m.review_status,
        i.status AS inspection_status,
        i.lease_token AS inspection_lease_token,
        i.lease_until AS inspection_lease_until
      FROM media_scan_jobs j
      JOIN media_assets m ON m.id = j.media_id
      JOIN media_inspections i ON i.id = j.inspection_id AND i.media_id = m.id
      JOIN media_scan_consents c ON c.media_id = m.id AND c.revoked_at IS NULL
      JOIN products p ON p.id = m.product_id AND p.owner_user_id = c.seller_user_id
      WHERE j.status = 'pending' AND j.callback_received_at IS NULL
        AND c.notice_version = ? AND c.consent_version = ?
        AND c.notice_text_sha256 = ? AND c.consent_text_sha256 = ?
        AND julianday(j.expires_at) > julianday(?)
        AND m.review_status = 'pending'
        AND i.status IN ('pending', 'error')
        ${requestedJobId ? "AND j.id = ?" : ""}
      ORDER BY j.created_at ASC
      LIMIT 1
    `;
    const statement = env.DB.prepare(baseQuery);
    job = await (requestedJobId
      ? statement.bind(...consentEvidence, new Date().toISOString(), requestedJobId)
      : statement.bind(...consentEvidence, new Date().toISOString())).first();
  } catch {
    return json({ error: "Tâche de scan indisponible." }, 503);
  }

  if (!job) {
    return requestedJobId
      ? json({ error: "Tâche déjà réservée, expirée ou introuvable." }, 409)
      : json({ error: "Aucune tâche de scan en attente." }, 404);
  }

  const expiryMs = Date.parse(job.expires_at);
  if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
    return json({ error: "Tâche expirée." }, 409);
  }

  const objectSize = Number(job.object_size);
  if (!Number.isSafeInteger(objectSize) || objectSize <= 0 ||
      objectSize > MAX_SCANNABLE_MEDIA_BYTES ||
      Number(job.byte_size) !== objectSize ||
      job.object_key !== job.private_object_key ||
      !isStoredMediaMimeType(job.mime_type) ||
      !isSafeMediaObjectKey(job.product_id, job.media_id, job.object_key, job.mime_type)) {
    return json({ error: "Objet privé hors du contrat de scan." }, 422);
  }

  let nonce;
  let leaseToken;
  let nonceDigest;
  let leaseDigest;
  try {
    nonce = await deriveMediaScanToken(runnerSecret, "nonce", job.id);
    leaseToken = await deriveMediaScanToken(runnerSecret, "lease", job.id);
    [nonceDigest, leaseDigest] = await Promise.all([
      sha256Hex(nonce),
      sha256Hex(leaseToken)
    ]);
  } catch {
    return json({ error: "Autorisation de scan indisponible." }, 503);
  }

  if (!constantTimeEqualText(nonceDigest, job.nonce_sha256) ||
      !constantTimeEqualText(leaseDigest, job.lease_token_sha256) ||
      !constantTimeEqualText(leaseToken, job.inspection_lease_token) ||
      job.inspection_lease_until !== job.expires_at) {
    return json({ error: "Contrat de réservation invalide." }, 409);
  }

  const nowIso = new Date().toISOString();
  let claimed;
  try {
    claimed = await env.DB.prepare(`
      UPDATE media_scan_jobs
      SET status = 'running', updated_at = ?
      WHERE id = ? AND status = 'pending' AND callback_received_at IS NULL
        AND expires_at = ? AND julianday(expires_at) > julianday(?)
        AND nonce_sha256 = ? AND lease_token_sha256 = ?
        AND EXISTS (
          SELECT 1 FROM media_inspections
          WHERE id = ? AND media_id = ?
            AND status IN ('pending', 'error')
            AND lease_token = ? AND lease_until = ?
        )
        AND EXISTS (
          SELECT 1 FROM media_assets
          WHERE id = ? AND review_status = 'pending'
            AND private_object_key = ? AND byte_size = ?
        )
        AND EXISTS (
          SELECT 1 FROM media_scan_consents c
          JOIN media_assets m ON m.id = c.media_id
          JOIN products p ON p.id = m.product_id AND p.owner_user_id = c.seller_user_id
          WHERE c.media_id = ? AND c.revoked_at IS NULL
            AND c.notice_version = ? AND c.consent_version = ?
            AND c.notice_text_sha256 = ? AND c.consent_text_sha256 = ?
        )
    `).bind(
      nowIso, job.id, job.expires_at, nowIso, nonceDigest, leaseDigest,
      job.inspection_id, job.media_id, leaseToken, job.expires_at,
      job.media_id, job.object_key, objectSize, job.media_id, ...consentEvidence
    ).run();
  } catch {
    return json({ error: "Réservation du scan impossible." }, 503);
  }
  if (Number(claimed?.meta?.changes || 0) !== 1) {
    return json({ error: "Tâche déjà réservée ou expirée." }, 409);
  }

  return json({
    jobId: job.id,
    nonce,
    leaseToken,
    mediaId: job.media_id,
    productId: job.product_id,
    objectKey: job.object_key,
    objectSize,
    mimeType: job.mime_type,
    expiresAt: job.expires_at,
    callbackUrl: `${PREVIEW_ORIGIN}/api/internal/media-scan-callback`
  });
}
