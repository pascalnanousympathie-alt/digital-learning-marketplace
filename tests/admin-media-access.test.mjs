import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/admin/media/[id].js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";
const privateObjectKey = `products/${productId}/${mediaId}.pdf`;
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "admin-media-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function makeToken() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "admin-media-key" });
  const claims = encode({ iss: "https://accounts.google.com", aud: clientId, sub: "reviewer-subject", email: "reviewer@example.test", email_verified: true, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 });
  const input = `${header}.${claims}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeEnv({ role = "moderator", media = { id: mediaId, productId, objectKey: privateObjectKey, mimeType: "application/pdf", byteSize: 13 }, object = true, objectSize = 13 } = {}) {
  const reads = [];
  const DB = {
    prepare(sql) { return { sql, args: [], bind(...args) { this.args = args; return this; }, async run() { return { meta: { changes: 1 } }; }, async first() {
      if (sql.includes("FROM users")) return { id: "reviewer-1", displayName: "Reviewer", role, kycStatus: "not_started" };
      if (sql.includes("FROM media_assets")) { reads.push(this.args); return media; }
      return null;
    } }; }
  };
  const MEDIA_BUCKET = { async get(key) { reads.push(key); return object ? { body: new Response("%PDF-1.7 test").body, size: objectSize } : null; } };
  return { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId, reads };
}

function makeRequest(authorization = `Bearer ${makeToken()}`) {
  return new Request(`https://marketplace.test/api/admin/media/${mediaId}`, { headers: { authorization } });
}
async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

test("moderator can stream pending private PDF without receiving its object key", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestGet({ request: makeRequest(), env, params: { id: mediaId } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.match(response.headers.get("content-disposition"), /review-.*\.pdf/);
  assert.equal(await response.text(), "%PDF-1.7 test");
  assert.ok(env.reads.includes(privateObjectKey));
}));

test("moderator can download unknown private formats only as opaque attachments", async () => withKeys(async () => {
  const key = `products/${productId}/${mediaId}`;
  const env = makeEnv({ media:{ id:mediaId, productId, objectKey:key, mimeType:"application/zip", byteSize:13 } });
  const response = await onRequestGet({ request:makeRequest(), env, params:{ id:mediaId } });
  assert.equal(response.status,200);
  assert.equal(response.headers.get("content-type"),"application/octet-stream");
  assert.match(response.headers.get("content-disposition"),/^attachment;/);
}));
test("media access requires authentication", async () => withKeys(async () => {
  const response = await onRequestGet({ request: makeRequest(""), env: makeEnv(), params: { id: mediaId } });
  assert.equal(response.status, 401);
}));

test("ordinary members cannot read private media", async () => withKeys(async () => {
  const env = makeEnv({ role: "member" });
  const response = await onRequestGet({ request: makeRequest(), env, params: { id: mediaId } });
  assert.equal(response.status, 403);
  assert.equal(env.reads.length, 0);
}));

test("missing media is not streamed", async () => withKeys(async () => {
  const env = makeEnv({ media: null });
  const response = await onRequestGet({ request: makeRequest(), env, params: { id: mediaId } });
  assert.equal(response.status, 404);
}));

test("missing R2 object returns not found", async () => withKeys(async () => {
  const response = await onRequestGet({ request: makeRequest(), env: makeEnv({ object: false }), params: { id: mediaId } });
  assert.equal(response.status, 404);
}));

test("unsafe MIME metadata is rejected before object retrieval", async () => withKeys(async () => {
  const env = makeEnv({ media: { id: mediaId, productId, objectKey: `products/${productId}/${mediaId}.html`, mimeType: "text/html", byteSize: 13 } });
  const response = await onRequestGet({ request: makeRequest(), env, params: { id: mediaId } });
  assert.equal(response.status, 415);
  assert.equal(env.reads.length, 1);
}));

test("review preview rejects an object key that is not bound to the media and product IDs", async () => withKeys(async () => {
  const env = makeEnv({ media: { id: mediaId, productId, objectKey: "products/other-product/other-media.pdf", mimeType: "application/pdf", byteSize: 13 } });
  const response = await onRequestGet({ request: makeRequest(), env, params: { id: mediaId } });
  assert.equal(response.status, 415);
  assert.equal(env.reads.length, 1);
}));

test("review preview rejects a B2 object whose size differs from D1 metadata", async () => withKeys(async () => {
  const env = makeEnv({ objectSize: 12 });
  const response = await onRequestGet({ request: makeRequest(), env, params: { id: mediaId } });
  assert.equal(response.status, 409);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(env.reads.includes(privateObjectKey), true);
}));

test("only pending media can be opened for review", async () => withKeys(async () => {
  const env = makeEnv({ media: null });
  const response = await onRequestGet({ request: makeRequest(), env, params: { id: mediaId } });
  assert.equal(response.status, 404);
}));
