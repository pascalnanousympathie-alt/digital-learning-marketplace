import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/internal/media-scan-claim.js";
import { deriveMediaScanToken, sha256Hex } from "../functions/_shared/media-scan-auth.js";

const secret = "test-only-runner-secret-with-more-than-32-bytes";
const jobId = "33333333-3333-4333-8333-333333333333";
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";
const objectKey = `products/${productId}/${mediaId}.pdf`;

const approvedPolicy = {
  status: "approved",
  target: { bucket: "academie-numerique-private", prefix: "products/", permissions: ["readFiles"] },
  records: {
    privacyNotice: { status: "approved", version: "v1", draftFr: "Synthetic privacy notice v1." },
    sellerConsent: { status: "approved", version: "v1", draftFr: "Synthetic file consent v1.", perJobEnforcementImplemented: true },
    processorReview: { status: "approved" },
    ownerApproval: { status: "approved" }
  }
};

async function makeEnv({
  status = "pending",
  inspectionStatus = "pending",
  reviewStatus = "pending",
  expired = false,
  wrongObject = false,
  updateChanges = 1,
  missingSecret = false,
  noJob = false,
  consentValid = true
} = {}) {
  const nonce = await deriveMediaScanToken(secret, "nonce", jobId);
  const leaseToken = await deriveMediaScanToken(secret, "lease", jobId);
  const expiresAt = new Date(Date.now() + (expired ? -60_000 : 5 * 60_000)).toISOString();
  const row = noJob ? null : {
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
  const state = { row, selectCalls: 0, updateCalls: 0, updateChanges, consentValid };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; this.args = values; return this; },
        async first() {
          state.selectCalls++;
          assert.match(sql, /FROM media_scan_jobs j/);
          assert.match(sql, /JOIN media_scan_consents c ON c.media_id = m.id AND c.revoked_at IS NULL/);
          if (!state.row || state.row.status !== "pending" ||
              state.row.inspection_status !== "pending" && state.row.inspection_status !== "error" ||
              state.row.review_status !== "pending" ||
              !state.consentValid ||
              Date.parse(state.row.expires_at) <= Date.now()) {
            return null;
          }
          return state.row;
        },
        async run() {
          assert.match(sql, /SET status = 'running'/);
          assert.match(sql, /FROM media_scan_consents/);
          assert.deepEqual(args.slice(-5), [mediaId,
            approvedPolicy.records.privacyNotice.version,
            approvedPolicy.records.sellerConsent.version,
            await sha256Hex(approvedPolicy.records.privacyNotice.draftFr),
            await sha256Hex(approvedPolicy.records.sellerConsent.draftFr)]);
          state.updateCalls++;
          if (state.updateChanges === 1 && state.row?.status === "pending") {
            state.row.status = "running";
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 0 } };
        }
      };
    }
  };
  const env = {
    DB, MEDIA_SCAN_RUNNER_SECRET: secret,
    PRIVATE_MEDIA_SCAN_ENABLED: "true",
    PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED: "true",
    PRIVATE_MEDIA_SCAN_CONSENT_APPROVED: "true",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED: "true",
    PRIVATE_MEDIA_SCAN_OWNER_APPROVED: "true",
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED: "true",
    PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME: "academie-numerique-private",
    PRIVATE_MEDIA_SCAN_B2_PREFIX: "products/",
    PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles",
    PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED: "true",
    PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION: "v1",
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION: "v1",
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "consent-evidence-v1",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "processor-review-v1",
    PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "owner-approval-v1"
  };
  if (missingSecret) delete env.MEDIA_SCAN_RUNNER_SECRET;
  return { env, state, nonce, leaseToken, expiresAt };
}

function request(body = {}, authorization = `Bearer ${secret}`) {
  return new Request("https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-claim", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization
    },
    body: JSON.stringify(body)
  });
}

function claim(args) {
  return onRequestPost({ ...args, policy: approvedPolicy });
}

