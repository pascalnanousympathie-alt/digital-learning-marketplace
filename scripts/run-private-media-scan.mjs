import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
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
  buildScanFailureCallbackPayload,
  sendSignedScanCallback
} from "./private-media-scan-lib.mjs";
import { classifyMediaType } from "../functions/_shared/media-types.js";

const execFileAsync = promisify(execFile);
const MAX_DOWNLOAD_MS = 15 * 60 * 1000;
const COMMAND_TIMEOUT_MS = 20 * 60 * 1000;

function requiredEnv(env, name, minLength = 1) {
  const value = env[name];
  if (typeof value !== "string" || value.length < minLength ||
      /[\r\n\0]/.test(value)) {
    throw new Error("Required scanner configuration is unavailable.");
  }
  return value;
}

async function runCommand(command, args, timeout = COMMAND_TIMEOUT_MS, signal) {
  try {
    const result = await execFileAsync(command, args, {
      timeout, signal, killSignal: "SIGKILL",
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
      encoding: "utf8",
      // Do not inherit B2, queue or callback secrets into native parser processes.
      env: Object.fromEntries(Object.entries(process.env).filter(([key]) =>
        ["PATH","HOME","TMPDIR","TMP","TEMP","LANG","LC_ALL","TZ"].includes(key)))
    });
    return { code: 0, stdout: result.stdout || "", stderr: result.stderr || "" };
  } catch (error) {
    if (typeof error?.code === "number") {
      return { code: error.code, stdout: error.stdout || "", stderr: error.stderr || "" };
    }
    throw new Error("Required scanner utility failed.");
  }
}

async function authorizeB2(keyId, applicationKey, bucketName, objectKey, fetchImpl) {
  const response = await fetchImpl("https://api.backblazeb2.com/b2api/v4/b2_authorize_account", {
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

async function downloadAndHash(claim, b2Auth, bucketName, directory, fetchImpl) {
  const url = buildB2DownloadUrl(b2Auth.downloadUrl, bucketName, claim.objectKey);
  const response = await fetchImpl(url, {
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

export async function detectMediaMetadata(filePath, mimeType, status, run = runCommand) {
  const storedMediaType = classifyMediaType(mimeType);
  // Never invoke a second native parser on a known infected file.
  if (status === "infected") return { detectedMediaType: storedMediaType, durationSeconds: 0 };
  if (storedMediaType === "pdf" || storedMediaType === "ebook") {
    return { detectedMediaType: storedMediaType, durationSeconds: 0 };
  }
  const storedAsVideo = storedMediaType === "video";
  if (storedAsVideo || mimeType === "application/octet-stream") {
    const probe = await run("ffprobe", [
      "-v", "error",
      "-protocol_whitelist", "file",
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

async function postCallback(claim, scanResult, callbackSecret, fetchImpl) {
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
  await sendSignedScanCallback(claim, payload, callbackSecret, fetchImpl);
}

export async function runPrivateMediaScan({env=process.env, fetchImpl:transport=fetch, run:execute=runCommand, signal}={}) {
  const claimPath = requiredEnv(env, "SCAN_CLAIM_PATH", 1);
  let claim;
  try {
    claim = JSON.parse(await readFile(claimPath, "utf8"));
  } finally {
    await rm(claimPath, { force: true });
  }
  assertValidScanClaim(claim);

  // Bound every stage to the claim and any stop sent by the local supervisor.
  const expires = Date.parse(claim.expiresAt);
  const deadline = AbortSignal.timeout(Math.min(2147483647, Math.max(0, expires-Date.now())));
  const stop = signal ? AbortSignal.any([signal,deadline]) : deadline;
  function checkActive(){
    stop.throwIfAborted();
    if(Date.now()>=expires)throw Error("Scan claim expired.");
  }
  const fetchImpl=(url,options={})=>{
    checkActive();
    return transport(url,{...options,signal:options.signal?AbortSignal.any([stop,options.signal]):stop});
  };
  const run=async(command,args,timeout)=>{
    checkActive();
    const result=await execute(command,args,timeout,stop);
    checkActive();
    return result;
  };
  const callbackSecret = requiredEnv(env, "MEDIA_SCAN_CALLBACK_SECRET", 32);
  let directory;
  let callbackAttempted = false;
  try {
    const b2KeyId = requiredEnv(env, "B2_READONLY_KEY_ID", 10);
    const b2ApplicationKey = requiredEnv(env, "B2_READONLY_APPLICATION_KEY", 20);
    const bucketName = requiredEnv(env, "B2_READONLY_BUCKET_NAME", 3);
    const databaseArgs = clamAvDatabaseArgs(env);
    const versionResult = await run("clamscan", [...databaseArgs, "--version"], 15_000);
    if (versionResult.code !== 0) throw new Error("ClamAV version check failed.");
    const versions = parseClamAvVersion(versionResult.stdout);
    directory = await mkdtemp(join(tmpdir(), "academie-media-scan-"));

    const b2Auth = await authorizeB2(b2KeyId, b2ApplicationKey, bucketName, claim.objectKey, fetchImpl);
    const downloaded = await downloadAndHash(claim, b2Auth, bucketName, directory, fetchImpl);
    const clam = await run("clamscan", [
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
    const status = interpretClamAvResult(clam.code, clamOutput, downloaded.filePath);
    const mediaMetadata = await detectMediaMetadata(downloaded.filePath, claim.mimeType, status, run);
    // A long download/scan must not let signatures age past the 24-hour limit.
    parseClamAvVersion(versionResult.stdout);
    callbackAttempted = true;
    await postCallback(claim, {
      status,
      scannerVersion: versions.scannerVersion,
      signatureDatabaseVersion: versions.signatureDatabaseVersion,
      sha256: downloaded.sha256,
      bytesScanned: downloaded.bytesScanned,
      ...mediaMetadata
    }, callbackSecret, fetchImpl);
    return {status, bytesScanned:downloaded.bytesScanned};
  } catch {
    // Release only for a pre-callback failure. After uncertain dispatch, do not
    // send a contradictory failed verdict; server status/lease expiry decides.
    if (!callbackAttempted && !stop.aborted && Date.now()<expires) {
      try { await sendSignedScanCallback(claim, buildScanFailureCallbackPayload(claim), callbackSecret, fetchImpl); } catch {}
    }
    throw new Error("Private media scan failed closed.");
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  runPrivateMediaScan().then(({status,bytesScanned}) => {
    process.stdout.write("Private media scan attestation accepted: status="+status+", bytes="+bytesScanned+".\n");
  }).catch(() => {
    console.error("Private media scan failed closed; the media remains private.");
    process.exitCode = 1;
  });
}

