import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { onRequestPost } from "../functions/api/internal/media-scan-callback.js";

const secret = "test-only-callback-secret-with-32-bytes-minimum";
const nonce = "one-time-scan-nonce-value";
const leaseToken = "one-time-scan-lease-value";
const mediaId = "22222222-2222-4222-8222-222222222222";
const objectKey = "products/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.pdf";
const sha256 = "a".repeat(64);
const digest = value => createHash("sha256").update(value).digest("hex");

function makeEnv({ expired = false, consumed = false, updateChanges = 1, mediaUpdateChanges = 1, storedByteSize = 8, mimeType = "application/pdf", mediaType = "pdf" } = {}) {
  const expiresAt = new Date(Date.now() + (expired ? -60_000 : 5 * 60_000)).toISOString();
  const state = {
    updateCalls: 0,
    updateArgs: null,
    mediaUpdateCalls: 0,
    mediaUpdateArgs: null,
    inspectionUpdateCalls: 0,
    auditCalls: 0,
    mediaUpdateChanges,
    inspection: {
      status: "pending",
      lease_token: leaseToken,
      lease_until: expiresAt
    },
    job: {
      id: "scan-job-1",
      inspection_id: "inspection-1",
      media_id: mediaId,
      object_key: objectKey,
      object_size: 8,
      nonce_sha256: digest(nonce),
      lease_token_sha256: digest(leaseToken),
      expires_at: expiresAt,
      status: consumed ? "completed" : "running",
      callback_received_at: consumed ? new Date().toISOString() : null,
      error_code: null,
      review_status: "pending",
      private_object_key: objectKey,
      byte_size: storedByteSize,
      mime_type: mimeType,
      media_type: mediaType,
      duration_seconds: 0,
      inspection_status: "pending",
      inspection_lease_token: leaseToken,
      inspection_lease_until: expiresAt
    }
  };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() {
          assert.match(sql, /FROM media_scan_jobs/);
          state.job.inspection_status = state.inspection.status;
          state.job.inspection_lease_token = state.inspection.lease_token;
          state.job.inspection_lease_until = state.inspection.lease_until;
          return state.job;
        },
        async run() {
          if (/UPDATE media_scan_jobs/.test(sql)) {
            state.updateCalls++;
            state.updateArgs = args;
            if (sql.includes("status = 'failed'")) {
              state.job.status = "failed";
              state.job.error_code = args[0];
              state.job.callback_received_at = args[1];
            } else {
              state.job.status = "completed";
              state.job.callback_received_at = args[6];
            }
            return { meta: { changes: updateChanges } };
          }
          if (/UPDATE media_assets/.test(sql)) {
            state.mediaUpdateCalls++;
            state.mediaUpdateArgs = args;
            return { meta: { changes: mediaUpdateChanges } };
          }
          if (/UPDATE media_inspections/.test(sql)) {
            state.inspectionUpdateCalls++;
            state.inspection.status = "error";
            state.inspection.lease_token = null;
            state.inspection.lease_until = null;
            return { meta: { changes: 1 } };
          }
          if (/INSERT INTO audit_log/.test(sql)) {
            state.auditCalls++;
            return { meta: { changes: 1 } };
          }
          throw new Error("Unexpected SQL in callback test");
        }
      };
    },
    async batch(statements) {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    }
  };
  return { DB, MEDIA_SCAN_CALLBACK_SECRET: secret, state };
}
function payload(overrides = {}, env = makeEnv()) {
  return {
    jobId: "scan-job-1",
    nonce,
    leaseToken,
    mediaId,
    objectKey,
    expiresAt: env.state.job.expires_at,
    status: "clean",
    scannerName: "ClamAV",
    scannerVersion: "1.4.0",
    signatureDatabaseVersion: "test-signatures",
    sha256,
    bytesScanned: 8,
    detectedMediaType: env.state.job.media_type,
    durationSeconds: 0,
    scanComplete: true,
    limitsExceeded: false,
    ...overrides
  };
}

function signedRequest(body, signingSecret = secret, signatureOverride = null, extraHeaders = {}) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const signature = signatureOverride ??
    "sha256=" + createHmac("sha256", signingSecret).update(raw).digest("hex");
  return new Request("https://marketplace.test/api/internal/media-scan-callback", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-media-scan-signature": signature,
      ...extraHeaders
    },
    body: raw
  });
}

