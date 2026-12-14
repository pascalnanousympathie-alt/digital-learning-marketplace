import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet as sourceListPurchases } from "../functions/api/me/purchases.js";
import { onRequestGet as sourceReadPurchasedMedia } from "../functions/api/purchases/[id]/media/[mediaId].js";

import { compiledPurchaseHandler } from "./helpers/compiled-purchase-handler.mjs";
const listPurchases = compiledPurchaseHandler(sourceListPurchases);
const readPurchasedMedia = compiledPurchaseHandler(sourceReadPurchasedMedia);

const clientId = "marketplace-test.apps.googleusercontent.com";
const purchaseId = "11111111-1111-4111-8111-111111111111";
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "33333333-3333-4333-8333-333333333333";
const privateObjectKey = `products/${productId}/${mediaId}.pdf`;
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "library-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
function makeToken() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const input = `${encode({ alg: "RS256", typ: "JWT", kid: "library-key" })}.${encode({ iss: "https://accounts.google.com", aud: clientId, sub: "buyer-subject", email: "buyer@example.test", email_verified: true, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+3600 })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}
async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try { await fn(); } finally { globalThis.fetch = originalFetch; }
}
function request(path, auth = true) {
  return new Request(`https://marketplace.test${path}`, { headers: auth ? { authorization: `Bearer ${makeToken()}` } : {} });
}
function makeDb({ rows = [], media = null } = {}) {
  const sqls = [];
  return { sqls, prepare(sql) { sqls.push(sql); return { sql, args: [], bind(...args) { this.args = args; return this; }, async run() { return { meta: { changes: 1 } }; }, async all() { return { results: rows }; }, async first() {
    if (sql.includes("FROM users")) return { id: "buyer-1", displayName: "Buyer", role: "member", kycStatus: "not_started" };
    if (sql.includes("FROM purchases p")) return media;
    return null;
  } }; } };
}

test("member library lists only paid purchase rows and groups files by purchase", () => withKeys(async () => {
  const DB = makeDb({ rows: [
    { purchaseId, productId: "product-1", paidAt: "2026-12-01", title: "Formation A", description: "Cours", category: "Business", mediaId, mediaType: "pdf", filename: "cours.pdf", mimeType: "application/pdf", byteSize: 1024 },
    { purchaseId, productId: "product-1", paidAt: "2026-12-01", title: "Formation A", description: "Cours", category: "Business", mediaId: "33333333-3333-4333-8333-333333333333", mediaType: "video", filename: "cours.mp4", mimeType: "video/mp4", byteSize: 2048 }
  ] });
  const response = await listPurchases({ request: request("/api/me/purchases"), env: { DB, GOOGLE_CLIENT_ID: clientId } });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.items.length, 1);
  assert.equal(body.items[0].media.length, 2);
  const listQuery = DB.sqls.find(sql => sql.includes("FROM purchases p"));
  assert.match(listQuery, /p\.status = 'paid'/);
  assert.match(listQuery, /m\.review_status = 'approved'/);
}));

test("purchase library requires authentication", () => withKeys(async () => {
  const response = await listPurchases({ request: request("/api/me/purchases", false), env: { DB: makeDb(), GOOGLE_CLIENT_ID: clientId } });
  assert.equal(response.status, 401);
}));

