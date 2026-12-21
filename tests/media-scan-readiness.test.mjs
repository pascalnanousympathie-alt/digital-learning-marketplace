import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { onRequestGet } from "../functions/api/internal/media-scan-readiness.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

const secret = "test-status-secret-with-at-least-32-characters";

function makeRequest(authorization = `Bearer ${secret}`) {
  return new Request("https://preview.example/api/internal/media-scan-readiness", {
    method: "GET",
    headers: { authorization }
  });
}

function makeEnv(overrides = {}) {
  return {
    MEDIA_SCAN_STATUS_SECRET: secret,
    OPERATIONS_AGENT: { fetch: async () => new Response(null, { status: 204 }) },
    PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME: "academie-numerique-private",
    PRIVATE_MEDIA_SCAN_B2_PREFIX: "products/",
    PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles",
    PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED: "true",
    PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION: PRIVATE_MEDIA_SCAN_POLICY.records.privacyNotice.version,
    PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED: "false",
    PRIVATE_MEDIA_SCAN_CONSENT_APPROVED: "false",
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION: PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent.version,
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED: "false",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "",
    PRIVATE_MEDIA_SCAN_OWNER_APPROVED: "false",
    PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "",
    PRIVATE_MEDIA_SCAN_ENABLED: "false",
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED: "false",
    ...overrides
  };
}

test("readiness API requires the dedicated status secret and Preview service binding", async () => {
  assert.equal((await onRequestGet({ request: makeRequest(""), env: makeEnv() })).status, 401);
  assert.equal((await onRequestGet({ request: makeRequest(), env: { ...makeEnv(), MEDIA_SCAN_STATUS_SECRET: "" } })).status, 503);
  const noBinding = makeEnv();
  delete noBinding.OPERATIONS_AGENT;
  assert.equal((await onRequestGet({ request: makeRequest(), env: noBinding })).status, 503);
});

test("returns central policy, B2 scope and governance records without credential values", async () => {
  const sentinel = "DO_NOT_RETURN_THIS_SECRET_VALUE_123456789";
  const env = makeEnv({ MEDIA_SCAN_STATUS_SECRET: secret, B2_READONLY_APPLICATION_KEY: sentinel });
  const response = await onRequestGet({ request: makeRequest(), env });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.equal(body.schemaVersion, 1);
  assert.equal(body.policy.id, "academie-private-media-scan");
  assert.equal(body.policy.target.bucket, "academie-numerique-private");
  assert.equal(body.policy.target.prefix, "products/");
  assert.deepEqual(body.policy.target.permissions, ["readFiles"]);
  assert.equal(body.policy.records.privacyNotice.status, "draft");
  assert.equal(body.policy.records.sellerConsent.perJobEnforcementImplemented, true);
  assert.equal(body.policy.records.processorReview.status, "pending");
  assert.equal(body.policy.records.ownerApproval.status, "pending");
  assert.equal(body.checks.policyStatusApproved, false);
  assert.equal(body.checks.privacyNoticeRecordApproved, false);
  assert.equal(body.checks.sellerConsentRecordApproved, false);
  assert.equal(body.checks.processorReviewRecordApproved, false);
  assert.equal(body.checks.ownerApprovalRecordApproved, false);
  assert.equal(body.checks.b2BucketExact, true);
  assert.equal(body.checks.b2PrefixExact, true);
  assert.equal(body.checks.b2ReadOnlyPermissionDeclared, true);
  assert.equal(body.checks.sellerConsentPerJobEnforcementImplemented, false);
  assert.equal(body.ready, false);
  assert.ok(body.blockers.includes("sellerConsentPerJobEnforcementImplemented"));
  assert.ok(!JSON.stringify(body).includes(secret));
  assert.ok(!JSON.stringify(body).includes(sentinel));
});