test("callback requires a configured HMAC secret and a valid signature", async () => {
  const env = makeEnv();
  const missingSecret = { ...env };
  delete missingSecret.MEDIA_SCAN_CALLBACK_SECRET;
  assert.equal((await onRequestPost({ request: signedRequest(payload({}, env)), env: missingSecret })).status, 503);
  const invalid = await onRequestPost({
    request: signedRequest(payload({}, env), secret, "sha256=" + "0".repeat(64)),
    env
  });
  assert.equal(invalid.status, 401);
  assert.equal(env.state.updateCalls, 0);
});

test("valid complete callback consumes one job and records only bound values", async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: signedRequest(payload({}, env)), env });
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.equal(result.status, "clean");
  assert.equal(result.mediaId, mediaId);
  assert.equal(env.state.updateCalls, 1);
  assert.equal(env.state.mediaUpdateCalls, 1);
  assert.deepEqual(env.state.mediaUpdateArgs.slice(0, 3), ["pdf", 0, mediaId]);
  assert.deepEqual(env.state.updateArgs.slice(0, 6), [
    "clean", "ClamAV", "1.4.0", "test-signatures", sha256, 8
  ]);
  assert.equal(env.state.updateArgs[8], "scan-job-1");
  assert.equal(env.state.updateArgs[9], digest(nonce));
  assert.equal(env.state.updateArgs[10], digest(leaseToken));
});

test("clean video callbacks persist scanner-verified type and duration", async () => {
  const env = makeEnv({ mimeType:"video/mp4", mediaType:"video" });
  const response = await onRequestPost({
    request: signedRequest(payload({ detectedMediaType:"video", durationSeconds:125 }, env)), env
  });
  assert.equal(response.status,200,await response.clone().text());
  assert.deepEqual(env.state.mediaUpdateArgs.slice(0,3),["video",125,mediaId]);
});

test("clean callbacks reject video metadata without a positive verified duration", async () => {
  const env = makeEnv({ mimeType:"video/mp4", mediaType:"video" });
  const response = await onRequestPost({
    request: signedRequest(payload({ detectedMediaType:"video", durationSeconds:0 }, env)), env
  });
  assert.equal(response.status,422);
  assert.equal(env.state.updateCalls,0);
});

test("infected video can be reported even when duration extraction fails", async () => {
  const env = makeEnv({ mimeType:"video/mp4", mediaType:"video" });
  const response = await onRequestPost({
    request: signedRequest(payload({ status:"infected", detectedMediaType:"video", durationSeconds:0 }, env)), env
  });
  assert.equal(response.status,200,await response.clone().text());
});
test("scanner can identify a video inside an opaque uploaded format", async () => {
  const env = makeEnv({ mimeType:"application/octet-stream", mediaType:"document" });
  const response = await onRequestPost({
    request: signedRequest(payload({ detectedMediaType:"video", durationSeconds:88 }, env)), env
  });
  assert.equal(response.status,200,await response.clone().text());
  assert.deepEqual(env.state.mediaUpdateArgs.slice(0,3),["video",88,mediaId]);
});

test("callback rejects expired, consumed, mismatched nonce and mismatched lease jobs", async () => {
  const expired = makeEnv({ expired: true });
  assert.equal((await onRequestPost({
    request: signedRequest(payload({}, expired)), env: expired
  })).status, 409);

  const consumed = makeEnv({ consumed: true });
  assert.equal((await onRequestPost({
    request: signedRequest(payload({}, consumed)), env: consumed
  })).status, 409);

  const wrongNonce = makeEnv();
  const nonceBody = payload({ nonce: "not-the-job-nonce" }, wrongNonce);
  assert.equal((await onRequestPost({
    request: signedRequest(nonceBody), env: wrongNonce
  })).status, 409);

  const wrongLease = makeEnv();
  const leaseBody = payload({ leaseToken: "not-the-job-lease" }, wrongLease);
  assert.equal((await onRequestPost({
    request: signedRequest(leaseBody), env: wrongLease
  })).status, 409);
});

test("callback rejects incomplete, oversized or mismatched scan attestations", async () => {
  for (const overrides of [
    { bytesScanned: 7 },
    { scanComplete: false },
    { limitsExceeded: true },
    { sha256: "invalid" },
    { status: "unknown" },
    { detectedMediaType: "video", durationSeconds: 0 },
    { detectedMediaType: "pdf", durationSeconds: 10 },
    { detectedMediaType: "invalid" }
  ]) {
    const env = makeEnv();
    const response = await onRequestPost({
      request: signedRequest(payload(overrides, env)), env
    });
    assert.equal(response.status, 422);
    assert.equal(env.state.updateCalls, 0);
  }

  const env = makeEnv();
  const tooLarge = "x".repeat(9000);
  const response = await onRequestPost({ request: signedRequest(tooLarge), env });
  assert.equal(response.status, 413);
  assert.equal(env.state.updateCalls, 0);
});