test("buyer can stream a paid approved PDF inline", () => withKeys(async () => {
  const DB = makeDb({ media: { productId, objectKey: privateObjectKey, filename: "cours.pdf", mimeType: "application/pdf", byteSize: 13 } });
  const MEDIA_BUCKET = { async get(key) { assert.equal(key, privateObjectKey); return { body: new Response("%PDF-1.7 test").body, size: 13 }; } };
  const response = await readPurchasedMedia({ request: request(`/api/purchases/${purchaseId}/media/${mediaId}`), env: { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId }, params: { id: purchaseId, mediaId } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.match(response.headers.get("content-disposition"), /^inline;/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(await response.text(), "%PDF-1.7 test");
}));

test("paid buyer can request attachment download", () => withKeys(async () => {
  const DB = makeDb({ media: { productId, objectKey: privateObjectKey, filename: "cours.pdf", mimeType: "application/pdf", byteSize: 3 } });
  const MEDIA_BUCKET = { async get() { return { body: new Response("pdf").body, size: 3 }; } };
  const response = await readPurchasedMedia({ request: request(`/api/purchases/${purchaseId}/media/${mediaId}?download=1`), env: { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId }, params: { id: purchaseId, mediaId } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-disposition"), /^attachment;/);
}));

test("paid buyer receives unknown approved formats only as octet-stream attachments", () => withKeys(async () => {
  const key = `products/${productId}/${mediaId}`;
  const DB = makeDb({ media: { productId, objectKey:key, filename:"archive.zip", mimeType:"application/zip", byteSize:4 } });
  const MEDIA_BUCKET = { async get(value) { assert.equal(value,key); return { body:new Response("PK\\x03\\x04").body, size:4 }; } };
  const response = await readPurchasedMedia({ request:request(`/api/purchases/${purchaseId}/media/${mediaId}`), env:{ DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID:clientId }, params:{ id:purchaseId, mediaId } });
  assert.equal(response.status,200);
  assert.equal(response.headers.get("content-type"),"application/octet-stream");
  assert.match(response.headers.get("content-disposition"),/^attachment;/);
}));
test("buyer download rejects an object key not bound to product and media IDs", () => withKeys(async () => {
  const DB = makeDb({ media: { productId, objectKey: "products/another-product/another-media.pdf", filename: "cours.pdf", mimeType: "application/pdf", byteSize: 13 } });
  const MEDIA_BUCKET = { async get() { assert.fail("mismatched object key must not be fetched"); } };
  const response = await readPurchasedMedia({ request: request(`/api/purchases/${purchaseId}/media/${mediaId}`), env: { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId }, params: { id: purchaseId, mediaId } });
  assert.equal(response.status, 415);
}));

test("buyer download rejects an object whose size differs from the approved media metadata", () => withKeys(async () => {
  const DB = makeDb({ media: { productId, objectKey: privateObjectKey, filename: "cours.pdf", mimeType: "application/pdf", byteSize: 13 } });
  const MEDIA_BUCKET = { async get() { return { body: new Response("wrong-size").body, size: 10 }; } };
  const response = await readPurchasedMedia({ request: request(`/api/purchases/${purchaseId}/media/${mediaId}`), env: { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId }, params: { id: purchaseId, mediaId } });
  assert.equal(response.status, 409);
}));

test("unpaid, refunded, wrong-owner or unapproved media is not streamed", () => withKeys(async () => {
  const DB = makeDb({ media: null });
  const MEDIA_BUCKET = { async get() { assert.fail("private object must not be read"); } };
  const response = await readPurchasedMedia({ request: request(`/api/purchases/${purchaseId}/media/${mediaId}`), env: { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId }, params: { id: purchaseId, mediaId } });
  assert.equal(response.status, 404);
  const accessQuery = DB.sqls.find(sql => sql.includes("FROM purchases p"));
  assert.match(accessQuery, /p\.buyer_user_id = \?/);
  assert.match(accessQuery, /p\.status = 'paid'/);
  assert.match(accessQuery, /pr\.status = 'approved'/);
  assert.match(accessQuery, /m\.review_status = 'approved'/);
}));

test("unauthorized purchase lookup does not disclose private storage configuration", () => withKeys(async () => {
  const DB = makeDb({ media: null });
  const response = await readPurchasedMedia({
    request: request(`/api/purchases/${purchaseId}/media/${mediaId}`),
    env: { DB, GOOGLE_CLIENT_ID: clientId },
    params: { id: purchaseId, mediaId }
  });
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.match((await response.json()).error, /introuvable|non payé|non autorisé/i);
  assert.ok(DB.sqls.some(sql => sql.includes("FROM purchases p")));
}));

test("invalid IDs and unsafe file metadata are rejected", () => withKeys(async () => {
  const badId = await readPurchasedMedia({ request: request("/api/purchases/no/media/no"), env: { DB: makeDb(), MEDIA_BUCKET: {}, GOOGLE_CLIENT_ID: clientId }, params: { id: "no", mediaId: "no" } });
  assert.equal(badId.status, 400);
  assert.equal(badId.headers.get("cache-control"), "no-store");
  assert.equal(badId.headers.get("x-content-type-options"), "nosniff");
  const DB = makeDb({ media: { productId, objectKey: `products/${productId}/${mediaId}.html`, filename: "file.html", mimeType: "text/html", byteSize: 3 } });
  const response = await readPurchasedMedia({ request: request(`/api/purchases/${purchaseId}/media/${mediaId}`), env: { DB, MEDIA_BUCKET: { async get() { assert.fail("unsafe object must not be read"); } }, GOOGLE_CLIENT_ID: clientId }, params: { id: purchaseId, mediaId } });
  assert.equal(response.status, 415);
}));


test("private download rechecks the exact entitlement after storage returns and cancels on denial", () => withKeys(async () => {
  const media = {productId,objectKey:privateObjectKey,filename:"cours.pdf",mimeType:"application/pdf",byteSize:3};
  for (const [label,after,expected] of [
    ["revoked",null,404],
    ["metadata changed",{...media,filename:"other.pdf"},409],
    ["object changed",{...media,objectKey:"products/"+productId+"/"+mediaId},409],
    ["database error",new Error("synthetic D1 failure"),503]
  ]) {
    let reads=0,cancelled=0,storageReads=0;
    const DB=makeDb({media});
    const prepare=DB.prepare.bind(DB);
    DB.prepare=sql=>{
      const stmt=prepare(sql);
      if(sql.includes("FROM purchases p")){
        stmt.first=async()=>{
          reads++;
          if(reads===1)return media;
          if(after instanceof Error)throw after;
          return after;
        };
      }
      return stmt;
    };
    const MEDIA_BUCKET={async get(key){
      storageReads++;assert.equal(key,privateObjectKey);
      return {size:3,body:new ReadableStream({
        start(controller){controller.enqueue(new Uint8Array([1,2,3]));},
        cancel(){cancelled++;}
      })};
    }};
    const r=await readPurchasedMedia({request:request("/api/purchases/"+purchaseId+"/media/"+mediaId),
      env:{DB,MEDIA_BUCKET,GOOGLE_CLIENT_ID:clientId},params:{id:purchaseId,mediaId}});
    assert.equal(r.status,expected,label);
    assert.equal(r.headers.get("cache-control"),"no-store");
    assert.equal(r.headers.get("content-disposition"),null);
    assert.match(r.headers.get("content-type"),/^application\/json/);
    assert.equal(reads,2,label);assert.equal(storageReads,1,label);assert.equal(cancelled,1,label);
  }
}));
