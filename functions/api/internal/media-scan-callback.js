import { PRIVATE_MEDIA_SCAN_POLICY } from "../../../config/private-media-scan-policy.js";

// Recheck both writes inside the D1 batch. Consent may change after the
// initial lookup, even for an authentic, unexpired scanner response.
const activeConsent = `EXISTS (
  SELECT 1 FROM media_scan_consents c
  JOIN media_assets a ON a.id = c.media_id
  JOIN products p ON p.id = a.product_id AND p.owner_user_id = c.seller_user_id
  WHERE c.media_id = ? AND c.revoked_at IS NULL
    AND c.notice_version = ? AND c.consent_version = ?
    AND c.notice_text_sha256 = ? AND c.consent_text_sha256 = ?
)`;

const MAX_CALLBACK_BYTES = 8192;
const MAX_MEDIA_DURATION_SECONDS = 31_536_000;
const MEDIA_TYPES = new Set(["video", "pdf", "document", "ebook"]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function validText(value, max = 160) {
  return typeof value === "string" && value.length > 0 && value.length <= max &&
    value.trim() === value && !Array.from(value).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127);
}

function validSha256(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
}

function fromHex(value) {
  if (!/^[a-f0-9]{64}$/i.test(value)) return null;
  const bytes = new Uint8Array(32);
  for (let index = 0; index < bytes.length; index++) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(left, right) {
  if (!(left instanceof Uint8Array) || !(right instanceof Uint8Array) || left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) mismatch |= left[index] ^ right[index];
  return mismatch === 0;
}

async function readBoundedBody(request) {
  const declared = request.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > MAX_CALLBACK_BYTES) {
    try { await request.body?.cancel(); } catch { /* Reject oversized input. */ }
    throw new Error("callback_too_large");
  }
  if (!request.body) throw new Error("callback_empty");
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_CALLBACK_BYTES) {
        try { await reader.cancel(); } catch { /* Reject oversized input. */ }
        throw new Error("callback_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function sha256Hex(value) {
  return hex(await crypto.subtle.digest("SHA-256", value));
}

async function verifySignature(body, signatureHeader, secret) {
  if (typeof signatureHeader !== "string" || !/^sha256=[a-f0-9]{64}$/i.test(signatureHeader)) return false;
  const supplied = fromHex(signatureHeader.slice(7));
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, body));
  return constantTimeEqual(expected, supplied);
}

