import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost as aiRouter } from "../functions/api/admin/ai-router.js";
import { onRequestPost as checkout } from "../functions/api/checkout.js";
import { onRequestPost as cryptoConfirm } from "../functions/api/crypto/confirm.js";
import { onRequestPost as sellerSubmit } from "../functions/api/products.js";
import { onRequestPost as moderation } from "../functions/api/admin/moderation.js";
import { onRequestPost as purchaseReverse } from "../functions/api/admin/purchases/[id]/reverse.js";
import { onRequestPost as mediaMultipart } from "../functions/api/products/[id]/media.js";
import { onRequestPost as mediaPurge } from "../functions/api/admin/media/[id]/purge.js";
import { onRequestPost as mediaCleanup } from "../functions/api/admin/media/cleanup.js";
import { onRequestPost as mediaPurgeProcess } from "../functions/api/admin/media/purge/process.js";
import { readBoundedJson } from "../functions/_shared/http.js";

const clientId = "bounded-json-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "bounded-json-test", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const productId = "11111111-1111-4111-8111-111111111111";

function token(role = "member") {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = encode({ alg:"RS256", typ:"JWT", kid:"bounded-json-test" }) + "." +
    encode({ iss:"https://accounts.google.com", aud:clientId, sub:"bounded-" + role,
      email:role + "@example.test", email_verified:true, iat:now, exp:now + 3600 });
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeDb(role = "member") {
  const state = { businessWrites:[], batches:[] };
  const DB = {
    state,
    prepare(sql) {
      return {
        sql,
        bind() { return this; },
        async first() {
          if (sql.includes("FROM users")) return { id:"user-1", displayName:"Test User", role, kycStatus:"not_started" };
          if (sql.includes("FROM products")) return { id:productId, status:"pending" };
          return null;
        },
        async run() {
          if (!sql.includes("INSERT INTO users")) state.businessWrites.push(sql);
          return { meta:{ changes:1 } };
        },
        async all() { return { results:[] }; }
      };
    },
    async batch(statements) {
      state.batches.push(statements);
      state.businessWrites.push(...statements.map(item => item.sql));
      return statements.map(() => ({ meta:{ changes:1 } }));
    }
  };
  return DB;
}

function oversizedRequest(url, maxBytes, role = "member", extraHeaders = {}) {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(maxBytes + 1));
      controller.close();
    }
  });
  return new Request(url, {
    method:"POST",
    headers:{
      authorization:"Bearer " + token(role),
      "content-type":"application/json",
      ...extraHeaders
    },
    body,
    duplex:"half"
  });
}

async function withProviders(fn) {
  globalThis.fetch = async (input, options = {}) => {
    const url = String(input);
    if (url === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys:[jwk] }), { headers:{ "cache-control":"public, max-age=300" } });
    }
    if (url === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      const payload = new URLSearchParams(options.body);
      assert.equal(payload.get("secret"), "turnstile-test-secret");
      assert.equal(payload.get("response"), "turnstile-test-token");
      return new Response(JSON.stringify({ success:true, hostname:"marketplace.test", action:"seller_submission" }));
    }
    throw new Error("Unexpected external fetch: " + url);
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

test("AI router cancels oversized chunked JSON before quota reservation or provider dispatch", async () => withProviders(async () => {
  const DB = makeDb("admin");
  const response = await aiRouter({
    request:oversizedRequest("https://marketplace.test/api/admin/ai-router", 24 * 1024, "admin"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("checkout cancels oversized chunked JSON before any order or payment row", async () => withProviders(async () => {
  const DB = makeDb();
  const response = await checkout({
    request:oversizedRequest("https://marketplace.test/api/checkout", 4096, "member", { "idempotency-key":"bounded-checkout-001" }),
    env:{ DB, GOOGLE_CLIENT_ID:clientId, BSC_CHECKOUT_ENABLED:"true", BSC_LIVE_PAYMENTS_APPROVED:"true" }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("crypto confirmation cancels oversized chunked JSON before payment verification or ledger writes", async () => withProviders(async () => {
  const DB = makeDb();
  const response = await cryptoConfirm({
    request:oversizedRequest("https://marketplace.test/api/crypto/confirm", 4096, "member"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId, BSC_CHECKOUT_ENABLED:"true", BSC_LIVE_PAYMENTS_APPROVED:"true" }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("seller submission cancels oversized chunked JSON after challenge verification and before product writes", async () => withProviders(async () => {
  const DB = makeDb();
  const response = await sellerSubmit({
    request:oversizedRequest("https://marketplace.test/api/products", 16_384, "member", { "x-turnstile-token":"turnstile-test-token" }),
    env:{ DB, GOOGLE_CLIENT_ID:clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("moderation decisions cancel oversized chunked JSON before D1 batch writes", async () => withProviders(async () => {
  const DB = makeDb("admin");
  const response = await moderation({
    request:oversizedRequest("https://marketplace.test/api/admin/moderation", 8192, "admin"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("purchase reversal cancels oversized chunked JSON before D1 settlement writes", async () => withProviders(async () => {
  const DB = makeDb("admin");
  const response = await purchaseReverse({
    request:oversizedRequest("https://marketplace.test/api/admin/purchases/" + productId + "/reverse", 4096, "admin"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId },
    params:{ id:productId }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("multipart upload metadata cancels oversized chunked JSON before storage or D1 writes", async () => {
  const DB = makeDb();
  const response = await mediaMultipart({
    request:oversizedRequest("https://marketplace.test/api/products/" + productId + "/media", 4096, "member"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId, MEDIA_BUCKET:{} },
    params:{ id:productId }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
});

test("rejected-media purge cancels oversized streamed JSON before checking or enqueueing a deletion", async () => withProviders(async () => {
  const DB = makeDb("admin");
  const response = await mediaPurge({
    request:oversizedRequest("https://marketplace.test/api/admin/media/" + productId + "/purge", 4096, "admin"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId },
    params:{ id:productId }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("multipart cleanup cancels oversized streamed JSON before storage reconciliation", async () => withProviders(async () => {
  const DB = makeDb("admin");
  const response = await mediaCleanup({
    request:oversizedRequest("https://marketplace.test/api/admin/media/cleanup", 2048, "admin"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId, MEDIA_BUCKET:{} }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("rejected-media purge processing cancels oversized streamed JSON before object deletion", async () => withProviders(async () => {
  const DB = makeDb("admin");
  const response = await mediaPurgeProcess({
    request:oversizedRequest("https://marketplace.test/api/admin/media/purge/process", 2048, "admin"),
    env:{ DB, GOOGLE_CLIENT_ID:clientId, MEDIA_BUCKET:{} }
  });
  assert.equal(response.status, 413);
  assert.equal(DB.state.batches.length, 0);
  assert.equal(DB.state.businessWrites.length, 0);
}));

test("bounded JSON reader preserves an allowed empty-body default", async () => {
  const response = new Request("https://marketplace.test/api/admin/media/cleanup", { method:"POST" });
  const result = await readBoundedJson(response, 2048, { allowEmpty:true, emptyValue:{} });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {});
});
