import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/products/[id]/media.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const productId = "11111111-1111-4111-8111-111111111111";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "media-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function makeToken() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "media-test-key" });
  const claims = encode({ iss: "https://accounts.google.com", aud: clientId, sub: "seller-subject", email: "seller@example.test", email_verified: true, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 });
  const input = `${header}.${claims}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeEnv({ owner = true, status = "pending", count = 0, failBatch = false } = {}) {
  const writes = [];
  const objects = new Map();
  const DB = {
    writes,
    prepare(sql) {
      return { sql, args: [], bind(...args) { this.args = args; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("FROM users")) return { id: "seller-1", displayName: "Seller", role: "member", kycStatus: "not_started" };
          if (sql.includes("FROM products")) return owner ? { id: productId, status } : null;
          if (sql.includes("media_count")) return { media_count: count };
          return null;
        }
      };
    },
    async batch(statements) { if (failBatch) throw new Error("D1 unavailable"); writes.push(...statements); return statements.map(() => ({ meta: { changes: 1 } })); }
  };
  const MEDIA_BUCKET = {
    async put(key, value, options) { objects.set(key, { value, options }); },
    async delete(key) { objects.delete(key); }
  };
  return { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId, objects };
}

function pdfBytes() { return Uint8Array.from([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x37]); }
function makeRequest({ bytes = pdfBytes(), mime = "application/pdf", filename = "lesson.pdf", authorization = `Bearer ${makeToken()}`, contentLength = true } = {}) {
  const headers = { "Content-Type": mime, "X-File-Name": filename, authorization };
  if (contentLength) headers["Content-Length"] = String(bytes.byteLength);
  return new Request(`https://marketplace.test/api/products/${productId}/media`, { method: "POST", headers, body: bytes });
}
async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

test("private PDF upload stores object and pending metadata with audit event", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: makeRequest(), env, params: { id: productId } });
  assert.equal(response.status, 201);
  const payload = await response.json();
  assert.equal(payload.media.reviewStatus, "pending");
  assert.equal(env.objects.size, 1);
  assert.equal(env.DB.writes.length, 2);
  assert.match(env.DB.writes[0].sql, /INSERT INTO media_assets/);
  assert.match(env.DB.writes[1].sql, /seller_media_uploaded/);
  const stored = [...env.objects.values()][0];
  assert.equal(stored.options.httpMetadata.contentType, "application/pdf");
}));

test("upload rejects missing authentication before storage writes", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: makeRequest({ authorization: "" }), env, params: { id: productId } });
  assert.equal(response.status, 401);
  assert.equal(env.objects.size, 0);
}));

test("upload rejects mismatched file signature", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: makeRequest({ bytes: Uint8Array.from([1,2,3,4,5,6,7,8]) }), env, params: { id: productId } });
  assert.equal(response.status, 415);
  assert.equal(env.objects.size, 0);
}));

test("upload rejects unsupported MIME type and extension", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: makeRequest({ mime: "text/html", filename: "attack.html" }), env, params: { id: productId } });
  assert.equal(response.status, 415);
  assert.equal(env.objects.size, 0);
}));

test("upload is restricted to the product owner", async () => withKeys(async () => {
  const env = makeEnv({ owner: false });
  const response = await onRequestPost({ request: makeRequest(), env, params: { id: productId } });
  assert.equal(response.status, 404);
  assert.equal(env.objects.size, 0);
}));

test("upload rejects files after product approval", async () => withKeys(async () => {
  const env = makeEnv({ status: "approved" });
  const response = await onRequestPost({ request: makeRequest(), env, params: { id: productId } });
  assert.equal(response.status, 409);
  assert.equal(env.objects.size, 0);
}));

test("upload enforces the per-product media limit", async () => withKeys(async () => {
  const env = makeEnv({ count: 30 });
  const response = await onRequestPost({ request: makeRequest(), env, params: { id: productId } });
  assert.equal(response.status, 409);
  assert.equal(env.objects.size, 0);
}));

test("D1 failure deletes the staged private object", async () => withKeys(async () => {
  const env = makeEnv({ failBatch: true });
  const response = await onRequestPost({ request: makeRequest(), env, params: { id: productId } });
  assert.equal(response.status, 503);
  assert.equal(env.objects.size, 0);
}));

test("upload rejects a declared size above 25 MiB before reading the body", async () => withKeys(async () => {
  const env = makeEnv();
  const request = new Request(`https://marketplace.test/api/products/${productId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/pdf", "X-File-Name": "large.pdf", "Content-Length": String(25 * 1024 * 1024 + 1), authorization: `Bearer ${makeToken()}` },
    body: pdfBytes()
  });
  const response = await onRequestPost({ request, env, params: { id: productId } });
  assert.equal(response.status, 413);
  assert.equal(env.objects.size, 0);
}));
