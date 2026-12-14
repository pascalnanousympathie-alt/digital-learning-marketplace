import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet as sourceReadPurchasedMedia } from "../functions/api/purchases/[id]/media/[mediaId].js";

import { compiledPurchaseHandler } from "./helpers/compiled-purchase-handler.mjs";
const onRequestGet = compiledPurchaseHandler(sourceReadPurchasedMedia);

const clientId = "marketplace-test.apps.googleusercontent.com";
const purchaseId = "33333333-3333-4333-8333-333333333333";
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "buyer-media-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "buyer-media-key" });
  const claims = encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "buyer-subject",
    email: "buyer@example.test", email_verified: true,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({ media, entitled = true } = {}) {
  const reads = [];
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        sql,
        bind(...values) { args = values; return this; },
        async run() { return { meta: { changes: 0 } }; },
        async first() {
          if (sql.includes("FROM users")) {
            return { id: "buyer-1", displayName: "Buyer", role: "member", kycStatus: "not_started" };
          }
          if (sql.includes("FROM purchases p")) return entitled ? media : null;
          return null;
        }
      };
    }
  };
  const MEDIA_BUCKET = {
    async get(key) {
      reads.push(key);
      return { body: new Response("ebook-data").body, size: 10 };
    }
  };
  return { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID: clientId, reads };
}

function request() {
  return new Request(`https://marketplace.test/api/purchases/${purchaseId}/media/${mediaId}`, {
    headers: { authorization: `Bearer ${token()}` }
  });
}

async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public, max-age=300" }
    });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

test("paid buyers receive EPUB and MOBI only as opaque download attachments", async () => withKeys(async () => {
  const cases = [
    { mimeType: "application/epub+zip", suffix: ".epub", filename: "guide.epub" },
    { mimeType: "application/x-mobipocket-ebook", suffix: ".mobi", filename: "guide.mobi" }
  ];
  for (const item of cases) {
    for (const extension of ["", item.suffix]) {
      const key = `products/${productId}/${mediaId}${extension}`;
      const env = makeEnv({
        media: {
          productId, objectKey: key, filename: item.filename,
          mimeType: item.mimeType, byteSize: 10
        }
      });
      const response = await onRequestGet({
        request: request(),
        env,
        params: { id: purchaseId, mediaId }
      });
      assert.equal(response.status, 200, key);
      assert.equal(response.headers.get("content-type"), "application/octet-stream");
      assert.match(response.headers.get("content-disposition"), /^attachment;/);
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      assert.equal(await response.text(), "ebook-data");
      assert.deepEqual(env.reads, [key]);
    }
  }
}));

test("unpaid or foreign purchases never read the private ebook object", async () => withKeys(async () => {
  const env = makeEnv({
    entitled: false,
    media: {
      productId,
      objectKey: `products/${productId}/${mediaId}`,
      filename: "guide.epub",
      mimeType: "application/epub+zip",
      byteSize: 10
    }
  });
  const response = await onRequestGet({
    request: request(),
    env,
    params: { id: purchaseId, mediaId }
  });
  assert.equal(response.status, 404);
  assert.deepEqual(env.reads, []);
}));