async function handleFailureCallback(payload, env) {
  const {
    jobId, nonce, leaseToken, mediaId, objectKey, expiresAt, errorCode
  } = payload;
  if (!validText(jobId, 80) || !validText(nonce, 256) ||
      !validText(leaseToken, 256) || !validText(mediaId, 80) ||
      !validText(objectKey, 1024) || !validText(expiresAt, 40) ||
      errorCode !== "runner_failed") {
    return json({ error: "Échec du scan invalide." }, 422);
  }

  const expiryMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
    return json({ error: "Callback expiré." }, 409);
  }

  let job;
  try {
    job = await env.DB.prepare(`
      SELECT j.id, j.inspection_id, j.media_id, j.object_key,
             j.nonce_sha256, j.lease_token_sha256, j.expires_at,
             j.status, j.callback_received_at, j.object_size,
             m.review_status, m.private_object_key, m.byte_size,
             i.status AS inspection_status,
             i.lease_token AS inspection_lease_token,
             i.lease_until AS inspection_lease_until
      FROM media_scan_jobs j
      JOIN media_assets m ON m.id = j.media_id
      JOIN media_inspections i ON i.id = j.inspection_id AND i.media_id = m.id
      WHERE j.id = ?
      LIMIT 1
    `).bind(jobId).first();
  } catch {
    return json({ error: "État du job de scan indisponible." }, 503);
  }

  if (!job || job.status !== "running" || job.callback_received_at ||
      job.expires_at !== expiresAt || job.media_id !== mediaId ||
      job.object_key !== objectKey || job.private_object_key !== objectKey ||
      Number(job.object_size) !== Number(job.byte_size) ||
      job.review_status !== "pending" ||
      !["pending", "error"].includes(job.inspection_status) ||
      job.inspection_lease_until !== expiresAt) {
    return json({ error: "Job non éligible, déjà consommé ou lease invalide." }, 409);
  }

  let nonceDigest, leaseDigest;
  try {
    nonceDigest = await sha256Hex(new TextEncoder().encode(nonce));
    leaseDigest = await sha256Hex(new TextEncoder().encode(leaseToken));
  } catch {
    return json({ error: "Vérification du job impossible." }, 503);
  }
  if (!constantTimeEqual(new TextEncoder().encode(nonceDigest), new TextEncoder().encode(job.nonce_sha256)) ||
      !constantTimeEqual(new TextEncoder().encode(leaseDigest), new TextEncoder().encode(job.lease_token_sha256)) ||
      !constantTimeEqual(new TextEncoder().encode(leaseToken), new TextEncoder().encode(job.inspection_lease_token))) {
    return json({ error: "Nonce ou lease invalide." }, 409);
  }

  const failedAt = new Date().toISOString();
  try {
    const results = await env.DB.batch([
      env.DB.prepare(`
        UPDATE media_scan_jobs
        SET status = 'failed', error_code = ?, callback_received_at = ?, updated_at = ?
        WHERE id = ? AND status = 'running' AND callback_received_at IS NULL
          AND nonce_sha256 = ? AND lease_token_sha256 = ? AND expires_at = ?
          AND julianday(expires_at) > julianday(?)
          AND EXISTS (
            SELECT 1 FROM media_assets
            WHERE id = ? AND review_status = 'pending'
              AND private_object_key = ?
          )
      `).bind(
        errorCode, failedAt, failedAt, jobId, nonceDigest, leaseDigest,
        expiresAt, failedAt, mediaId, objectKey
      ),
      env.DB.prepare(`
        UPDATE media_inspections
        SET status = 'error', lease_token = NULL, lease_until = NULL,
            last_error_code = ?, updated_at = ?
        WHERE id = ? AND media_id = ?
          AND status IN ('pending', 'error')
          AND lease_token = ? AND lease_until = ?
          AND EXISTS (
            SELECT 1 FROM media_scan_jobs
            WHERE id = ? AND status = 'failed'
              AND callback_received_at = ? AND error_code = ?
          )
      `).bind(
        errorCode, failedAt, job.inspection_id, mediaId,
        leaseToken, expiresAt, jobId, failedAt, errorCode
      ),
      env.DB.prepare(`
        INSERT INTO audit_log (
          id, actor_user_id, action, resource_type, resource_id, metadata_json
        )
        SELECT lower(hex(randomblob(16))), NULL, 'media_scan_job_failed',
               'media_asset', ?, json_object('scanJobId', ?, 'errorCode', ?)
        WHERE EXISTS (
          SELECT 1 FROM media_scan_jobs
          WHERE id = ? AND status = 'failed'
            AND callback_received_at = ? AND error_code = ?
        )
      `).bind(mediaId, jobId, errorCode, jobId, failedAt, errorCode)
    ]);
    if (results.some(result => Number(result?.meta?.changes || 0) !== 1)) {
      return json({ error: "Le job n'a pas pu être libéré; le média reste privé." }, 503);
    }
  } catch {
    return json({ error: "Échec du scan non enregistré; le média reste privé." }, 503);
  }

  return json({ ok: true, mediaId, status: "failed", errorCode, failedAt });
}

