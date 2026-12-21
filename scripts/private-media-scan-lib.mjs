import { createHmac } from "node:crypto";
import { isAbsolute } from "node:path";

export const MAX_SCANNABLE_MEDIA_BYTES = 2 * 1024 * 1024 * 1024;
export const PREVIEW_CALLBACK_URL =
  "https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-callback";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

export function validatePrivateScanPrerequisites(env) {
  const requirements = [
    ["MEDIA_SCAN_RUNNER_SECRET", 32],
    ["MEDIA_SCAN_CALLBACK_SECRET", 32],
    ["B2_READONLY_KEY_ID", 10],
    ["B2_READONLY_APPLICATION_KEY", 20],
    ["B2_READONLY_BUCKET_NAME", 3]
  ];
  for (const [name, minLength] of requirements) {
    const value = env?.[name];
    if (typeof value !== "string" || value.length < minLength ||
        /[\r\n\0]/.test(value)) {
      throw new Error("Required private scanner configuration is unavailable.");
    }
  }
  if (!/^[a-z0-9][a-z0-9.-]{1,62}[a-z0-9]$/i.test(env.B2_READONLY_BUCKET_NAME)) {
    throw new Error("Private scanner bucket name is invalid.");
  }
  return true;
}

export function assertValidScanClaim(claim) {
  if (!claim || typeof claim !== "object" || Array.isArray(claim)) {
    throw new Error("Invalid scan claim.");
  }
  const idPattern = new RegExp("^" + UUID + "$", "i");
  if (![claim.jobId, claim.mediaId, claim.productId].every(id =>
    typeof id === "string" && idPattern.test(id))) {
    throw new Error("Invalid scan claim identifiers.");
  }
  const objectKeyPattern = new RegExp(
    "^products/" + claim.productId + "/" + claim.mediaId + "(?:\\.(pdf|mp4|webm|epub|mobi))?$",
    "i"
  );
  const objectKeyMatch = typeof claim.objectKey === "string"
    ? claim.objectKey.match(objectKeyPattern)
    : null;
  if (!objectKeyMatch) throw new Error("Invalid private object key.");
  const extensionByMime = {
    "application/pdf": "pdf",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "application/epub+zip": "epub",
    "application/x-mobipocket-ebook": "mobi"
  };
  if (objectKeyMatch[1] &&
      extensionByMime[claim.mimeType] !== objectKeyMatch[1].toLowerCase()) {
    throw new Error("Private object extension does not match its stored MIME type.");
  }
  if (!Number.isSafeInteger(claim.objectSize) || claim.objectSize <= 0 ||
      claim.objectSize > MAX_SCANNABLE_MEDIA_BYTES) {
    throw new Error("Object size is outside the full-scan limit.");
  }
  if (typeof claim.mimeType !== "string" || claim.mimeType.length > 128) {
    throw new Error("Invalid stored media type.");
  }
  if (typeof claim.nonce !== "string" || !/^[a-f0-9]{64}$/.test(claim.nonce) ||
      typeof claim.leaseToken !== "string" || !/^[a-f0-9]{64}$/.test(claim.leaseToken)) {
    throw new Error("Invalid one-time scan authorization.");
  }
  const expiry = Date.parse(claim.expiresAt);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) {
    throw new Error("Scan claim expired.");
  }
  const callback = new URL(claim.callbackUrl);
  if (callback.href !== PREVIEW_CALLBACK_URL || callback.username || callback.password ||
      callback.search || callback.hash) {
    throw new Error("Callback URL is not the canonical Preview endpoint.");
  }
  return true;
}

export function buildScanFailureCallbackPayload(claim) {
  assertValidScanClaim(claim);
  return {
    jobId: claim.jobId,
    nonce: claim.nonce,
    leaseToken: claim.leaseToken,
    mediaId: claim.mediaId,
    objectKey: claim.objectKey,
    expiresAt: claim.expiresAt,
    status: "failed",
    errorCode: "runner_failed"
  };
}

export function assertReadOnlyB2Authorization(auth, bucketName, objectKey) {
  // B2 Native API v4 nests bucket restrictions and downloadUrl under apiInfo.storageApi.
  const storage = auth?.apiInfo?.storageApi;
  const allowed = storage?.allowed;
  if (!allowed || !Array.isArray(allowed.capabilities) ||
      allowed.capabilities.length !== 1 || allowed.capabilities[0] !== "readFiles") {
    throw new Error("B2 key must have only the readFiles capability.");
  }
  if (!Array.isArray(allowed.buckets) || allowed.buckets.length !== 1 ||
      allowed.buckets[0]?.name !== bucketName) {
    throw new Error("B2 key is not restricted to the expected bucket.");
  }
  if (allowed.namePrefix !== "products/" || !objectKey.startsWith("products/")) {
    throw new Error("B2 key is not restricted to the products/ prefix.");
  }
  const authorizationToken = auth?.authorizationToken;
  const downloadUrl = storage?.downloadUrl;
  if (typeof authorizationToken !== "string" ||
      typeof downloadUrl !== "string") {
    throw new Error("B2 authorization response is incomplete.");
  }
  const download = new URL(downloadUrl);
  if (download.protocol !== "https:" ||
      !download.hostname.endsWith(".backblazeb2.com") ||
      download.username || download.password) {
    throw new Error("Unexpected B2 download endpoint.");
  }
  return { authorizationToken, downloadUrl };
}