test("default draft policy blocks even a fully configured runner before queue access", async () => {
  const { env, state } = await makeEnv();
  const response = await onRequestPost({ request: request({}), env });
  assert.equal(response.status, 503);
  assert.equal(state.updateCalls, 0);
});

test("claim blocks if any governance approval or exact B2 scope is missing", async () => {
  for (const overrides of [
    { PRIVATE_MEDIA_SCAN_OWNER_APPROVED: "false" },
    { PRIVATE_MEDIA_SCAN_B2_PREFIX: "products/other/" },
    { PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles,listFiles" },
    { PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED: "false" },
    { PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "" }
  ]) {
    const { env, state } = await makeEnv();
    Object.assign(env, overrides);
    const response = await claim({ request: request({}), env });
    assert.equal(response.status, 503);
    assert.equal(state.updateCalls, 0);
  }
});

test("claim rejects stale governance versions before reading the queue", async () => {
  for (const variable of ["PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION", "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION"]) {
    const { env, state } = await makeEnv();
    env[variable] = "draft-obsolete";
    const response = await claim({ request: request({}), env });
    assert.equal(response.status, 503);
    assert.equal(state.selectCalls, 0);
    assert.equal(state.updateCalls, 0);
  }
});

test("claim rejects anonymous and incorrect runner credentials before reading the queue", async () => {
  const { env, state } = await makeEnv();
  assert.equal((await claim({ request: request({}, ""), env })).status, 401);
  assert.equal((await claim({ request: request(), env: { DB: env.DB } })).status, 503);
  assert.equal(state.updateCalls, 0);
});

test("GitHub Actions can claim the oldest pending job without sending a job ID in workflow inputs", async () => {
  const { env, state, nonce, leaseToken, expiresAt } = await makeEnv();
  const response = await claim({ request: request({}), env });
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
    callbackUrl: "https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-callback"
  });
  assert.equal(state.updateCalls, 1);
  assert.equal(state.row.status, "running");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("claim can target a specific job for a controlled retry without exposing it in logs", async () => {
  const { env, state } = await makeEnv();
  const response = await claim({ request: request({ jobId }), env });
  assert.equal(response.status, 200);
  assert.equal(state.updateCalls, 1);
});

test("claim is one-time: replaying a claimed job cannot return its nonce or lease again", async () => {
  const { env } = await makeEnv();
  const first = await claim({ request: request({ jobId }), env });
  assert.equal(first.status, 200);
  const replay = await claim({ request: request({ jobId }), env });
  assert.equal(replay.status, 409);
});

test("an empty queue returns 404 without exposing any private metadata", async () => {
  const { env, state } = await makeEnv({ noJob: true });
  const response = await claim({ request: request({}), env });
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Aucune tâche de scan en attente." });
  assert.equal(state.updateCalls, 0);
});

test("claim refuses expired, invalid-media and non-pending jobs", async () => {
  for (const options of [
    { expired: true },
    { wrongObject: true },
    { status: "running" },
    { inspectionStatus: "clean" },
    { reviewStatus: "rejected" },
    { consentValid: false }
  ]) {
    const { env, state } = await makeEnv(options);
    const response = await claim({ request: request({}), env });
    assert.ok([404, 422].includes(response.status), await response.clone().text());
    assert.equal(state.updateCalls, 0);
  }
});

test("claim refuses a file without active seller consent even when its scan job is pending", async () => {
  const { env, state } = await makeEnv({ consentValid: false });
  const response = await claim({ request: request({}), env });
  assert.equal(response.status, 404);
  assert.equal(state.updateCalls, 0);
});

test("claim rejects a concurrent loser when the one-time status update changes no row", async () => {
  const { env, state } = await makeEnv({ updateChanges: 0 });
  assert.equal((await claim({ request: request({}), env })).status, 409);
  assert.equal(state.updateCalls, 1);
});
