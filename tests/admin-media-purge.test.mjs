import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/media/[id]/purge.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "purge-request-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";
const objectKey = `products/${productId}/${mediaId}.pdf`;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "purge-request-key" });
  const claims = {
    iss: "https://accounts.google.com", aud: clientId, sub: "admin-subject",
    email: "admin@example.test", email_verified: true,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600
  };
  const input = header + "." + encode(claims);
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({ role = "admin", reviewStatus = "rejected", productStatus = "rejected", purgedAt = null, paid = false, objectKeyValue = objectKey, mimeType = "application/pdf", insertChanges = 1 } = {}) {
  const state = { batches: [], jobCreated: false, deleteCalls: 0 };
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
          if (sql.includes("FROM media_assets m") && sql.includes("JOIN products")) {
            return { id: mediaId, product_id: productId, private_object_key: objectKeyValue, mime_type: mimeType, review_status: reviewStatus, purged_at: purgedAt, product_status: productStatus };
          }
          if (sql.includes("FROM purchases")) return paid ? { id: "purchase-1" } : null;
          return null;
        },
        async run() { return { meta: { changes: 0 } }; }
      };
    },
    async batch(statements) {
      state.batches.push(statements);
      if (statements[0].sql.includes("INSERT OR IGNORE INTO media_purge_jobs")) {
        state.jobCreated = insertChanges === 1;
        return [{ meta: { changes: insertChanges } }, { meta: { changes: insertChanges } }];
      }
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  const MEDIA_BUCKET = { async delete() { state.deleteCalls++; } };
  return { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId, state };
}

async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

function request(body = { confirm: true, reason: "Contenu rejeté confirmé par admin" }) {
  return new Request("https://marketplace.test/api/admin/media/" + mediaId + "/purge", {
    method: "POST",
    headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("purge request is admin-only and requires explicit confirmation plus a reason", async () => withKeys(async () => {
  const member = makeEnv({ role: "member" });
  assert.equal((await onRequestPost({ request: request(), env: member, params: { id: mediaId } })).status, 403);
  const admin = makeEnv();
  assert.equal((await onRequestPost({ request: request({ confirm: false, reason: "reason valid" }), env: admin, params: { id: mediaId } })).status, 400);
  assert.equal((await onRequestPost({ request: request({ confirm: true, reason: "no" }), env: admin, params: { id: mediaId } })).status, 400);
  assert.equal(admin.state.batches.length, 0);
}));

test("only rejected media of rejected products with no paid entitlement can be queued", async () => withKeys(async () => {
  for (const options of [
    { reviewStatus: "pending" },
    { reviewStatus: "approved" },
    { productStatus: "pending" },
    { purgedAt: "2026-12-06T00:00:00Z" },
    { paid: true }
  ]) {
    const env = makeEnv(options);
    const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
    assert.equal(response.status, 409);
    assert.equal(env.state.jobCreated, false);
  }
}));

test("eligible rejected media creates a durable purge job but performs no deletion", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 202);
  const body = await response.json();
  assert.equal(body.status, "pending");
  assert.equal(body.deletionPerformed, false);
  assert.equal(env.state.jobCreated, true);
  assert.equal(env.state.deleteCalls, 0);
  assert.equal(env.state.batches[0].length, 2);
  assert.match(env.state.batches[0][0].sql, /INSERT OR IGNORE INTO media_purge_jobs/);
  assert.match(env.state.batches[0][1].sql, /rejected_media_purge_requested/);
}));

test("purge queue accepts current extensionless uploads and EPUB/MOBI object keys", async () => withKeys(async () => {
  const cases = [
    { mimeType: "application/pdf", objectKeyValue: `products/${productId}/${mediaId}` },
    { mimeType: "application/epub+zip", objectKeyValue: `products/${productId}/${mediaId}` },
    { mimeType: "application/x-mobipocket-ebook", objectKeyValue: `products/${productId}/${mediaId}` },
    { mimeType: "application/epub+zip", objectKeyValue: `products/${productId}/${mediaId}.epub` },
    { mimeType: "application/x-mobipocket-ebook", objectKeyValue: `products/${productId}/${mediaId}.mobi` }
  ];
  for (const options of cases) {
    const env = makeEnv(options);
    const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
    assert.equal(response.status, 202, JSON.stringify(options));
    assert.equal(env.state.jobCreated, true);
    assert.equal(env.state.deleteCalls, 0);
  }
}));

test("purge request rejects an object key with another media ID even when its shape is valid", async () => withKeys(async () => {
  const mismatched = makeEnv({ objectKeyValue: `products/${productId}/33333333-3333-4333-8333-333333333333.pdf` });
  const response = await onRequestPost({ request: request(), env: mismatched, params: { id: mediaId } });
  assert.equal(response.status, 409);
  assert.equal(mismatched.state.jobCreated, false);
}));

test("unsafe object key and duplicate purge request fail closed", async () => withKeys(async () => {
  const unsafe = makeEnv({ objectKeyValue: "../public/file.pdf" });
  assert.equal((await onRequestPost({ request: request(), env: unsafe, params: { id: mediaId } })).status, 409);
  const duplicate = makeEnv({ insertChanges: 0 });
  assert.equal((await onRequestPost({ request: request(), env: duplicate, params: { id: mediaId } })).status, 409);
  assert.equal(duplicate.state.deleteCalls, 0);
}));
