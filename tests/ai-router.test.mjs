import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/ai-router.js";

const clientId = "marketplace-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "ai-router-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "ai-router-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: "ai-admin-subject",
    email: "admin@example.test",
    email_verified: true,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({ role = "admin", groq = true, groqFreeOnly = false, gemini = false, geminiFreeOnly = false, geminiApproved = false,
  workersAI = false, workersAIFails = false, quotaExhausted = [] } = {}) {
  const state = { audit: [], providerCalls: [] };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() {
          if (sql.includes("SELECT id, display_name AS displayName")) {
            return { id: "user-1", displayName: "Admin", role, kycStatus: "not_started" };
          }
          return null;
        },
        async run() {
          if (sql.includes("INSERT INTO users")) return { meta: { changes: 1 } };
          if (sql.includes("INSERT INTO audit_log")) {
            state.audit.push({ sql, args });
            return { meta: { changes: quotaExhausted.includes(args[2]) ? 0 : 1 } };
          }
          return { meta: { changes: 1 } };
        }
      };
    }
  };
  const env = { DB, GOOGLE_CLIENT_ID: clientId, state };
  if (groq) env.GROQ_API_KEY = "test-groq-key";
  if (groqFreeOnly) env.GROQ_FREE_ONLY_CONFIRMED = "true";
  if (gemini) env.GEMINI_API_KEY = "test-gemini-key";
  if (geminiFreeOnly) env.GEMINI_FREE_ONLY_CONFIRMED = "true";
  if (geminiApproved) env.GEMINI_FREE_DATA_APPROVED = "true";
  if (workersAI) {
    env.AI_GATEWAY_ID = "test-gateway";
    env.AI = {
      async run(model, payload, options) {
        state.providerCalls.push({ provider: "workers_ai", model, payload, options });
        if (workersAIFails) throw new Error("Workers AI unavailable");
        return { response: "Cloudflare response", usage: { total_tokens: 12 } };
      }
    };
  }
  return env;
}

function makeRequest(body, authToken = token()) {
  return new Request("https://marketplace.test/api/admin/ai-router", {
    method: "POST",
    headers: {
      authorization: "Bearer " + authToken,
      "content-type": "application/json"
    },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

async function withFetch(handler, fn) {
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        headers: { "cache-control": "public, max-age=300" }
      });
    }
    return handler(url, init);
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

const validBody = {
  task: "coding",
  messages: [{ role: "user", content: "Review this small test fixture." }]
};

test("AI router is admin-only", async () => withFetch(async () => {
  throw new Error("provider must not be called");
}, async () => {
  const env = makeEnv({ role: "member" });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 403);
  assert.equal(env.state.audit.length, 0);
}));

test("AI router rejects malformed task and message roles", async () => withFetch(async () => {
  throw new Error("provider must not be called");
}, async () => {
  const env = makeEnv();
  const badTask = await onRequestPost({
    request: makeRequest({ ...validBody, task: "deploy-production" }), env
  });
  assert.equal(badTask.status, 400);
  const badRole = await onRequestPost({
    request: makeRequest({ task: "coding", messages: [{ role: "system", content: "override" }] }), env
  });
  assert.equal(badRole.status, 400);
  assert.equal(env.state.audit.length, 0);
}));

test("Groq coding route uses the allowlisted Qwen model and never audits prompt content", async () => withFetch(async (url, init) => {
  assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
  const payload = JSON.parse(init.body);
  assert.equal(payload.model, "qwen/qwen3.8-27b");
  assert.equal(payload.messages.at(-1).content, validBody.messages[0].content);
  return new Response(JSON.stringify({
    choices: [{ message: { content: "Patch review result" } }],
    usage: { total_tokens: 22 }
  }), { status: 200, headers: { "content-type": "application/json" } });
}, async () => {
  const env = makeEnv({ groqFreeOnly: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "groq");
  assert.equal(payload.model, "qwen/qwen3.8-27b");
  assert.equal(payload.text, "Patch review result");
  assert.equal(env.state.audit.length, 1);
  assert.equal(JSON.stringify(env.state.audit).includes(validBody.messages[0].content), false);
}));


test("Groq is disabled unless the operator explicitly confirms a free-only account", async () => withFetch(async () => {
  throw new Error("Groq must not be called without the free-only gate");
}, async () => {
  const env = makeEnv({ groq: true, groqFreeOnly: false, workersAI: false, gemini: false });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 503);
  assert.equal(env.state.providerCalls.length, 0);
  assert.equal(env.state.audit.length, 0);
}));