test("callback enforces a numeric declared content-length before reading the body", async () => {
  const acceptedEnv = makeEnv();
  const acceptedBody = JSON.stringify(payload({}, acceptedEnv));
  const acceptedLength = new TextEncoder().encode(acceptedBody).byteLength;
  const accepted = await onRequestPost({
    request: signedRequest(acceptedBody, secret, null, { "content-length": String(acceptedLength) }),
    env: acceptedEnv
  });
  assert.equal(accepted.status, 200, await accepted.clone().text());

  const rejectedEnv = makeEnv();
  const oversizedBody = JSON.stringify(payload({}, rejectedEnv));
  const rejected = await onRequestPost({
    request: signedRequest(oversizedBody, secret, null, { "content-length": "8193" }),
    env: rejectedEnv
  });
  assert.equal(rejected.status, 413);
  assert.equal(rejectedEnv.state.updateCalls, 0);
});


test("signed runner failure callback marks the job failed, releases its lease and audits the retryable state", async () => {
  const env = makeEnv();
  const failure = {
    jobId: "scan-job-1",
    nonce,
    leaseToken,
    mediaId,
    objectKey,
    expiresAt: env.state.job.expires_at,
    status: "failed",
    errorCode: "runner_failed"
  };
  const response = await onRequestPost({ request: signedRequest(failure), env });
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.equal(result.status, "failed");
  assert.equal(env.state.job.status, "failed");
  assert.equal(env.state.job.error_code, "runner_failed");
  assert.equal(env.state.inspection.status, "error");
  assert.equal(env.state.inspection.lease_token, null);
  assert.equal(env.state.inspection.lease_until, null);
  assert.equal(env.state.inspectionUpdateCalls, 1);
  assert.equal(env.state.auditCalls, 1);

  const replay = await onRequestPost({ request: signedRequest(failure), env });
  assert.equal(replay.status, 409);
  assert.equal(env.state.inspectionUpdateCalls, 1);
});

test("failure callback rejects a D1 object-size mismatch without changing job or inspection", async () => {
  const env = makeEnv({ storedByteSize: 9 });
  const failure = {
    jobId: "scan-job-1", nonce, leaseToken, mediaId, objectKey,
    expiresAt: env.state.job.expires_at,
    status: "failed", errorCode: "runner_failed"
  };
  const response = await onRequestPost({ request: signedRequest(failure), env });
  assert.equal(response.status, 409);
  assert.equal(env.state.updateCalls, 0);
  assert.equal(env.state.inspectionUpdateCalls, 0);
  assert.equal(env.state.auditCalls, 0);
});

test("failure callback rejects forged nonce, unsupported error code and invalid HMAC", async () => {
  const env = makeEnv();
  const failure = {
    jobId: "scan-job-1", nonce, leaseToken, mediaId, objectKey,
    expiresAt: env.state.job.expires_at,
    status: "failed", errorCode: "runner_failed"
  };
  const wrongNonce = await onRequestPost({
    request: signedRequest({ ...failure, nonce: "forged-nonce" }), env
  });
  assert.equal(wrongNonce.status, 409);

  const unsupported = makeEnv();
  const badCode = await onRequestPost({
    request: signedRequest({ ...failure, expiresAt: unsupported.state.job.expires_at, errorCode: "secret_leak" }),
    env: unsupported
  });
  assert.equal(badCode.status, 422);

  const invalidSignature = makeEnv();
  const invalid = await onRequestPost({
    request: signedRequest(failure, secret, "sha256=" + "0".repeat(64)), env: invalidSignature
  });
  assert.equal(invalid.status, 401);
  assert.equal(invalidSignature.state.updateCalls, 0);
  assert.equal(invalidSignature.state.inspectionUpdateCalls, 0);
});

test("callback returns conflict when the conditional one-time update loses a race", async () => {
  const env = makeEnv({ updateChanges: 0 });
  const response = await onRequestPost({
    request: signedRequest(payload({}, env)), env
  });
  assert.equal(response.status, 409);
});