export function buildB2DownloadUrl(downloadUrl, bucketName, objectKey) {
  if (typeof bucketName !== "string" ||
      !/^[a-z0-9][a-z0-9.-]{1,62}[a-z0-9]$/i.test(bucketName) ||
      typeof objectKey !== "string" || objectKey.startsWith("/") ||
      objectKey.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("Invalid B2 object locator.");
  }
  const base = new URL(downloadUrl);
  if (base.protocol !== "https:" ||
      !base.hostname.endsWith(".backblazeb2.com") ||
      base.username || base.password) {
    throw new Error("Unexpected B2 download endpoint.");
  }
  const encodedKey = objectKey.split("/").map(encodeURIComponent).join("/");
  return `${base.origin}/file/${encodeURIComponent(bucketName)}/${encodedKey}`;
}

export function interpretClamAvResult(exitCode, output, expectedFile) {
  const text = String(output || "");
  if (/Heuristics\.Limits\.Exceeded|Heuristics\.Encrypted/i.test(text)) {
    throw new Error("ClamAV could not inspect all content within configured limits.");
  }
  // Single-object jobs must never accept another file's report or a partial scan.
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (expectedFile !== undefined) {
    const prefix = expectedFile + ": ";
    if (!expectedFile || lines.length !== 1 || !lines[0].startsWith(prefix)) {
      throw new Error("ClamAV did not report exactly one matching object.");
    }
    const verdict = lines[0].slice(prefix.length);
    if (exitCode === 0 && verdict === "OK") return "clean";
    if (exitCode === 1 && /^\S+ FOUND$/.test(verdict)) return "infected";
    throw new Error("ClamAV returned an invalid object verdict.");
  }
  if (exitCode === 0 && lines.length === 1 && /^.+: OK$/.test(lines[0])) return "clean";
  if (exitCode === 1 && /\bFOUND\b/i.test(text)) return "infected";
  throw new Error("ClamAV returned an incomplete or invalid result.");
}

// Some local packages (including Termux) keep signatures outside clamscan's
// compiled default. Use the same explicit database for version and scan checks.
export function clamAvDatabaseArgs(env = {}) {
  const directory = env.CLAMAV_DATABASE_DIRECTORY;
  if (directory === undefined) return [];
  if (typeof directory !== "string" || !isAbsolute(directory) ||
      /[\r\n\0]/.test(directory)) {
    throw new Error("ClamAV database directory must be an absolute local path.");
  }
  return ["--database=" + directory];
}

export function parseClamAvVersion(output) {
  const match = String(output || "").trim().match(/^ClamAV\s+([^/\s]+)\/(\d+)\/(.+)$/);
  if (!match) throw new Error("ClamAV signature database version is unavailable.");
  const updatedAt = new Date(match[3]);
  const age = Date.now() - updatedAt.getTime();
  if (!Number.isFinite(age) || age < -5 * 60 * 1000 || age > 24 * 60 * 60 * 1000) {
    throw new Error("ClamAV signatures are missing or older than 24 hours.");
  }
  return {
    scannerVersion: match[1],
    signatureDatabaseVersion: `${match[2]}@${updatedAt.toISOString()}`
  };
}

export function signMediaScanCallback(payload, secret) {
  if (typeof secret !== "string" || secret.length < 32) {
    throw new Error("Callback signing secret is not configured.");
  }
  const body = JSON.stringify(payload);
  const signature = createHmac("sha256", secret).update(body, "utf8").digest("hex");
  return { body, signature: `sha256=${signature}` };
}


// Claim responses contain private one-time authorizations, never log their body.
// Limit allocation even when a response has no Content-Length.
export async function readBoundedScanClaim(response) {
  const limit = 16 * 1024;
  let reader;
  try {
    if (!response.ok || response.redirected ||
        !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") || "") ||
        !response.body) throw new Error("Invalid claim response");
    const length = response.headers.get("content-length");
    if (length !== null && (!/^\d+$/.test(length) || Number(length) > limit))
      throw new Error("Invalid claim length");
    reader = response.body.getReader();
    let size = 0;
    const parts = [];
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) throw new Error("Invalid claim bytes");
      size += value.byteLength;
      if (size > limit) throw new Error("Claim exceeded limit");
      parts.push(value);
    }
    const claim = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(Buffer.concat(parts)));
    assertValidScanClaim(claim);
    return claim;
  } catch {
    try { if (reader) await reader.cancel(); else await response?.body?.cancel(); } catch {}
    throw new Error("Private scan claim response was rejected.");
  } finally {
    if (reader) reader.releaseLock();
  }
}

// One POST to the exact canonical endpoint, no redirect or automatic replay.
// A network error after dispatch is uncertain; caller must not send a second verdict.
export async function sendSignedScanCallback(claim, payload, secret, fetchImpl = fetch) {
  assertValidScanClaim(claim);
  if (!payload || !["clean", "infected", "failed"].includes(payload.status) ||
      !["jobId","nonce","leaseToken","mediaId","objectKey","expiresAt"].every(k=>payload[k]===claim[k]))
    throw new Error("Callback is not bound to the scan claim.");
  const signed = signMediaScanCallback(payload, secret);
  try {
    const response = await fetchImpl(PREVIEW_CALLBACK_URL, {
      method:"POST", redirect:"error",
      headers:{"Content-Type":"application/json","X-Media-Scan-Signature":signed.signature,"Accept":"application/json"},
      body:signed.body, signal:AbortSignal.timeout(30_000)
    });
    if (!response.ok || response.redirected) throw new Error("Callback not confirmed");
    // Response contents are unnecessary for the acknowledgement.
    try { await response.body?.cancel(); } catch {}
  } catch {
    throw new Error("Private scan callback acknowledgement was not confirmed.");
  }
}
