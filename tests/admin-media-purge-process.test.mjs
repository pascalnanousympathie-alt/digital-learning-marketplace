import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/media/purge/process.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "purge-process-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";
const objectKey = `products/${productId}/${mediaId}.pdf`;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "purge-process-key" });
  const claims = {
    iss: "https://accounts.google.com", aud: clientId, sub: "admin-subject",
    email: "admin@example.test", email_verified: true,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600
  };
  const input = header + "." + encode(claims);
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({ role = "admin", eligible = true, deleteFails = false, claimChanges = 1, validKey = true, objectKeyValue = null, mimeType = "application/pdf" } = {}) {
  const job = { id: "job-1", media_id: mediaId, product_id: productId, object_key: objectKeyValue || (validKey ? objectKey : "../bad/key"), attempts: 0 };
  const state = { jobStatus: "pending", leaseToken: null, attempts: 0, mediaPurgedAt: null, deleteCalls: 0, audits: [] };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        sql,
        bind(...values) { args = values; this.args = values; return this; },
        async all() {
          if (sql.includes("FROM media_purge_jobs")) return { results: [job] };
          return { results: [] };
        },
        async first() {
          if (sql.includes("SELECT id, display_name AS displayName")) {
            return { id: "admin-1", displayName: "Admin", role, kycStatus: "not_started" };
          }
          if (sql.includes("SELECT id, media_id, product_id, object_key, attempts") && sql.includes("lease_token")) {
            return state.jobStatus === "claimed" && args[1] === state.leaseToken ? job : null;
          }
          if (sql.includes("FROM media_assets m") && sql.includes("JOIN products")) return eligible ? { id: mediaId, mime_type: mimeType } : null;
          return null;
        },
        async run() {
          if (sql.includes("SET status = 'claimed'")) {
            if (claimChanges !== 1) return { meta: { changes: claimChanges } };
            state.jobStatus = "claimed";
            state.leaseToken = args[0];
            state.attempts++;
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 1 } };
        }
      };
    },
    async batch(statements) {
      for (const statement of statements) {
        if (statement.sql.includes("SET status = ?")) {
          state.jobStatus = statement.args[0];
          state.leaseToken = null;
        }
        if (statement.sql.includes("UPDATE media_assets")) state.mediaPurgedAt = statement.args[0];
        if (statement.sql.includes("SET status = 'deleted'")) {
          state.jobStatus = "deleted";
          state.leaseToken = null;
        }
        if (statement.sql.includes("INSERT INTO audit_log")) state.audits.push(statement.args[2] || "purge_completed");
      }
      return statements.map(statement => ({
        meta: { changes: statement.sql.includes("UPDATE media_assets") && !eligible ? 0 : 1 }
      }));
    }
  };
  const MEDIA_BUCKET = {
    async delete(key) {
      assert.equal(key, job.object_key);
      state.deleteCalls++;
      if (deleteFails) throw new Error("B2 unavailable");
    }
  };
  return { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId, state };
}

async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

function request(body = {}) {
  return new Request("https://marketplace.test/api/admin/media/purge/process", {
    method: "POST",
    headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("purge processor is admin-only and bounded", async () => withKeys(async () => {
  const member = makeEnv({ role: "member" });
  assert.equal((await onRequestPost({ request: request(), env: member })).status, 403);
  const admin = makeEnv();
  assert.equal((await onRequestPost({ request: request({ limit: 11 }), env: admin })).status, 400);
  assert.equal(admin.state.deleteCalls, 0);
}));

test("eligible purge job deletes the private object and atomically marks metadata purged", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, examined: 1, deleted: 1, held: 0, retry: 0, skipped: 0 });
  assert.equal(env.state.deleteCalls, 1);
  assert.equal(env.state.jobStatus, "deleted");
  assert.ok(env.state.mediaPurgedAt);
  assert.equal(env.state.leaseToken, null);
}));

test("purge processor deletes extensionless and EPUB/MOBI private object keys", async () => withKeys(async () => {
  const cases = [
    { mimeType: "application/pdf", objectKeyValue: `products/${productId}/${mediaId}` },
    { mimeType: "application/epub+zip", objectKeyValue: `products/${productId}/${mediaId}` },
    { mimeType: "application/x-mobipocket-ebook", objectKeyValue: `products/${productId}/${mediaId}` },
    { mimeType: "application/epub+zip", objectKeyValue: `products/${productId}/${mediaId}.epub` },
    { mimeType: "application/x-mobipocket-ebook", objectKeyValue: `products/${productId}/${mediaId}.mobi` }
  ];
  for (const options of cases) {
    const env = makeEnv(options);
    const response = await onRequestPost({ request: request(), env });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).deleted, 1, JSON.stringify(options));
    assert.equal(env.state.deleteCalls, 1);
    assert.equal(env.state.jobStatus, "deleted");
  }
}));

test("a job that no longer has rejected/no-entitlement eligibility is held without deletion", async () => withKeys(async () => {
  const env = makeEnv({ eligible: false });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).held, 1);
  assert.equal(env.state.deleteCalls, 0);
  assert.equal(env.state.jobStatus, "orphan_review");
}));

test("storage failure keeps a retryable job and does not mark media purged", async () => withKeys(async () => {
  const env = makeEnv({ deleteFails: true });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).retry, 1);
  assert.equal(env.state.deleteCalls, 1);
  assert.equal(env.state.jobStatus, "retry");
  assert.equal(env.state.mediaPurgedAt, null);
}));

test("concurrent claim skips and invalid private references are held", async () => withKeys(async () => {
  const busy = makeEnv({ claimChanges: 0 });
  assert.equal((await onRequestPost({ request: request(), env: busy })).status, 200);
  assert.equal(busy.state.deleteCalls, 0);
  assert.equal(busy.state.jobStatus, "pending");

  const invalid = makeEnv({ validKey: false });
  const response = await onRequestPost({ request: request(), env: invalid });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).held, 1);
  assert.equal(invalid.state.deleteCalls, 0);
  assert.equal(invalid.state.jobStatus, "orphan_review");

  const mismatched = makeEnv({ objectKeyValue: `products/${productId}/33333333-3333-4333-8333-333333333333.pdf` });
  const mismatchResponse = await onRequestPost({ request: request(), env: mismatched });
  assert.equal(mismatchResponse.status, 200);
  assert.equal((await mismatchResponse.json()).held, 1);
  assert.equal(mismatched.state.deleteCalls, 0);
  assert.equal(mismatched.state.jobStatus, "orphan_review");
}));
