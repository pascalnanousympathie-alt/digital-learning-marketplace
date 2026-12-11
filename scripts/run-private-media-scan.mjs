import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  assertReadOnlyB2Authorization,
  assertValidScanClaim,
  buildB2DownloadUrl,
  clamAvDatabaseArgs,
  interpretClamAvResult,
  parseClamAvVersion,
  signMediaScanCallback
} from "./private-media-scan-lib.mjs";
import { classifyMediaType } from "../functions/_shared/media-types.js";

const execFileAsync = promisify(execFile);
const MAX_DOWNLOAD_MS = 15 * 60 * 1000;
const COMMAND_TIMEOUT_MS = 20 * 60 * 1000;

function requiredEnv(name, minLength = 1) {
  const value = process.env[name];
  if (typeof value !== "string" || value.length < minLength ||
      /[\r\n\0]/.test(value)) {
    throw new Error("Required scanner configuration is unavailable.");
  }
  return value;
}

async function runCommand(command, args, timeout = COMMAND_TIMEOUT_MS) {
  try {
    const result = await execFileAsync(command, args, {
      timeout,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
      encoding: "utf8"
    });
    return { code: 0, stdout: result.stdout || "", stderr: result.stderr || "" };
  } catch (error) {
    if (typeof error?.code === "number") {
      return { code: error.code, stdout: error.stdout || "", stderr: error.stderr || "" };
    }
    throw new Error("Required scanner utility failed.");
  }
}

