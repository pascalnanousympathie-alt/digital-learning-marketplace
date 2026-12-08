import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/products.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "seller-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function makeToken() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "seller-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: "seller-subject",
    email: "seller@example.test",
    email_verified: true,
    name: "Seller Test",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeDb(completedPurchases = 1, role = "member") {
  const writes = [];
  const queries = [];
  return {
    writes,
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        sql,
        args: [],
        bind(...args) { this.args = args; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("FROM users")) {
            return { id: "seller-1", displayName: "Seller Test", role, kycStatus: "not_started" };
          }
          if (sql.includes("completed_count")) return { completed_count: completedPurchases };
          return null;
        }
      };
    },
    async batch(statements) {
      writes.push(...statements);
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
}

async function withGoogleKeys(callback) {
  globalThis.fetch = async (url, options = {}) => {
    if (url === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { "cache-control": "public, max-age=300" }
      });
    }
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.equal(new URLSearchParams(options.body).get("secret"), "turnstile-test-secret");
    assert.equal(new URLSearchParams(options.body).get("response"), "turnstile-test-token");
    return new Response(JSON.stringify({ success:true, hostname:"marketplace.test", action:"seller_submission" }));
  };
  try { return await callback(); }
  finally { globalThis.fetch = originalFetch; }
}

function request(body, authorization = "Bearer " + makeToken()) {
  return new Request("https://marketplace.test/api/products", {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization, "x-turnstile-token":"turnstile-test-token" },
    body: JSON.stringify(body)
  });
}

const validProduct = {
  title: "Formation marketing digital",
  description: "Un parcours pratique pour apprendre les bases du marketing numérique.",
  category: "Business",
  priceMga: 15000
};

test("seller submission requires a paid approved course with at least one approved video", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb(1);
    const response = await onRequestPost({
      request: request(validProduct),
      env: { DB, GOOGLE_CLIENT_ID: clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
    });
    assert.equal(response.status, 201);
    const payload = await response.json();
    assert.equal(payload.product.status, "pending");
    assert.equal(DB.writes.length, 2);
    assert.match(DB.writes[0].sql, /INSERT INTO products/);
    assert.match(DB.writes[1].sql, /INSERT INTO audit_log/);
    const eligibilitySql = DB.queries.find(sql => sql.includes("completed_count"));
    assert.match(eligibilitySql, /FROM purchases p/);
    assert.match(eligibilitySql, /JOIN products pr/);
    assert.match(eligibilitySql, /pr.status = 'approved'/);
    assert.match(eligibilitySql, /JOIN media_assets m/);
    assert.match(eligibilitySql, /m.review_status = 'approved'/);
    assert.match(eligibilitySql, /m.media_type = 'video'/);
    assert.match(eligibilitySql, /p.status = 'paid'/);
    assert.ok(eligibilitySql.includes("COUNT(DISTINCT p.id)"));
  });
});

test("admin can bootstrap the first formation without a purchase but it stays pending and is audit tagged", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb(0, "admin");
    const response = await onRequestPost({
      request: request(validProduct),
      env: { DB, GOOGLE_CLIENT_ID: clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
    });
    assert.equal(response.status, 201);
    const payload = await response.json();
    assert.equal(payload.product.status, "pending");
    assert.equal(DB.writes.length, 2);
    assert.match(DB.writes[0].sql, /'pending'/);
    assert.equal(DB.writes[1].args[2], "admin_bootstrap_product_created");
    const auditMetadata = JSON.parse(DB.writes[1].args[4]);
    assert.deepEqual(auditMetadata, {
      status: "pending",
      submissionType: "admin_bootstrap"
    });
    assert.equal(DB.queries.some(sql => sql.includes("completed_count")), false);
  });
});

test("seller submission is rejected without a completed paid purchase", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb(0);
    const response = await onRequestPost({
      request: request(validProduct),
      env: { DB, GOOGLE_CLIENT_ID: clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
    });
    assert.equal(response.status, 403);
    assert.equal(DB.writes.length, 0);
  });
});

test("a paid ebook/document pack without an approved course video does not grant seller eligibility", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb(0);
    const response = await onRequestPost({
      request: request(validProduct),
      env: { DB, GOOGLE_CLIENT_ID: clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
    });
    assert.equal(response.status, 403);
    assert.equal(DB.writes.length, 0);
    const eligibilitySql = DB.queries.find(sql => sql.includes("completed_count"));
    assert.match(eligibilitySql, /m.media_type = 'video'/);
    assert.match(eligibilitySql, /m.review_status = 'approved'/);
  });
});

test("seller submission rejects invalid input before writing product data", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb(1);
    const response = await onRequestPost({
      request: request({ ...validProduct, priceMga: -1 }),
      env: { DB, GOOGLE_CLIENT_ID: clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
    });
    assert.equal(response.status, 400);
    assert.equal(DB.writes.length, 0);
  });
});

test("seller submission fails closed when no bearer identity token is supplied", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb(1);
    const response = await onRequestPost({
      request: request(validProduct, ""),
      env: { DB, GOOGLE_CLIENT_ID: clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
    });
    assert.equal(response.status, 401);
    assert.equal(DB.writes.length, 0);
  });
});
