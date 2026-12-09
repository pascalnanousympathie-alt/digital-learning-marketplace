import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/media/[id]/scan-job.js";
import { MAX_SCANNABLE_MEDIA_BYTES } from "../functions/_shared/media-limits.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "scan-job-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const mediaId = "22222222-2222-4222-8222-222222222222";
const objectKey = "products/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.pdf";

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "scan-job-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "admin-subject",
    email: "admin@example.test", email_verified: true,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({
  role = "admin", recentJobs = 0, reviewStatus = "pending",
  inspectionStatus = "pending", byteSize = 8, mimeType = "application/pdf",
  privateObjectKey = objectKey, dispatchStatus = 202, dispatchThrows = false,
  missingDispatch = false, staleJobExpired = false, staleLeaseExpired = false,
  activeLease = false, leaseClaimChanges = 1
} = {}) {
  const leaseUntil = staleJobExpired || staleLeaseExpired
    ? new Date(Date.now() - 60_000).toISOString()
    : activeLease ? new Date(Date.now() + 10 * 60_000).toISOString() : null;
  const state = {
    batchCalls: 0, expiryBatchCalls: 0, creationBatchCalls: 0, runCalls: 0,
    dispatchCalls: 0, dispatchPayload: null, staleJobExpired: false,
    staleLeaseCleared: false, failed: false, audit: [], leaseUntil
  };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        sql,
        bind(...values) { args = values; this.args = values; return this; },
        async first() {
          if (sql.includes("SELECT id, display_name AS displayName")) {
            return { id: "admin-1", displayName: "Admin", role, kycStatus: "not_started" };
          }
          if (sql.includes("FROM media_assets m") && sql.includes("JOIN media_inspections")) {
            return {
              id: mediaId, product_id: "11111111-1111-4111-8111-111111111111",
              private_object_key: privateObjectKey, mime_type: mimeType, byte_size: byteSize,
              review_status: reviewStatus, inspection_id: "inspection-1",
              inspection_status: inspectionStatus,
              inspection_attempts: staleJobExpired ? 1 : 0,
              lease_until: state.leaseUntil
            };
          }
          if (sql.includes("SELECT COUNT(*) AS total")) return { total: recentJobs };
          return null;
        },
        async run() {
          state.runCalls++;
          if (sql.includes("SET status = 'running'")) return { meta: { changes: 1 } };
          return { meta: { changes: 1 } };
        }
      };
    },
    async batch(statements) {
      state.batchCalls++;
      if (statements[0]?.sql.includes("SET status = 'expired'")) {
        state.expiryBatchCalls++;
        const expired = staleJobExpired ? 1 : 0;
        const cleared = staleJobExpired || staleLeaseExpired ? 1 : 0;
        if (expired) state.audit.push("media_scan_job_expired");
        state.staleJobExpired = expired === 1;
        state.staleLeaseCleared = cleared === 1;
        return [
          { meta: { changes: expired } },
          { meta: { changes: cleared } },
          { meta: { changes: expired } }
        ];
      }
      if (statements[1]?.sql.includes("INSERT INTO media_scan_jobs")) {
        state.creationBatchCalls++;
        const changes = leaseClaimChanges;
        if (changes === 1) state.audit.push("media_scan_job_requested");
        return [
          { meta: { changes } },
          { meta: { changes } },
          { meta: { changes } }
        ];
      }
      state.failed = true;
      return [{ meta: { changes: 1 } }, { meta: { changes: 1 } }];
    }
  };
  const MEDIA_SCAN_DISPATCH = {
    async fetch(request) {
      state.dispatchCalls++;
      assert.equal(request.url, "https://media-scan-dispatch.internal/jobs");
      assert.equal(request.method, "POST");
      const payload = await request.json();
      state.dispatchPayload = payload;
      assert.equal(payload.mediaId, mediaId);
      assert.equal(payload.objectKey, privateObjectKey);
      assert.equal(payload.objectSize, byteSize);
      assert.equal(payload.callbackPath, "/api/internal/media-scan-callback");
      assert.equal(payload.callbackUrl, "https://marketplace.test/api/internal/media-scan-callback");
      assert.equal(typeof payload.nonce, "string");
      assert.equal(typeof payload.leaseToken, "string");
      return new Response("accepted", { status: dispatchStatus });
    }
  };
  const env = { DB, GOOGLE_CLIENT_ID: clientId, MEDIA_SCAN_DISPATCH, state };
  if (missingDispatch) delete env.MEDIA_SCAN_DISPATCH;
  if (dispatchThrows) env.MEDIA_SCAN_DISPATCH.fetch = async () => { state.dispatchCalls++; throw new Error("unavailable"); };
  return env;
}

async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public, max-age=300" }
    });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

function request(contentLength = null) {
  const headers = { authorization: "Bearer " + token() };
  if (contentLength !== null) headers["content-length"] = String(contentLength);
  return new Request("https://marketplace.test/api/admin/media/" + mediaId + "/scan-job", {
    method: "POST",
    headers
  });
}

test("scan-job creation is admin-only and fails closed without a dispatch binding", async () => withKeys(async () => {
  const member = makeEnv({ role: "member" });
  assert.equal((await onRequestPost({ request: request(), env: member, params: { id: mediaId } })).status, 403);
  const missing = makeEnv({ missingDispatch: true });
  assert.equal((await onRequestPost({ request: request(), env: missing, params: { id: mediaId } })).status, 503);
  assert.equal(missing.state.batchCalls, 0);
  assert.equal(missing.state.dispatchCalls, 0);
}));

