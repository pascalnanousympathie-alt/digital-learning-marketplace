import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/media/[id]/inspect.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "inspect-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const mediaId = "22222222-2222-4222-8222-222222222222";
const sha256 = "a".repeat(64);

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "inspect-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "admin-subject",
    email: "admin@example.test", email_verified: true,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({
  role = "admin",
  reviewStatus = "pending",
  claimChanges = 1,
  scannerStatus = "clean",
  invalidScanner = false,
  scannerThrows = false,
  scannerResponsePayload = null,
  scannerChunked = false,
  scannerBytesScanned = 8,
  scannerScanComplete = true,
  scannerLimitsExceeded = false,
  omitScanComplete = false,
  omitLimitsExceeded = false
} = {}) {
  const state = {
    inspectionStatus: "pending",
    leaseToken: null,
    attempts: 0,
    audit: [],
    auditMetadata: null,
    inspectionAttestation: null,
    scannerCalls: 0,
    scannerResponseCanceled: false
  };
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
          if (sql.includes("FROM media_assets m") && sql.includes("JOIN media_inspections")) {
            return {
              id: mediaId,
              product_id: "11111111-1111-4111-8111-111111111111",
              private_object_key: `products/11111111-1111-4111-8111-111111111111/${mediaId}.pdf`,
              mime_type: "application/pdf",
              byte_size: 8,
              review_status: reviewStatus,
              inspection_id: "inspection-1",
              inspection_status: state.inspectionStatus
            };
          }
          return null;
        },
        async run() {
          if (sql.includes("SET lease_token = ?")) {
            if (claimChanges !== 1) return { meta: { changes: claimChanges } };
            state.leaseToken = args[0];
            state.attempts++;
            return { meta: { changes: 1 } };
          }
          if (sql.includes("SET status = 'error'")) {
            state.inspectionStatus = "error";
            state.leaseToken = null;
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 1 } };
        }
      };
    },
    async batch(statements) {
      state.inspectionStatus = statements[0].args?.[0] || scannerStatus;
      state.inspectionAttestation = {
        bytesScanned: statements[0].args?.[6],
        scanComplete: statements[0].args?.[7],
        limitsExceeded: statements[0].args?.[8]
      };
      state.leaseToken = null;
      state.audit.push(statements[1].args?.[2]);
      state.auditMetadata = JSON.parse(statements[1].args?.[4] || "{}");
      return [{ meta: { changes: 1 } }, { meta: { changes: 1 } }];
    }
  };
  const MEDIA_BUCKET = {
    async get(key) {
      assert.match(key, /^products\//);
      return { body: new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x37]) };
    }
  };
  const MEDIA_SCANNER = {
    async fetch(request) {
      state.scannerCalls++;
      assert.equal(request.url, "https://media-scanner.internal/scan");
      assert.equal(request.headers.get("content-type"), "application/pdf");
      assert.equal((await request.arrayBuffer()).byteLength, 8);
      if (scannerThrows) throw new Error("scanner unavailable");
      const result = invalidScanner
        ? { status: "clean", scannerName: "ClamAV" }
        : {
            status: scannerStatus,
            scannerName: "ClamAV",
            scannerVersion: "1.4.0",
            signatureDatabaseVersion: "2026-12-06",
            sha256,
            bytesScanned: scannerBytesScanned,
            scanComplete: scannerScanComplete,
            limitsExceeded: scannerLimitsExceeded
          };
      if (omitScanComplete) delete result.scanComplete;
      if (omitLimitsExceeded) delete result.limitsExceeded;
      const payload = scannerResponsePayload ?? JSON.stringify(result);
      if (scannerChunked) {
        const bytes = new TextEncoder().encode(payload);
        let offset = 0;
        const stream = new ReadableStream({
          pull(controller) {
            if (offset >= bytes.length) {
              controller.close();
              return;
            }
            const end = Math.min(offset + 1024, bytes.length);
            controller.enqueue(bytes.slice(offset, end));
            offset = end;
          },
          cancel() {
            state.scannerResponseCanceled = true;
          }
        });
        return new Response(stream, { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(payload, { status: 200, headers: { "content-type": "application/json" } });
    }
  };
  return { DB, MEDIA_BUCKET, MEDIA_SCANNER, GOOGLE_CLIENT_ID: clientId, state };
}

async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

function request() {
  return new Request("https://marketplace.test/api/admin/media/" + mediaId + "/inspect", {
    method: "POST",
    headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
    body: "{}"
  });
}

test("inspection is admin-only and fails closed when no scanner service is configured", async () => withKeys(async () => {
  const member = makeEnv({ role: "member" });
  assert.equal((await onRequestPost({ request: request(), env: member, params: { id: mediaId } })).status, 403);
  const noScanner = makeEnv();
  delete noScanner.MEDIA_SCANNER;
  const response = await onRequestPost({ request: request(), env: noScanner, params: { id: mediaId } });
  assert.equal(response.status, 503);
  assert.equal(noScanner.state.scannerCalls, 0);
}));

test("clean scanner result is durably recorded with scanner identity and audit", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 200, await response.clone().text());
  const body = await response.json();
  assert.equal(body.status, "clean");
  assert.equal(body.scanner, "ClamAV");
  assert.equal(body.bytesScanned, 8);
  assert.equal(body.scanComplete, true);
  assert.equal(body.limitsExceeded, false);
  assert.equal(env.state.inspectionStatus, "clean");
  assert.deepEqual(env.state.audit, ["media_content_inspected_clean"]);
  assert.equal(env.state.auditMetadata.scanComplete, true);
  assert.equal(env.state.auditMetadata.limitsExceeded, false);
  assert.deepEqual(env.state.inspectionAttestation, {
    bytesScanned: 8,
    scanComplete: 1,
    limitsExceeded: 0
  });
  assert.equal(env.state.attempts, 1);
}));