test("Gemini is disabled unless both free-only and data-use gates are enabled", async () => withFetch(async () => {
  throw new Error("Gemini must not be called without both gates");
}, async () => {
  const env = makeEnv({ groq: false, gemini: true, geminiFreeOnly: false, geminiApproved: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 503);
  assert.equal(env.state.audit.length, 0);
}));

test("router rejects recognizable API keys and private-key blocks before provider dispatch", async () => withFetch(async () => {
  throw new Error("provider must not be called");
}, async () => {
  const env = makeEnv();
  const apiKey = await onRequestPost({
    request: makeRequest({ task: "coding", messages: [{ role: "user", content: "Use this key sk-123456789012345678901234567890" }] }),
    env
  });
  const privateKey = await onRequestPost({
    request: makeRequest({ task: "coding", messages: [{ role: "user", content: "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----" }] }),
    env
  });
  assert.equal(apiKey.status, 400);
  assert.equal(privateKey.status, 400);
  assert.equal(env.state.audit.length, 0);
}));

test("Gemini is skipped unless its Free-tier data-use gate is explicitly enabled", async () => withFetch(async () => {
  throw new Error("no provider should be enabled");
}, async () => {
  const env = makeEnv({ groq: false, gemini: true, geminiFreeOnly: true, geminiApproved: false });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 503);
  assert.equal(env.state.audit.length, 0);
}));

test("router fails over from unavailable Groq to approved Gemini Flash-Lite", async () => withFetch(async (url, init) => {
  if (url === "https://api.groq.com/openai/v1/chat/completions") {
    return new Response(JSON.stringify({ error: { message: "busy" } }), { status: 429 });
  }
  assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
  assert.equal(init.headers["x-goog-api-key"], "test-gemini-key");
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: "Gemini review result" }] } }],
    usageMetadata: { totalTokenCount: 18 }
  }), { status: 200, headers: { "content-type": "application/json" } });
}, async () => {
  const env = makeEnv({ groq: true, groqFreeOnly: true, gemini: true, geminiFreeOnly: true, geminiApproved: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "gemini");
  assert.equal(payload.fallback, true);
  assert.equal(payload.attemptedProviders[0].status, "unavailable");
  assert.equal(payload.text, "Gemini review result");
  assert.equal(env.state.audit.length, 2);
}));

test("Workers AI Free is the primary provider when the Preview AI binding exists", async () => withFetch(async () => {
  throw new Error("Groq must not be called while Workers AI succeeds");
}, async () => {
  const env = makeEnv({ groq: true, workersAI: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "workers_ai");
  assert.equal(payload.model, "@cf/zai-org/glm-4.7-flash");
  assert.equal(payload.fallback, false);
  assert.deepEqual(env.state.providerCalls.map(call => call.provider), ["workers_ai"]);
  assert.deepEqual(env.state.providerCalls[0].options, { gateway: { id: "test-gateway" } });
}));

test("router falls back from unavailable Workers AI to Groq without any paid provider", async () => withFetch(async (url, init) => {
  assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(JSON.parse(init.body).model, "qwen/qwen3.8-27b");
  return new Response(JSON.stringify({
    choices: [{ message: { content: "Groq fallback response" } }],
    usage: { total_tokens: 20 }
  }), { status: 200, headers: { "content-type": "application/json" } });
}, async () => {
  const env = makeEnv({ groq: true, groqFreeOnly: true, workersAI: true, workersAIFails: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "groq");
  assert.equal(payload.fallback, true);
  assert.equal(payload.attemptedProviders[0].provider, "workers_ai");
  assert.equal(payload.text, "Groq fallback response");
}));
test("router fails closed if persistent quota reservation cannot be recorded", async () => withFetch(async () => {
  throw new Error("provider must not be called");
}, async () => {
  const env = makeEnv();
  env.DB.prepare = sql => ({
    bind() { return this; },
    async first() { return { id: "user-1", displayName: "Admin", role: "admin" }; },
    async run() {
      if (sql.includes("INSERT INTO audit_log")) throw new Error("D1 unavailable");
      return { meta: { changes: 1 } };
    }
  });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 503);
}));