export async function onRequestPost({ request, env, policy = PRIVATE_MEDIA_SCAN_POLICY }) {
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    return json({ error: "Base de données indisponible." }, 503);
  }
  const secret = env.MEDIA_SCAN_CALLBACK_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return json({ error: "Authentification du scanner non configurée." }, 503);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "Type de contenu invalide." }, 415);
  }

  let rawBody;
  try {
    rawBody = await readBoundedBody(request);
  } catch {
    return json({ error: "Corps du callback invalide ou trop volumineux." }, 413);
  }

  let authenticated;
  try {
    authenticated = await verifySignature(
      rawBody, request.headers.get("x-media-scan-signature"), secret
    );
  } catch {
    return json({ error: "Signature du scanner invalide." }, 401);
  }
  if (!authenticated) return json({ error: "Signature du scanner invalide." }, 401);

  let payload;
  try {
    payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBody));
  } catch {
    return json({ error: "JSON du callback invalide." }, 400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return json({ error: "Structure du callback invalide." }, 400);
  }
  if (payload.status === "failed") {
    return handleFailureCallback(payload, env);
  }

  const {
    jobId, nonce, leaseToken, mediaId, objectKey, expiresAt, status,
    scannerName, scannerVersion, signatureDatabaseVersion, sha256,
    bytesScanned, scanComplete, limitsExceeded, detectedMediaType, durationSeconds
  } = payload;
  if (!validText(jobId, 80) || !validText(nonce, 256) || !validText(leaseToken, 256) ||
      !validText(mediaId, 80) || !validText(objectKey, 1024) ||
      !validText(expiresAt, 40) || !["clean", "infected"].includes(status) ||
      !validText(scannerName, 80) || !validText(scannerVersion, 80) ||
      !validText(signatureDatabaseVersion, 120) || !validSha256(sha256) ||
      !Number.isSafeInteger(bytesScanned) || bytesScanned <= 0 ||
      !MEDIA_TYPES.has(detectedMediaType) || !Number.isSafeInteger(durationSeconds) ||
      durationSeconds < 0 || durationSeconds > MAX_MEDIA_DURATION_SECONDS ||
      (status === "clean" && detectedMediaType === "video" ? durationSeconds <= 0 : detectedMediaType !== "video" && durationSeconds !== 0) ||
      scanComplete !== true || limitsExceeded !== false) {
    return json({ error: "Attestation antivirus incomplète." }, 422);
  }

  const expiryMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
    return json({ error: "Callback expiré." }, 409);
  }

  let job, evidence;
  try {
    const { privacyNotice, sellerConsent } = policy.records;
    const encoder = new TextEncoder();
    evidence = [mediaId, privacyNotice.version, sellerConsent.version,
      await sha256Hex(encoder.encode(privacyNotice.draftFr)),
      await sha256Hex(encoder.encode(sellerConsent.draftFr))];
    job = await env.DB.prepare(`
      SELECT j.id, j.inspection_id, j.media_id, j.object_key, j.object_size,
             j.nonce_sha256, j.lease_token_sha256, j.expires_at, j.status,
             j.callback_received_at, m.review_status, m.private_object_key,
             m.byte_size, m.mime_type, m.media_type, m.duration_seconds, i.status AS inspection_status
      FROM media_scan_jobs j
      JOIN media_assets m ON m.id = j.media_id
      JOIN media_inspections i ON i.id = j.inspection_id AND i.media_id = m.id
      WHERE j.id = ? AND ${activeConsent}
      LIMIT 1
    `).bind(jobId, ...evidence).first();
  } catch {
    return json({ error: "État du scan indisponible." }, 503);
  }
  if (!job || (job.status !== "pending" && job.status !== "running") ||
      job.callback_received_at || job.expires_at !== expiresAt ||
      job.media_id !== mediaId || job.object_key !== objectKey ||
      job.private_object_key !== objectKey || Number(job.object_size) !== Number(job.byte_size) ||
      job.review_status !== "pending" ||
      !["pending", "error"].includes(job.inspection_status)) {
    return json({ error: "Job inconnu, expiré, déjà consommé ou média non éligible." }, 409);
  }
  if (status === "clean" && job.mime_type === "application/pdf" && detectedMediaType !== "pdf") {
    return json({ error: "Type PDF non confirmé par le scanner." }, 422);
  }
  if (status === "clean" && typeof job.mime_type === "string" && job.mime_type.startsWith("video/") && detectedMediaType !== "video") {
    return json({ error: "Type vidéo non confirmé par le scanner." }, 422);
  }
  if (Number(job.object_size) !== bytesScanned) {
    return json({ error: "Le nombre d'octets scannés ne correspond pas à l'objet privé." }, 422);
  }

  let nonceDigest, leaseDigest;
  try {
    nonceDigest = await sha256Hex(new TextEncoder().encode(nonce));
    leaseDigest = await sha256Hex(new TextEncoder().encode(leaseToken));
  } catch {
    return json({ error: "Vérification du job impossible." }, 503);
  }
  if (!constantTimeEqual(new TextEncoder().encode(nonceDigest), new TextEncoder().encode(job.nonce_sha256)) ||
      !constantTimeEqual(new TextEncoder().encode(leaseDigest), new TextEncoder().encode(job.lease_token_sha256))) {
    return json({ error: "Nonce ou lease invalide." }, 409);
  }

  const receivedAt = new Date().toISOString();
  const storedMediaType = status === "clean" ? detectedMediaType : job.media_type;
  const storedDuration = status === "clean" ? durationSeconds : Number(job.duration_seconds || 0);
  try {
    const mediaUpdate = env.DB.prepare(`
      UPDATE media_assets
      SET media_type = ?, duration_seconds = ?
      WHERE id = ? AND review_status = 'pending'
        AND ${activeConsent}
        AND EXISTS (
          SELECT 1 FROM media_scan_jobs
          WHERE id = ? AND media_id = ? AND status IN ('pending','running')
            AND callback_received_at IS NULL
            AND nonce_sha256 = ? AND lease_token_sha256 = ? AND expires_at = ?
        )
    `).bind(
      storedMediaType, storedDuration, mediaId, ...evidence, jobId, mediaId,
      nonceDigest, leaseDigest, expiresAt
    );
    const jobUpdate = env.DB.prepare(`
      UPDATE media_scan_jobs
      SET status = 'completed', result_status = ?, scanner_name = ?,
          scanner_version = ?, signature_database_version = ?, sha256 = ?,
          bytes_scanned = ?, scan_complete = 1, limits_exceeded = 0,
          callback_received_at = ?, updated_at = ?
      WHERE id = ? AND status IN ('pending','running')
        AND callback_received_at IS NULL
        AND nonce_sha256 = ? AND lease_token_sha256 = ?
        AND expires_at = ? AND julianday(expires_at) > julianday(?)
        AND ${activeConsent}
        AND EXISTS (
          SELECT 1 FROM media_assets
          WHERE id = ? AND review_status = 'pending'
            AND media_type = ? AND duration_seconds = ?
        )
    `).bind(
      status, scannerName, scannerVersion, signatureDatabaseVersion, sha256,
      bytesScanned, receivedAt, receivedAt, jobId, nonceDigest, leaseDigest,
      expiresAt, receivedAt, ...evidence, mediaId, storedMediaType, storedDuration
    );
    const results = await env.DB.batch([mediaUpdate, jobUpdate]);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
      return json({ error: "Métadonnées du média non enregistrées; le média reste privé." }, 503);
    }
    if (Number(results?.[1]?.meta?.changes || 0) !== 1) {
      return json({ error: "Callback déjà consommé ou lease expiré; le média reste privé." }, 409);
    }
  } catch {
    return json({ error: "Attestation non enregistrée; le média reste privé." }, 503);
  }

  return json({ ok: true, mediaId, status, bytesScanned, detectedMediaType, durationSeconds, scannedAt: receivedAt });
}