test("admin creates a nonce-bound job and dispatches only to the internal service", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 202, await response.clone().text());
  const result = await response.json();
  assert.equal(result.status, "accepted");
  assert.match(result.jobId, /^[0-9a-f-]{36}$/i);
  assert.equal(env.state.batchCalls, 2);
  assert.equal(env.state.expiryBatchCalls, 1);
  assert.equal(env.state.creationBatchCalls, 1);
  assert.equal(env.state.dispatchCalls, 1);
  assert.deepEqual(env.state.audit, ["media_scan_job_requested"]);
  assert.equal(env.state.dispatchPayload.jobId, result.jobId);
  assert.equal(env.state.dispatchPayload.nonce.length, 64);
  assert.equal(env.state.dispatchPayload.leaseToken.length, 64);
}));

test("scan-job accepts the exact complete-scan byte ceiling", async () => withKeys(async () => {
  const env = makeEnv({ byteSize: MAX_SCANNABLE_MEDIA_BYTES });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status,202);
  assert.equal(env.state.dispatchPayload.objectSize,MAX_SCANNABLE_MEDIA_BYTES);
}));

test("scan-job accepts opaque unknown formats when stored under an extensionless private key", async () => withKeys(async () => {
  const extensionlessKey = `products/11111111-1111-4111-8111-111111111111/${mediaId}`;
  const env = makeEnv({ mimeType:"application/octet-stream", privateObjectKey:extensionlessKey });
  const response = await onRequestPost({ request:request(), env, params:{ id:mediaId } });
  assert.equal(response.status,202);
  assert.equal(env.state.dispatchPayload.objectKey,extensionlessKey);
}));
test("scan-job request enforces media state, MIME type, size and admin rate limit", async () => withKeys(async () => {
  for (const options of [
    { reviewStatus: "approved" },
    { inspectionStatus: "clean" },
    { privateObjectKey: "products/../escape.pdf" },
    { privateObjectKey: "products/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.mp4" },
    { byteSize: 0 },
    { byteSize: 2 * 1024 * 1024 * 1024 + 1 },
    { recentJobs: 10 }
  ]) {
    const env = makeEnv(options);
    const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
    assert.ok([404, 409, 422, 429].includes(response.status), String(response.status));
    assert.equal(env.state.batchCalls, 0);
    assert.equal(env.state.dispatchCalls, 0);
  }
}));

test("failed dispatch marks the durable job failed and the inspection retryable", async () => withKeys(async () => {
  const env = makeEnv({ dispatchThrows: true });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 503);
  assert.equal(env.state.dispatchCalls, 1);
  assert.equal(env.state.batchCalls, 3);
  assert.equal(env.state.failed, true);
}));

test("scan-job accepts an explicit empty body and rejects a declared non-empty body", async () => withKeys(async () => {
  const emptyEnv = makeEnv();
  const accepted = await onRequestPost({
    request: request(0), env: emptyEnv, params: { id: mediaId }
  });
  assert.equal(accepted.status, 202, await accepted.clone().text());
  assert.equal(emptyEnv.state.batchCalls, 2);
  assert.equal(emptyEnv.state.dispatchCalls, 1);

  const nonEmptyEnv = makeEnv();
  const rejected = await onRequestPost({
    request: request(1), env: nonEmptyEnv, params: { id: mediaId }
  });
  assert.equal(rejected.status, 400);
  assert.equal(nonEmptyEnv.state.batchCalls, 0);
  assert.equal(nonEmptyEnv.state.dispatchCalls, 0);
}));

test("non-admin media scan requests never dispatch", async () => withKeys(async () => {
  const env = makeEnv({ role: "moderator" });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 403);
  assert.equal(env.state.dispatchCalls, 0);
}));


test("an expired asynchronous scan job releases its inspection lease and can be retried", async () => withKeys(async () => {
  const env = makeEnv({ staleJobExpired: true });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 202, await response.clone().text());
  assert.equal(env.state.expiryBatchCalls, 1);
  assert.equal(env.state.staleJobExpired, true);
  assert.equal(env.state.staleLeaseCleared, true);
  assert.deepEqual(env.state.audit, ["media_scan_job_expired", "media_scan_job_requested"]);
  assert.equal(env.state.creationBatchCalls, 1);
  assert.equal(env.state.dispatchCalls, 1);
}));

test("an unexpired inspection lease is not cleared or dispatched a second time", async () => withKeys(async () => {
  const env = makeEnv({ activeLease: true, leaseClaimChanges: 0 });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 409);
  assert.equal(env.state.expiryBatchCalls, 1);
  assert.equal(env.state.staleJobExpired, false);
  assert.equal(env.state.staleLeaseCleared, false);
  assert.equal(env.state.dispatchCalls, 0);
}));

test("an expired inspection lease without a remaining async job becomes retryable", async () => withKeys(async () => {
  const env = makeEnv({ staleLeaseExpired: true });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 202, await response.clone().text());
  assert.equal(env.state.staleJobExpired, false);
  assert.equal(env.state.staleLeaseCleared, true);
  assert.equal(env.state.dispatchCalls, 1);
}));
