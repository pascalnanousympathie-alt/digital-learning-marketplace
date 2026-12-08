import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/moderation.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "moderation-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function makeToken() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "moderation-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: "moderator-subject",
    email: "moderator@example.test",
    email_verified: true,
    name: "Moderator",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeDb(role = "moderator", eventChanges = 1, hasUninspectedMedia = true, failInspectionQuery = false, mediaCount = 1) {
  const batches = [];
  const queries = [];
  return {
    batches,
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        bind() {
          return {
            sql,
            run: async () => ({ meta: { changes: 1 } }),
            first: async () => {
              if (sql.includes("FROM media_assets m") && sql.includes("media_inspections")) {
                if (failInspectionQuery) throw new Error("Simulated inspection audit query failure");
                return { media_count: mediaCount, uninspected_media_id: hasUninspectedMedia ? "media-123" : null };
              }
              return { id: "reviewer-1", displayName: "Moderator", role, kycStatus: "not_started" };
            }
          };
        }
      };
    },
    async batch(statements) {
      batches.push(statements);
      return [
        { meta: { changes: 1 } },
        { meta: { changes: 2 } },
        { meta: { changes: eventChanges } }
      ];
    }
  };
}

async function withGoogleKeys(callback) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      status: 200,
      headers: { "cache-control": "public, max-age=300" }
    });
  };
  try { return await callback(); }
  finally { globalThis.fetch = originalFetch; }
}

function makeRequest(decision, reason = "") {
  return new Request("https://marketplace.test/api/admin/moderation", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      authorization: "Bearer " + makeToken()
    },
    body: JSON.stringify({ productId: "product-123", decision, reason })
  });
}

test("moderator decision updates product and media in an atomic D1 batch", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb("moderator", 1, false);
    const response = await onRequestPost({
      request: makeRequest("approved"),
      env: { DB, GOOGLE_CLIENT_ID: clientId }
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).status, "approved");
    assert.equal(DB.batches.length, 1);
    assert.equal(DB.batches[0].length, 3);
    assert.match(DB.batches[0][0].sql, /UPDATE products/);
    assert.match(DB.batches[0][1].sql, /UPDATE media_assets/);
    assert.match(DB.batches[0][2].sql, /INSERT INTO moderation_events/);
  });
});

test("moderator cannot approve a product that has no uploaded media", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb("moderator", 1, false, false, 0);
    const response = await onRequestPost({
      request: makeRequest("approved"),
      env: { DB, GOOGLE_CLIENT_ID: clientId }
    });
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /au moins un fichier/i);
    assert.equal(DB.batches.length, 0);
    const inspectionQuery = DB.queries.find(sql => sql.includes("FROM media_assets m") && sql.includes("media_inspections"));
    assert.ok(inspectionQuery);
    assert.match(inspectionQuery, /media_count/);
  });
});

test("moderator cannot approve media until every file has a durable clean inspection record", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb("moderator", 1, true);
    const response = await onRequestPost({
      request: makeRequest("approved"),
      env: { DB, GOOGLE_CLIENT_ID: clientId }
    });
    assert.equal(response.status, 409);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.match((await response.json()).error, /inspection de sécurité/i);
    assert.equal(DB.batches.length, 0);
    const inspectionQuery = DB.queries.find(sql => sql.includes("FROM media_assets m") && sql.includes("media_inspections"));
    assert.ok(inspectionQuery);
    assert.match(inspectionQuery, /bytes_scanned/);
    assert.match(inspectionQuery, /scan_complete/);
    assert.match(inspectionQuery, /limits_exceeded/);
    assert.match(inspectionQuery, /scanner_name IS NULL/);
    assert.match(inspectionQuery, /length\(trim\(i\.scanner_name\)\)/);
    assert.match(inspectionQuery, /scanner_version IS NULL/);
    assert.match(inspectionQuery, /signature_database_version IS NULL/);
    assert.match(inspectionQuery, /length\(trim\(i\.signature_database_version\)\)/);
    assert.match(inspectionQuery, /sha256 GLOB/);
    assert.match(inspectionQuery, /bytes_scanned <= 0/);
  });
});

test("approval fails closed when the inspection state cannot be checked", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb("admin", 1, false, true);
    const response = await onRequestPost({
      request: makeRequest("approved"),
      env: { DB, GOOGLE_CLIENT_ID: clientId }
    });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(DB.batches.length, 0);
  });
});

test("moderator cannot reject a product without a reason", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb();
    const response = await onRequestPost({
      request: makeRequest("rejected", " "),
      env: { DB, GOOGLE_CLIENT_ID: clientId }
    });
    assert.equal(response.status, 400);
    assert.equal(DB.batches.length, 0);
  });
});

test("a stale moderation decision is reported as a conflict", async () => {
  await withGoogleKeys(async () => {
    const DB = makeDb("admin", 0, false);
    const response = await onRequestPost({
      request: makeRequest("approved"),
      env: { DB, GOOGLE_CLIENT_ID: clientId }
    });
    assert.equal(response.status, 409);
  });
});
