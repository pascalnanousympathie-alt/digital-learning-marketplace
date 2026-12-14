import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { registerHooks } from "node:module";
import { onRequestGet, onRequestPost } from "../functions/api/admin/operations.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = {
  ...publicKey.export({ format: "jwk" }),
  kid: "operations-agent-test-key",
  use: "sig",
  alg: "RS256"
};
const originalFetch = globalThis.fetch;

function makeToken() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", typ: "JWT", kid: "operations-agent-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: "operations-reviewer-subject",
    email: "operations-reviewer@example.test",
    email_verified: true,
    iat: now,
    exp: now + 3600
  });
  const input = `${header}.${claims}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeEnv({ role = "admin", agentStatus = 200 } = {}) {
  const calls = [];
  const DB = {
    prepare(sql) {
      return {
        sql,
        bind() { return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("FROM users")) {
            return {
              id: "operations-user-1",
              displayName: "Operations reviewer",
              role,
              kycStatus: "not_started"
            };
          }
          return null;
        }
      };
    }
  };
  const OPERATIONS_AGENT = {
    async fetch(request) {
      calls.push({
        method: request.method,
        url: request.url,
        body: request.body
      });
      const payload = request.method === "GET"
        ? { items: [{ id: "audit-1", status: "reachable" }] }
        : {
            id: "audit-2",
            status: "degraded",
            blockers: ["catalogue_empty"]
          };
      return Response.json(payload, { status: agentStatus });
    }
  };
  return {
    env: { DB, GOOGLE_CLIENT_ID: clientId, OPERATIONS_AGENT },
    calls
  };
}

function makeRequest(method, { token = makeToken(), body, contentType } = {}) {
  const headers = token ? { authorization: `Bearer ${token}` } : {};
  if (contentType) headers["content-type"] = contentType;
  return new Request("https://marketplace.test/api/admin/operations", {
    method,
    headers,
    ...(body === undefined ? {} : { body })
  });
}

async function withGoogleKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(String(url), "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public, max-age=60" }
    });
  };
  try {
    return await fn();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("unauthenticated GET is rejected before calling the Service Binding", async () => withGoogleKeys(async () => {
  const { env, calls } = makeEnv();
  const response = await onRequestGet({
    request: makeRequest("GET", { token: "" }),
    env
  });
  assert.equal(response.status, 401);
  assert.equal(calls.length, 0);
}));

test("a regular member cannot access the Operations Agent", async () => withGoogleKeys(async () => {
  const { env, calls } = makeEnv({ role: "member" });
  const response = await onRequestGet({
    request: makeRequest("GET"),
    env
  });
  assert.equal(response.status, 403);
  assert.equal(calls.length, 0);
}));

test("Admin GET retrieves only the fixed audit history path", async () => withGoogleKeys(async () => {
  const { env, calls } = makeEnv();
  const response = await onRequestGet({
    request: makeRequest("GET"),
    env
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    items: [{ id: "audit-1", status: "reachable" }]
  });
  assert.deepEqual(calls.map(call => ({
    method: call.method,
    url: call.url
  })), [{
    method: "GET",
    url: "https://operations-agent.internal/internal/runs"
  }]);
}));

test("Admin POST triggers only the fixed read-only Preview audit", async () => withGoogleKeys(async () => {
  const { env, calls } = makeEnv();
  const response = await onRequestPost({
    request: makeRequest("POST"),
    env
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    id: "audit-2",
    status: "degraded",
    blockers: ["catalogue_empty"]
  });
  assert.deepEqual(calls.map(call => ({
    method: call.method,
    url: call.url
  })), [{
    method: "POST",
    url: "https://operations-agent.internal/internal/readiness-audit"
  }]);
}));

test("Admin POST rejects caller-controlled parameters", async () => withGoogleKeys(async () => {
  const { env, calls } = makeEnv();
  const response = await onRequestPost({
    request: makeRequest("POST", {
      body: JSON.stringify({ url: "https://attacker.example", command: "DELETE" }),
      contentType: "application/json"
    }),
    env
  });
  assert.equal(response.status, 400);
  assert.equal(calls.length, 0);
}));

test("missing Service Binding fails closed after authorization", async () => withGoogleKeys(async () => {
  const response = await onRequestGet({
    request: makeRequest("GET"),
    env: { DB: makeEnv().env.DB, GOOGLE_CLIENT_ID: clientId }
  });
  assert.equal(response.status, 503);
}));

test("upstream failures do not expose Service Binding details", async () => withGoogleKeys(async () => {
  const { env } = makeEnv();
  env.OPERATIONS_AGENT.fetch = async () => {
    throw new Error("sensitive internal routing details");
  };
  const response = await onRequestGet({
    request: makeRequest("GET"),
    env
  });
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("sensitive internal routing details"));
}));

test("Admin requests cross the actual Worker route boundary before reaching its Durable Object", async () => withGoogleKeys(async () => {
  // Node supplies only the runtime base class; the actual Worker router is imported unchanged.
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "cloudflare:workers") {
        return { url: "data:text/javascript,export class DurableObject {}", shortCircuit: true };
      }
      return nextResolve(specifier, context);
    }
  });
  let worker;
  try {
    ({ default: worker } = await import("../ops-agent/src/index.js"));
  } finally {
    hooks.deregister();
  }

  const durableCalls = [];
  const history = { items: [{ id: "audit-contract-1", status: "degraded" }] };
  const audit = { id: "audit-contract-2", status: "degraded" };
  const workerEnv = {
    AGENT_MODE: "preview",
    APP_PREVIEW_ORIGIN: "https://scan-mainline-preview.academie-numerique-preview.pages.dev",
    OPERATIONS_AGENT: {
      idFromName(name) {
        assert.equal(name, "preview-singleton");
        return "preview-object-id";
      },
      get(id) {
        assert.equal(id, "preview-object-id");
        return {
          async fetch(request) {
            const path = new URL(request.url).pathname;
            durableCalls.push({ method: request.method, path });
            if (request.method === "GET" && path === "/runs") return Response.json(history);
            if (request.method === "POST" && path === "/readiness-audit") return Response.json(audit);
            return Response.json({ error: "Unexpected Durable Object route." }, { status: 404 });
          }
        };
      }
    }
  };
  const { env } = makeEnv();
  env.OPERATIONS_AGENT.fetch = request => worker.fetch(request, workerEnv);

  const historyResponse = await onRequestGet({ request: makeRequest("GET"), env });
  assert.equal(historyResponse.status, 200);
  assert.deepEqual(await historyResponse.json(), history);
  const auditResponse = await onRequestPost({ request: makeRequest("POST"), env });
  assert.equal(auditResponse.status, 200);
  assert.deepEqual(await auditResponse.json(), audit);
  assert.deepEqual(durableCalls, [
    { method: "GET", path: "/runs" },
    { method: "POST", path: "/readiness-audit" }
  ]);
}));
