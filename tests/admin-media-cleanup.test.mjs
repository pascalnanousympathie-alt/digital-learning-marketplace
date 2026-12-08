import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/media/cleanup.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "cleanup-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const productId = "11111111-1111-4111-8111-111111111111";
const mediaId = "22222222-2222-4222-8222-222222222222";
const objectKey = `products/${productId}/${mediaId}.pdf`;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "cleanup-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "admin-subject",
    email: "admin@example.test", email_verified: true,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({ role = "admin", objectExists = false, referenced = false, abortFails = false, claimChanges = 1, objectKeyValue = objectKey, mimeType = "application/pdf" } = {}) {
  const state = {
    upload: { id: "upload-row", product_id: productId, media_id: mediaId, object_key: objectKeyValue, mime_type: mimeType, upload_id: "multipart-id", cleanup_attempts: 0 },
    actions: [], deleted: false, cleanupState: null, leaseToken: null, aborts: 0
  };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        sql,
        bind(...values) { args = values; this.args = values; return this; },
        async run() {
          if (sql.includes("INSERT INTO users")) return { meta: { changes: 0 } };
          if (sql.includes("SET cleanup_state = 'claimed'")) {
            if (claimChanges !== 1) return { meta: { changes: claimChanges } };
            state.cleanupState = "claimed";
            state.leaseToken = args[0];
            state.upload.cleanup_attempts++;
            return { meta: { changes: 1 } };
          }
          if (sql.includes("SET cleanup_state = 'orphan_review'")) {
            state.cleanupState = "orphan_review";
            state.leaseToken = null;
            return { meta: { changes: 1 } };
          }
          if (sql.includes("SET cleanup_state = 'retry'")) {
            state.cleanupState = "retry";
            state.leaseToken = null;
            return { meta: { changes: 1 } };
          }
          if (sql.includes("DELETE FROM media_multipart_uploads")) {
            state.deleted = true;
            return { meta: { changes: 1 } };
          }
          if (sql.includes("INSERT INTO audit_log")) {
            state.actions.push(args[2]);
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("SELECT id, display_name AS displayName")) {
            return { id: "admin-1", displayName: "Admin", role, kycStatus: "not_started" };
          }
          if (sql.includes("FROM media_assets")) return referenced ? { id: mediaId } : null;
          if (sql.includes("SELECT id, product_id, media_id, object_key, upload_id, mime_type, cleanup_attempts")) {
            return state.cleanupState === "claimed" && args[1] === state.leaseToken ? state.upload : null;
          }
          if (sql.includes("FROM media_assets")) return referenced ? { id: mediaId } : null;
          return null;
        },
        async all() {
          if (sql.includes("FROM media_multipart_uploads")) return { results: [state.upload] };
          return { results: [] };
        }
      };
    },
    async batch(statements) {
      for (const statement of statements) {
        if (statement.sql.includes("DELETE FROM media_multipart_uploads")) state.deleted = true;
        if (statement.sql.includes("SET cleanup_state = 'orphan_review'")) { state.cleanupState = "orphan_review"; state.leaseToken = null; }
        if (statement.sql.includes("INSERT INTO audit_log")) state.actions.push(statement.args[2]);
      }
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  const MEDIA_BUCKET = {
    resumeMultipartUpload(key, uploadId) {
      assert.equal(key, objectKey);
      assert.equal(uploadId, "multipart-id");
      return { async abort() { state.aborts++; if (abortFails) throw new Error("private storage unavailable"); } };
    },
    async get(key) { assert.equal(key, objectKey); return objectExists ? { body: null } : null; }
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
  return new Request("https://marketplace.test/api/admin/media/cleanup", {
    method: "POST",
    headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("only D1 admin can run bounded multipart cleanup", async () => withKeys(async () => {
  const member = makeEnv({ role: "member" });
  const denied = await onRequestPost({ request: request(), env: member });
  assert.equal(denied.status, 403);
  assert.equal(member.state.aborts, 0);

  const admin = makeEnv();
  const invalid = await onRequestPost({ request: request({ limit: 21 }), env: admin });
  assert.equal(invalid.status, 400);
  assert.equal(admin.state.aborts, 0);
}));

test("expired multipart with no final object is aborted and its D1 reference is removed", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: request({ inactivityHours: 24, limit: 5 }), env });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true, inactivityHours: 24, examined: 1, removed: 1,
    retainedReferenced: 0, orphanReview: 0, retry: 0, skipped: 0
  });
  assert.equal(env.state.aborts, 1);
  assert.equal(env.state.deleted, true);
  assert.deepEqual(env.state.actions, ["seller_media_multipart_cleaned"]);
}));

test("a completed but unreferenced object is retained for manual orphan review", async () => withKeys(async () => {
  const env = makeEnv({ objectExists: true, referenced: false });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).orphanReview, 1);
  assert.equal(env.state.deleted, false);
  assert.equal(env.state.cleanupState, "orphan_review");
  assert.deepEqual(env.state.actions, ["seller_media_multipart_orphan_review"]);
}));

test("an object already referenced by a media asset is never deleted", async () => withKeys(async () => {
  const env = makeEnv({ objectExists: true, referenced: true });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).retainedReferenced, 1);
  assert.equal(env.state.deleted, true);
  assert.deepEqual(env.state.actions, ["seller_media_multipart_reconciled_referenced"]);
}));

test("a missing object still referenced by a media row is retained for review", async () => withKeys(async () => {
  const env = makeEnv({ objectExists: false, referenced: true });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).orphanReview, 1);
  assert.equal(env.state.deleted, false);
  assert.equal(env.state.cleanupState, "orphan_review");
}));

test("storage failures preserve a retryable D1 row and clear the lease", async () => withKeys(async () => {
  const env = makeEnv({ abortFails: true });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).retry, 1);
  assert.equal(env.state.deleted, false);
  assert.equal(env.state.cleanupState, "retry");
  assert.equal(env.state.leaseToken, null);
}));

test("a concurrent cleanup claim skips the row without touching storage", async () => withKeys(async () => {
  const env = makeEnv({ claimChanges: 0 });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).skipped, 1);
  assert.equal(env.state.aborts, 0);
}));

test("cleanup holds a multipart reference whose key is bound to a different media ID", async () => withKeys(async () => {
  const mismatched = makeEnv({ objectKeyValue: `products/${productId}/33333333-3333-4333-8333-333333333333.pdf` });
  const response = await onRequestPost({ request: request(), env: mismatched });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).orphanReview, 1);
  assert.equal(mismatched.state.aborts, 0);
  assert.equal(mismatched.state.deleted, false);
  assert.equal(mismatched.state.cleanupState, "orphan_review");
}));

test("cleanup fails closed when the migration or private storage is unavailable", async () => withKeys(async () => {
  const noBucket = makeEnv();
  delete noBucket.MEDIA_BUCKET;
  assert.equal((await onRequestPost({ request: request(), env: noBucket })).status, 503);

  const noDb = await onRequestPost({ request: request(), env: { GOOGLE_CLIENT_ID: clientId } });
  assert.equal(noDb.status, 503);
}));
