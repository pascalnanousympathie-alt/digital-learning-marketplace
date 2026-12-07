import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";
import { getMediaBucket } from "../../../../_shared/b2-storage.js";

const SCAN_LEASE_MS = 30 * 60 * 1000;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function validScannerText(value, max = 120) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max &&
    !/[\x00-\x1f\x7f]/.test(value);
}

function validSha256(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
}

async function readBoundedText(response, maxBytes) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxBytes) {
    try { await response.body?.cancel(); } catch { /* The size check already failed closed. */ }
    throw new Error("scanner_response_too_large");
  }
  if (!response.body) throw new Error("scanner_response_empty");

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try { await reader.cancel(); } catch { /* The size check already failed closed. */ }
        throw new Error("scanner_response_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function markInspectionError(env, inspectionId, leaseToken, code) {
  await env.DB.prepare(`
    UPDATE media_inspections
    SET status = 'error', last_error_code = ?, lease_token = NULL,
        lease_until = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id = ? AND lease_token = ?
  `).bind(code, inspectionId, leaseToken).run();
}

export async function onRequestPost({ request, env, params }) {
  let admin;
  try {
    admin = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();
  if (!env?.DB) return json({ error: "Base de données indisponible." }, 503);
  if (!env.MEDIA_SCANNER || typeof env.MEDIA_SCANNER.fetch !== "function") {
    return json({ error: "Service antivirus non configuré; le média reste privé et non publiable." }, 503);
  }
  const bucket = getMediaBucket(env);
  if (!bucket) return json({ error: "Stockage privé indisponible." }, 503);

  const mediaId = params?.id || "";
  if (!/^[0-9a-f-]{36}$/i.test(mediaId)) return json({ error: "Identifiant média invalide." }, 400);

  let media;
  try {
    media = await env.DB.prepare(`
      SELECT m.id, m.product_id, m.private_object_key, m.mime_type, m.byte_size,
             m.review_status, i.id AS inspection_id, i.status AS inspection_status
      FROM media_assets m
      JOIN media_inspections i ON i.media_id = m.id
      WHERE m.id = ?
      LIMIT 1
    `).bind(mediaId).first();
  } catch {
    return json({ error: "État d'inspection indisponible; aucune approbation possible." }, 503);
  }
  if (!media || media.review_status !== "pending") return json({ error: "Média en attente introuvable." }, 404);

  const now = new Date();
  const nowIso = now.toISOString();
  const leaseToken = crypto.randomUUID();
  const leaseUntil = new Date(now.getTime() + SCAN_LEASE_MS).toISOString();
  let claim;
  try {
    claim = await env.DB.prepare(`
      UPDATE media_inspections
      SET lease_token = ?, lease_until = ?, attempts = attempts + 1,
          last_error_code = NULL, updated_at = ?
      WHERE id = ? AND status IN ('pending','error')
        AND (lease_until IS NULL OR julianday(lease_until) <= julianday(?))
    `).bind(leaseToken, leaseUntil, nowIso, media.inspection_id, nowIso).run();
  } catch {
    return json({ error: "Impossible de réserver l'inspection; le média reste privé." }, 503);
  }
  if (Number(claim?.meta?.changes || 0) !== 1) {
    return json({ error: "Inspection déjà en cours ou état non réessayable." }, 409);
  }

  let object;
  try {
    object = await bucket.get(media.private_object_key);
    if (!object?.body) throw new Error("private_object_missing");
  } catch {
    try { await markInspectionError(env, media.inspection_id, leaseToken, "private_object_unavailable"); } catch { /* lease expiry permits retry */ }
    return json({ error: "Fichier privé indisponible; inspection non validée." }, 503);
  }

  let scannerResponse;
  try {
    scannerResponse = await env.MEDIA_SCANNER.fetch(new Request("https://media-scanner.internal/scan", {
      method: "POST",
      headers: {
        "Content-Type": media.mime_type,
        "X-Media-Id": media.id,
        "X-Media-Size": String(media.byte_size),
        "X-Media-Product-Id": media.product_id
      },
      body: object.body,
      duplex: "half",
      signal: AbortSignal.timeout(120_000)
    }));
  } catch {
    try { await markInspectionError(env, media.inspection_id, leaseToken, "scanner_unavailable"); } catch { /* lease expiry permits retry */ }
    return json({ error: "Scanner antivirus indisponible; le média reste privé." }, 503);
  }

  let result;
  try {
    const raw = await readBoundedText(scannerResponse, 4096);
    if (!scannerResponse.ok) throw new Error("scanner_response_invalid");
    result = JSON.parse(raw);
  } catch {
    try { await markInspectionError(env, media.inspection_id, leaseToken, "scanner_invalid_response"); } catch { /* lease expiry permits retry */ }
    return json({ error: "Résultat antivirus invalide; le média reste privé." }, 503);
  }

  const status = result?.status;
  const expectedByteSize = Number(media.byte_size);
  if (!["clean", "infected"].includes(status) ||
      result?.scanComplete !== true || result?.limitsExceeded !== false ||
      !Number.isSafeInteger(expectedByteSize) || expectedByteSize <= 0 ||
      !Number.isSafeInteger(result?.bytesScanned) || result.bytesScanned !== expectedByteSize ||
      !validScannerText(result?.scannerName, 80) ||
      !validScannerText(result?.scannerVersion, 80) ||
      !validScannerText(result?.signatureDatabaseVersion, 120) ||
      !validSha256(result?.sha256)) {
    try { await markInspectionError(env, media.inspection_id, leaseToken, "scanner_invalid_result"); } catch { /* lease expiry permits retry */ }
    return json({ error: "Résultat antivirus incomplet; le média reste privé." }, 503);
  }

  const scannedAt = new Date().toISOString();
  const auditAction = status === "clean" ? "media_content_inspected_clean" : "media_content_inspected_infected";
  try {
    const writes = await env.DB.batch([
      env.DB.prepare(`
        UPDATE media_inspections
        SET status = ?, scanner_name = ?, scanner_version = ?,
            signature_database_version = ?, sha256 = ?, scanned_at = ?,
            bytes_scanned = ?, scan_complete = ?, limits_exceeded = ?,
            updated_at = ?, last_error_code = NULL, lease_token = NULL, lease_until = NULL
        WHERE id = ? AND lease_token = ?
      `).bind(status, result.scannerName.trim(), result.scannerVersion.trim(),
        result.signatureDatabaseVersion.trim(), result.sha256.toLowerCase(),
        scannedAt, result.bytesScanned, result.scanComplete ? 1 : 0,
        result.limitsExceeded ? 1 : 0, scannedAt, media.inspection_id, leaseToken),
      env.DB.prepare(`
        INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        SELECT ?, ?, ?, 'media_asset', ?, ?
        WHERE EXISTS (
          SELECT 1 FROM media_inspections
          WHERE id = ? AND status = ? AND scanned_at = ?
        )
      `).bind(
        crypto.randomUUID(), admin.id, auditAction, media.id,
        JSON.stringify({
          scannerName: result.scannerName.trim(),
          scannerVersion: result.scannerVersion.trim(),
          signatureDatabaseVersion: result.signatureDatabaseVersion.trim(),
          sha256: result.sha256.toLowerCase(),
          bytesScanned: result.bytesScanned,
          scanComplete: result.scanComplete,
          limitsExceeded: result.limitsExceeded
        }),
        media.inspection_id, status, scannedAt
      )
    ]);
    if (Number(writes?.[0]?.meta?.changes || 0) !== 1 ||
        Number(writes?.[1]?.meta?.changes || 0) !== 1) {
      return json({ error: "Le résultat antivirus n'a pas été enregistré; le média reste privé." }, 409);
    }
  } catch {
    return json({ error: "Enregistrement du résultat antivirus impossible; le média reste privé." }, 503);
  }

  return json({
    ok: true,
    mediaId,
    status,
    scanner: result.scannerName.trim(),
    scannerVersion: result.scannerVersion.trim(),
    signatureDatabaseVersion: result.signatureDatabaseVersion.trim(),
    bytesScanned: result.bytesScanned,
    scanComplete: result.scanComplete,
    limitsExceeded: result.limitsExceeded,
    scannedAt
  });
}