test("blocks an expanded or mismatched B2 scope", async () => {
  const response = await onRequestGet({
    request: makeRequest(),
    env: makeEnv({ PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles,listBuckets" })
  });
  const body = await response.json();
  assert.equal(body.ready, false);
  assert.equal(body.checks.b2ReadOnlyPermissionDeclared, false);
  assert.ok(body.blockers.includes("b2ReadOnlyPermissionDeclared"));
});

test("readiness distinguishes present governance versions from exact manifest versions", async () => {
  for (const [variable, presentCheck, exactCheck] of [
    ["PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION", "privacyNoticeVersionPresent", "privacyNoticeVersionExact"],
    ["PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION", "sellerConsentVersionPresent", "sellerConsentVersionExact"]
  ]) {
    const response = await onRequestGet({ request: makeRequest(), env: makeEnv({ [variable]: "obsolete-version" }) });
    const body = await response.json();
    assert.equal(body.checks[presentCheck], true);
    assert.equal(body.checks[exactCheck], false);
    assert.ok(body.blockers.includes(exactCheck));
    assert.equal(body.ready, false);
  }
});

test("matching manifest versions do not approve a draft scanner policy", async () => {
  const response = await onRequestGet({ request: makeRequest(), env: makeEnv() });
  const body = await response.json();
  assert.equal(body.checks.privacyNoticeVersionExact, true);
  assert.equal(body.checks.sellerConsentVersionExact, true);
  assert.equal(body.checks.policyStatusApproved, false);
  assert.equal(body.ready, false);
});

test("requires evidence references and explicit approval for every governance record", async () => {
  const response = await onRequestGet({
    request: makeRequest(),
    env: makeEnv({
      PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED: "true",
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "seller-consent-evidence-v1",
      PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED: "true",
      PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "processor-review-v1",
      PRIVATE_MEDIA_SCAN_OWNER_APPROVED: "true",
      PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "owner-approval-v1",
      PRIVATE_MEDIA_SCAN_ENABLED: "true"
    })
  });
  const body = await response.json();
  assert.equal(body.checks.privacyNoticePublished, true);
  assert.equal(body.checks.sellerConsentEvidenceReferencePresent, true);
  assert.equal(body.checks.processorReviewApproved, true);
  assert.equal(body.checks.ownerApprovalGranted, true);
  assert.equal(body.ready, false, "per-file seller consent enforcement remains a hard blocker");
});

test("approved policy readiness still requires the explicit seller-consent approval flag", async () => {
  const policy = structuredClone(PRIVATE_MEDIA_SCAN_POLICY);
  policy.status = "approved";
  for (const record of Object.values(policy.records)) record.status = "approved";
  const moduleUrl = new URL("../functions/api/internal/media-scan-readiness.js?consent-approval-fixture", import.meta.url);
  const fixtureUrl = "data:text/javascript;base64," + Buffer.from(
    `export const PRIVATE_MEDIA_SCAN_POLICY = ${JSON.stringify(policy)};`
  ).toString("base64");
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === moduleUrl.href && specifier === "../../../config/private-media-scan-policy.js") {
        return { url: fixtureUrl, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    }
  });
  let fixtureHandler;
  try {
    ({ onRequestGet: fixtureHandler } = await import(moduleUrl.href));
  } finally {
    hooks.deregister();
  }
  for (const approval of [undefined, "false", true, "true"]) {
    const env = makeEnv({
      ...Object.fromEntries(policy.approvals.map(name => [name, "true"])),
      PRIVATE_MEDIA_SCAN_CONSENT_APPROVED: approval,
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "synthetic-consent-review",
      PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "synthetic-processor-review",
      PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "synthetic-owner-review"
    });
    const response = await fixtureHandler({ request: makeRequest(), env });
    assert.equal(response.status, 200);
    const body = await response.json();
    const approved = approval === "true";
    assert.equal(body.ready, approved);
    assert.equal(body.checks.sellerConsentApproved, approved);
    assert.deepEqual(body.blockers, approved ? [] : ["sellerConsentApproved"]);
  }
});