async function authorizeB2(keyId, applicationKey, bucketName, objectKey) {
  const response = await fetch("https://api.backblazeb2.com/b2api/v4/b2_authorize_account", {
    method: "GET",
    redirect: "error",
    headers: {
      "Authorization": `Basic ${Buffer.from(`${keyId}:${applicationKey}`, "utf8").toString("base64")}`,
      "Accept": "application/json"
    },
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error("Private B2 authorization failed.");
  const data = await response.json();
  return assertReadOnlyB2Authorization(data, bucketName, objectKey);
}

async function downloadAndHash(claim, b2Auth, bucketName, directory) {
  const url = buildB2DownloadUrl(b2Auth.downloadUrl, bucketName, claim.objectKey);
  const response = await fetch(url, {
    headers: { "Authorization": b2Auth.authorizationToken },
    redirect: "error",
    signal: AbortSignal.timeout(MAX_DOWNLOAD_MS)
  });
  if (!response.ok || !response.body) {
    throw new Error("Private B2 media download failed.");
  }
  const declaredLength = response.headers.get("content-length");
  if (declaredLength && (!/^\d+$/.test(declaredLength) ||
      Number(declaredLength) !== claim.objectSize)) {
    try { await response.body.cancel(); } catch { /* Reject the mismatched object. */ }
    throw new Error("Private B2 object size did not match the scan job.");
  }

  const filePath = join(directory, "media.bin");
  const digest = createHash("sha256");
  let bytesScanned = 0;
  const meter = new Transform({
    transform(chunk, encoding, callback) {
      bytesScanned += chunk.byteLength;
      if (bytesScanned > claim.objectSize) {
        callback(new Error("Downloaded object exceeded its declared size."));
        return;
      }
      digest.update(chunk);
      callback(null, chunk);
    }
  });

  await pipeline(
    Readable.fromWeb(response.body),
    meter,
    createWriteStream(filePath, { flags: "wx", mode: 0o600 })
  );
  if (bytesScanned !== claim.objectSize ||
      (await stat(filePath)).size !== claim.objectSize) {
    throw new Error("Private B2 object was not downloaded completely.");
  }
  return { filePath, sha256: digest.digest("hex"), bytesScanned };
}

async function detectMediaMetadata(filePath, mimeType, status) {
  const storedMediaType = classifyMediaType(mimeType);
  if (storedMediaType === "pdf" || storedMediaType === "ebook") {
    return { detectedMediaType: storedMediaType, durationSeconds: 0 };
  }
  const storedAsVideo = storedMediaType === "video";
  if (status === "infected" && storedAsVideo) {
    return { detectedMediaType: "video", durationSeconds: 0 };
  }
  if (storedAsVideo || mimeType === "application/octet-stream") {
    const probe = await runCommand("ffprobe", [
      "-v", "error",
      "-show_entries", "stream=codec_type:format=duration",
      "-of", "json",
      filePath
    ], 60_000);
    if (probe.code !== 0) {
      if (storedAsVideo) throw new Error("Video metadata could not be verified.");
      return { detectedMediaType: "document", durationSeconds: 0 };
    }
    let metadata;
    try { metadata = JSON.parse(probe.stdout); } catch {
      throw new Error("Video metadata response was invalid.");
    }
    const hasVideo = Array.isArray(metadata.streams) &&
      metadata.streams.some(stream => stream?.codec_type === "video");
    if (hasVideo) {
      const duration = Number(metadata.format?.duration);
      if (!Number.isFinite(duration) || duration <= 0 || duration > 31_536_000) {
        throw new Error("Video duration could not be verified.");
      }
      return { detectedMediaType: "video", durationSeconds: Math.max(1, Math.round(duration)) };
    }
    if (storedAsVideo) throw new Error("Stored video did not contain a verified video stream.");
  }
  return { detectedMediaType: "document", durationSeconds: 0 };
}

async function postCallback(claim, scanResult, callbackSecret) {
  const payload = {
    jobId: claim.jobId,
    nonce: claim.nonce,
    leaseToken: claim.leaseToken,
    mediaId: claim.mediaId,
    objectKey: claim.objectKey,
    expiresAt: claim.expiresAt,
    status: scanResult.status,
    scannerName: "ClamAV",
    scannerVersion: scanResult.scannerVersion,
    signatureDatabaseVersion: scanResult.signatureDatabaseVersion,
    sha256: scanResult.sha256,
    bytesScanned: scanResult.bytesScanned,
    scanComplete: true,
    limitsExceeded: false,
    detectedMediaType: scanResult.detectedMediaType,
    durationSeconds: scanResult.durationSeconds
  };
  const signed = signMediaScanCallback(payload, callbackSecret);
  const response = await fetch(claim.callbackUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Media-Scan-Signature": signed.signature,
      "Accept": "application/json"
    },
    body: signed.body,
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error("Preview did not accept the scan attestation.");
}

async function postFailureCallback(claim, callbackSecret) {
  const payload = {
    jobId: claim.jobId,
    nonce: claim.nonce,
    leaseToken: claim.leaseToken,
    mediaId: claim.mediaId,
    objectKey: claim.objectKey,
    expiresAt: claim.expiresAt,
    status: "failed",
    errorCode: "runner_failed"
  };
  const signed = signMediaScanCallback(payload, callbackSecret);
  const response = await fetch(claim.callbackUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Media-Scan-Signature": signed.signature,
      "Accept": "application/json"
    },
    body: signed.body,
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error("Preview did not accept the failure notification.");
}

async function main() {
  const claimPath = requiredEnv("SCAN_CLAIM_PATH", 1);
  let claim;
  try {
    claim = JSON.parse(await readFile(claimPath, "utf8"));
  } finally {
    await rm(claimPath, { force: true });
  }
  assertValidScanClaim(claim);

  const callbackSecret = requiredEnv("MEDIA_SCAN_CALLBACK_SECRET", 32);
  let directory;
  try {
    const b2KeyId = requiredEnv("B2_READONLY_KEY_ID", 10);
    const b2ApplicationKey = requiredEnv("B2_READONLY_APPLICATION_KEY", 20);
    const bucketName = requiredEnv("B2_READONLY_BUCKET_NAME", 3);
    const databaseArgs = clamAvDatabaseArgs(process.env);
    const versionResult = await runCommand("clamscan", [...databaseArgs, "--version"], 15_000);
    if (versionResult.code !== 0) throw new Error("ClamAV version check failed.");
    const versions = parseClamAvVersion(versionResult.stdout);
    directory = await mkdtemp(join(tmpdir(), "academie-media-scan-"));

    const b2Auth = await authorizeB2(b2KeyId, b2ApplicationKey, bucketName, claim.objectKey);
    const downloaded = await downloadAndHash(claim, b2Auth, bucketName, directory);
    const clam = await runCommand("clamscan", [
      ...databaseArgs,
      "--no-summary",
      "--alert-exceeds-max=yes",
      "--alert-encrypted=yes",
      "--max-filesize=2048M",
      "--max-scansize=4096M",
      "--max-recursion=16",
      downloaded.filePath
    ]);
    const clamOutput = `${clam.stdout || ""}\n${clam.stderr || ""}`;
    const status = interpretClamAvResult(clam.code ?? 0, clamOutput);
    const mediaMetadata = await detectMediaMetadata(downloaded.filePath, claim.mimeType, status);
    // A long download/scan must not let signatures age past the 24-hour limit.
    parseClamAvVersion(versionResult.stdout);
    await postCallback(claim, {
      status,
      scannerVersion: versions.scannerVersion,
      signatureDatabaseVersion: versions.signatureDatabaseVersion,
      sha256: downloaded.sha256,
      bytesScanned: downloaded.bytesScanned,
      ...mediaMetadata
    }, callbackSecret);
    process.stdout.write(`Private media scan attestation accepted: status=${status}, bytes=${downloaded.bytesScanned}.\n`);
  } catch {
    // Release the lease promptly on scanner-side failures without leaking diagnostics.
    try { await postFailureCallback(claim, callbackSecret); } catch { /* TTL/expiry recovery remains the fallback. */ }
    throw new Error("Private media scan failed closed.");
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
}

main().catch(() => {
  console.error("Private media scan failed closed; the media remains private.");
  process.exitCode = 1;
});
