import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { onRequestPost } from "../functions/api/internal/media-scan-claim.js";
import { deriveMediaScanToken, sha256Hex } from "../functions/_shared/media-scan-auth.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

const directory = new URL("../migrations/", import.meta.url);
const schema = readdirSync(directory).filter(name => /^\d+.*\.sql$/.test(name)).sort()
  .map(name => readFileSync(new URL(name, directory), "utf8")).join("\n");
const secret = "synthetic-sqlite-runner-secret-at-least-32-bytes";
const jobId = "33333333-3333-4333-8333-333333333333";
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";

// Run the handler's unmodified SELECT/UPDATE against all real migrations in
// in-memory SQLite. No D1 connection, object storage or network is involved.
const sqliteBridge = String.raw`
import json, sqlite3, sys
p = json.load(sys.stdin)
c = sqlite3.connect(":memory:")
c.row_factory = sqlite3.Row
c.executescript(p["schema"])
f = p["fixture"]
c.execute("INSERT INTO users (id, auth_subject, display_name) VALUES ('seller-1','subject-1','Synthetic seller')")
c.execute("INSERT INTO products (id,owner_user_id,title,category,price_mga,status) VALUES (?,'seller-1','Synthetic','Numérique',0,'pending')", [f["productId"]])
c.execute("INSERT INTO media_assets (id,product_id,media_type,private_object_key,original_filename,mime_type,byte_size,review_status) VALUES (?,?,'pdf',?,'synthetic.pdf','application/pdf',8,'pending')", [f["mediaId"], f["productId"], f["objectKey"]])
c.execute("INSERT INTO media_inspections (id,media_id,status,lease_token,lease_until) VALUES ('inspection-1',?,'pending',?,?)", [f["mediaId"], f["leaseToken"], f["expiresAt"]])
consent = dict(f["consent"])
def insert_consent():
    c.execute("INSERT INTO media_scan_consents (id,media_id,seller_user_id,notice_version,consent_version,notice_text_sha256,consent_text_sha256,accepted_at) VALUES ('consent-1',?,'seller-1',?,?,?,?,?)", [f["mediaId"], consent["notice_version"], consent["consent_version"], consent["notice_text_sha256"], consent["consent_text_sha256"], f["acceptedAt"]])
insert_consent()
c.execute("INSERT INTO media_scan_jobs (id,inspection_id,media_id,object_key,object_size,attempt,nonce_sha256,lease_token_sha256,expires_at) VALUES (?,'inspection-1',?,?,8,1,?,?,?)", [f["jobId"], f["mediaId"], f["objectKey"], f["nonceHash"], f["leaseHash"], f["expiresAt"]])
if f.get("running"):
    c.execute("UPDATE media_scan_jobs SET status='running'")
if f.get("revoked"):
    c.execute("UPDATE media_scan_consents SET revoked_at=? WHERE id='consent-1'", [f["revokedAt"]])
if p["operation"] == "run" and p.get("race"):
    race = p["race"]
    if race == "revoked":
        c.execute("UPDATE media_scan_consents SET revoked_at=? WHERE id='consent-1'", [f["revokedAt"]])
    else:
        # Simulate concurrent replacement with older evidence without weakening
        # the real schema's immutable UPDATE trigger.
        c.execute("DELETE FROM media_scan_consents WHERE id='consent-1'")
        consent[race] = "0" * 64 if race.endswith("sha256") else "obsolete-version"
        insert_consent()
cursor = c.execute(p["sql"], p["args"])
if p["operation"] == "first":
    row = cursor.fetchone()
    print(json.dumps(dict(row) if row else None))
else:
    changes = cursor.rowcount
    state = c.execute("SELECT status FROM media_scan_jobs WHERE id=?", [f["jobId"]]).fetchone()[0]
    print(json.dumps({"meta":{"changes":changes},"jobStatus":state}))
`;

