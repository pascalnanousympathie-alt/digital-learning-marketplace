import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { onRequestPost } from "../functions/api/internal/media-scan-claim.js";
import { deriveMediaScanToken, sha256Hex } from "../functions/_shared/media-scan-auth.js";

const secret = "test-only-runner-secret-with-more-than-32-bytes";
const jobId = "33333333-3333-4333-8333-333333333333";
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";
const objectKey = `products/${productId}/${mediaId}.pdf`;

async function makeEnv({
  status = "pending",
  inspectionStatus = "pending",
  reviewStatus = "pending",
  expired = false,
  wrongObject = false,
  updateChanges = 1,
  missingSecret = false
} = {}) {
  const nonce = await deriveMediaScanToken(secret, "nonce", jobId);
  const leaseToken = await deriveMediaScanToken(secret, "lease", jobId);
  const expiresAt = new Date(Date.now() + (expired ? -60_000 : 5 * 60_000)).toISOString();
  const row = {
    id: jobId,
    inspection_id: "inspection-1",
    media_id: mediaId,
    object_key: wrongObject ? "products/../escape.pdf" : objectKey,
    object_size: 8,
    nonce_sha256: await sha256Hex(nonce),
    lease_token_sha256: await sha256Hex(leaseToken),
    expires_at: expiresAt,
    status,
    callback_received_at: null,
    product_id: productId,
    private_object_key: wrongObject ? "products/../escape.pdf" : objectKey,
    mime_type: "application/pdf",
    byte_size: 8,
    review_status: reviewStatus,
    inspection_status: inspectionStatus,
    inspection_lease_token: leaseToken,
    inspection_lease_until: expiresAt
  };
  const state = { row, updateCalls: 0, updateChanges };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; this.args = values; return this; },
        async first() {
          assert.match(sql, /FROM media_scan_jobs j/);
          return state.row;
        },
        async run() {
          assert.match(sql, /SET status = 'running'/);
          state.updateCalls++;
          if (state.updateChanges === 1 && state.row.status === "pending") {
            state.row.status = "running";
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 0 } };
        }
      };
    }
  };
  const env = { DB, MEDIA_SCAN_RUNNER_SECRET: secret };
  if (missingSecret) delete env.MEDIA_SCAN_RUNNER_SECRET;
  return { env, state, nonce, leaseToken, expiresAt };
}

function request(body = { jobId }, authorization = `Bearer ${secret}`) {
  return new Request("https://preview.academie-numerique-preview.pages.dev/api/internal/media-scan-claim", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization
    },
    body: JSON.stringify(body)
  });
}

test("claim rejects anonymous and incorrect runner credentials before reading the job", async () => {
  const { env, state } = await makeEnv();
  assert.equal((await onRequestPost({ request: request({ jobId }, ""), env })).status, 401);
  assert.equal((await onRequestPost({ request: request(), env: { DB: env.DB } })).status, 503);
  assert.equal(state.updateCalls, 0);
});

test("claim returns only one eligible job and derives the nonce/lease bound at job creation", async () => {
  const { env, state, nonce, leaseToken, expiresAt } = await makeEnv();
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.deepEqual(result, {
    jobId,
    nonce,
    leaseToken,
    mediaId,
    productId,
    objectKey,
    objectSize: 8,
    mimeType: "application/pdf",
    expiresAt,
    callbackUrl: "https://preview.academie-numerique-preview.pages.dev/api/internal/media-scan-callback"
  });
  assert.equal(state.updateCalls, 1);
  assert.equal(state.row.status, "running");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("claim is one-time: replaying the same job cannot return the nonce again", async () => {
  const { env } = await makeEnv();
  const first = await onRequestPost({ request: request(), env });
  assert.equal(first.status, 200);
  const replay = await onRequestPost({ request: request(), env });
  assert.equal(replay.status, 409);
});

test("claim refuses expired, invalid-media and non-pending jobs", async () => {
  for (const options of [
    { expired: true },
    { wrongObject: true },
    { status: "running" },
    { inspectionStatus: "clean" },
    { reviewStatus: "rejected" }
  ]) {
    const { env, state } = await makeEnv(options);
    const response = await onRequestPost({ request: request(), env });
    assert.ok([409, 422].includes(response.status), await response.clone().text());
    assert.equal(state.updateCalls, 0);
  }
});

test("claim rejects a concurrent loser when the one-time status update changes no row", async () => {
  const { env, state } = await makeEnv({ updateChanges: 0 });
  assert.equal((await onRequestPost({ request: request(), env })).status, 409);
  assert.equal(state.updateCalls, 1);
});