test("infected scanner result is recorded but never treated as clean", async () => withKeys(async () => {
  const env = makeEnv({ scannerStatus: "infected" });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "infected");
  assert.equal(env.state.inspectionStatus, "infected");
  assert.deepEqual(env.state.audit, ["media_content_inspected_infected"]);
}));

test("scanner cannot attest a full scan unless its byte count exactly matches the private object", async () => withKeys(async () => {
  for (const scannerBytesScanned of [7, 9, 0, "8", null]) {
    const env = makeEnv({ scannerBytesScanned });
    const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
    assert.equal(response.status, 503);
    assert.equal(env.state.inspectionStatus, "error");
    assert.deepEqual(env.state.audit, []);
  }
}));

test("scanner cannot attest clean when the scan is incomplete or any scan limit was exceeded", async () => withKeys(async () => {
  for (const options of [
    { scannerScanComplete: false },
    { omitScanComplete: true },
    { scannerLimitsExceeded: true },
    { omitLimitsExceeded: true }
  ]) {
    const env = makeEnv(options);
    const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
    assert.equal(response.status, 503);
    assert.equal(env.state.inspectionStatus, "error");
    assert.deepEqual(env.state.audit, []);
  }
}));

test("scanner failure and malformed results become error, never clean", async () => withKeys(async () => {
  for (const options of [{ scannerThrows: true }, { invalidScanner: true }]) {
    const env = makeEnv(options);
    const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
    assert.equal(response.status, 503);
    assert.equal(env.state.inspectionStatus, "error");
    assert.deepEqual(env.state.audit, []);
  }
}));

test("scanner JSON is read correctly across response stream chunks", async () => withKeys(async () => {
  const env = makeEnv({ scannerChunked: true });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 200, await response.clone().text());
  assert.equal((await response.json()).status, "clean");
  assert.equal(env.state.inspectionStatus, "clean");
}));

test("oversized chunked scanner responses are cancelled and fail closed", async () => withKeys(async () => {
  const payload = JSON.stringify({
    status: "clean",
    scannerName: "ClamAV",
    scannerVersion: "1.4.0",
    signatureDatabaseVersion: "2026-12-06",
    sha256,
    unexpected: "x".repeat(5000)
  });
  const env = makeEnv({ scannerResponsePayload: payload, scannerChunked: true });
  const response = await onRequestPost({ request: request(), env, params: { id: mediaId } });
  assert.equal(response.status, 503);
  assert.equal(env.state.inspectionStatus, "error");
  assert.equal(env.state.scannerResponseCanceled, true);
  assert.deepEqual(env.state.audit, []);
}));

test("already approved media and concurrent scan leases cannot be scanned", async () => withKeys(async () => {
  const approved = makeEnv({ reviewStatus: "approved" });
  assert.equal((await onRequestPost({ request: request(), env: approved, params: { id: mediaId } })).status, 404);
  const busy = makeEnv({ claimChanges: 0 });
  assert.equal((await onRequestPost({ request: request(), env: busy, params: { id: mediaId } })).status, 409);
  assert.equal(busy.state.scannerCalls, 0);
}));