async function setup({ running = false, consent = {}, revoked = false, race = null } = {}) {
  const policy = structuredClone(PRIVATE_MEDIA_SCAN_POLICY);
  policy.status = "approved";
  for (const record of Object.values(policy.records)) record.status = "approved";
  policy.records.privacyNotice.version = "notice-v2";
  policy.records.privacyNotice.draftFr = "Notice synthétique version 2.\nAucun fichier réel.";
  policy.records.sellerConsent.version = "consent-v2";
  policy.records.sellerConsent.draftFr = "Consentement synthétique version 2.\nAucun transfert.";
  const hash = text => createHash("sha256").update(text, "utf8").digest("hex");
  const nonce = await deriveMediaScanToken(secret, "nonce", jobId);
  const leaseToken = await deriveMediaScanToken(secret, "lease", jobId);
  const fixture = {
    jobId, mediaId, productId, objectKey: `products/${productId}/${mediaId}.pdf`, leaseToken,
    nonceHash: await sha256Hex(nonce), leaseHash: await sha256Hex(leaseToken),
    acceptedAt: new Date(Date.now() - 60_000).toISOString(),
    revokedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 300_000).toISOString(),
    running, revoked,
    consent: {
      notice_version: policy.records.privacyNotice.version,
      consent_version: policy.records.sellerConsent.version,
      notice_text_sha256: hash(policy.records.privacyNotice.draftFr),
      consent_text_sha256: hash(policy.records.sellerConsent.draftFr),
      ...consent
    }
  };
  const state = { selectCalls: 0, updateCalls: 0, jobStatus: "pending" };
  const execute = (sql, args, operation) => {
    state[operation === "first" ? "selectCalls" : "updateCalls"]++;
    const result = spawnSync("python3", ["-c", sqliteBridge], {
      encoding: "utf8", input: JSON.stringify({ schema, fixture, race, sql, args, operation }), maxBuffer: 1024 * 1024
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    if (operation === "run") state.jobStatus = output.jobStatus;
    return output;
  };
  const env = {
    DB: { prepare(sql) { let args = []; return {
      bind(...values) { args = values; return this; },
      async first() { return execute(sql, args, "first"); },
      async run() { return execute(sql, args, "run"); }
    }; } },
    MEDIA_SCAN_RUNNER_SECRET: secret,
    PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME: policy.target.bucket,
    PRIVATE_MEDIA_SCAN_B2_PREFIX: policy.target.prefix,
    PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles",
    PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED: "true",
    PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION: policy.records.privacyNotice.version,
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION: policy.records.sellerConsent.version,
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "synthetic-consent-reference",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "synthetic-review",
    PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "synthetic-owner"
  };
  for (const approval of policy.approvals) env[approval] = "true";
  const call = (body = {}) => onRequestPost({ policy, env, request: new Request(
    "https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-claim", {
      method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" }, body: JSON.stringify(body)
    }
  ) });
  return { state, call, leaseToken };
}

test("SQLite claim accepts only current versioned consent and exact text hashes", async () => {
  const { state, call } = await setup();
  const response = await call();
  assert.equal(response.status, 200, await response.clone().text());
  assert.equal(state.selectCalls, 1);
  assert.equal(state.updateCalls, 1);
  assert.equal(state.jobStatus, "running");
});

test("SQLite selection excludes old consent versions, changed texts and revoked evidence", async () => {
  for (const options of [
    { consent: { notice_version: "draft-1" } },
    { consent: { consent_version: "draft-1" } },
    { consent: { notice_text_sha256: "0".repeat(64) } },
    { consent: { consent_text_sha256: "0".repeat(64) } },
    { revoked: true }
  ]) {
    const { state, call } = await setup(options);
    const response = await call();
    assert.equal(response.status, 404, JSON.stringify(options));
    assert.equal(state.updateCalls, 0);
    assert.equal(state.jobStatus, "pending");
  }
});

test("SQLite atomic claim rechecks all consent evidence after selection to prevent races", async () => {
  for (const race of ["notice_version", "consent_version", "notice_text_sha256", "consent_text_sha256", "revoked"]) {
    const { state, call } = await setup({ race });
    const response = await call({ jobId });
    assert.equal(response.status, 409, race);
    assert.equal(state.selectCalls, 1);
    assert.equal(state.updateCalls, 1);
    assert.equal(state.jobStatus, "pending");
    const body = await response.json();
    assert.equal(body.nonce, undefined);
    assert.equal(body.leaseToken, undefined);
  }
});

test("lease probe requires running job and current consent without writes", async () => {
  for (const [options, status] of [[{},409],[{running:true},204],[{running:true,revoked:true},409],
    [{running:true,consent:{notice_version:"old"}},409]]) {
    const {state,call,leaseToken} = await setup(options);
    assert.equal((await call({jobId,checkLease:leaseToken})).status,status);
    assert.equal((await call({jobId,checkLease:"f".repeat(64)})).status,409);
    assert.equal((await call({checkLease:leaseToken})).status,400);
    assert.equal(state.updateCalls,0);
  }
});
