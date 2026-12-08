import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/ai-router.js";
import { onRequestPost as onRequestPostFeedback } from "../functions/api/admin/ai-router-feedback.js";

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

function makeEnv({ role = "admin", groq = true, gemini = false, geminiApproved = false,
  workersAI = false, coarena = false, coarenaDataApproved = false, coarenaFreeOnly = false, quotaExhausted = [] } = {}) {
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
  if (gemini) env.GEMINI_API_KEY = "test-gemini-key";
  if (geminiApproved) env.GEMINI_FREE_DATA_APPROVED = "true";
  if (coarena) env.COARENA_API_KEY = "test-coarena-key";
  if (coarenaDataApproved) env.COARENA_DATA_STORAGE_APPROVED = "true";
  if (coarenaFreeOnly) env.COARENA_FREE_ONLY_CONFIRMED = "true";
  if (workersAI) {
    env.AI = {
      async run(model, payload) {
        state.providerCalls.push({ provider: "workers_ai", model, payload });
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
  const env = makeEnv();
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "groq");
  assert.equal(payload.model, "qwen/qwen3.8-27b");
  assert.equal(payload.text, "Patch review result");
  assert.equal(env.state.audit.length, 1);
  assert.equal(JSON.stringify(env.state.audit).includes(validBody.messages[0].content), false);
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
  const env = makeEnv({ groq: false, gemini: true, geminiApproved: false });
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
  const env = makeEnv({ groq: true, gemini: true, geminiApproved: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "gemini");
  assert.equal(payload.fallback, true);
  assert.equal(payload.attemptedProviders[0].status, "unavailable");
  assert.equal(payload.text, "Gemini review result");
  assert.equal(env.state.audit.length, 2);
}));

test("router falls back to Workers AI when Groq has exhausted its app-level daily quota", async () => withFetch(async () => {
  throw new Error("Groq should be skipped by quota reservation");
}, async () => {
  const env = makeEnv({ groq: true, workersAI: true, quotaExhausted: ["groq"] });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "workers_ai");
  assert.equal(payload.model, "@cf/qwen/qwen3.8-27b");
  assert.equal(payload.fallback, true);
  assert.equal(payload.attemptedProviders[0].status, "daily_limit");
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

test("Coarena Claude provider stays disabled without storage and free-only opt-ins", async () => withFetch(async () => {
  throw new Error("Coarena must not be called");
}, async () => {
  const env = makeEnv({ groq: false, workersAI: false, coarena: true,
    coarenaDataApproved: false, coarenaFreeOnly: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 503);
  assert.equal(env.state.audit.length, 0);
}));

test("Coarena Claude fallback uses the live model catalogue and bounded OpenAI-compatible request", async () => withFetch(async (url, init = {}) => {
  if (url === "https://coarena.ai/api/v1/credits") {
    assert.equal(init.headers.Authorization, "Bearer test-coarena-key");
    return new Response(JSON.stringify({ plan: "free", auto_recharge: false }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  }
  if (url === "https://coarena.ai/api/v1/models") {
    assert.equal(init.headers?.Authorization, undefined);
    return new Response(JSON.stringify({ data: [{ id: "claude-fable-5-2" }] }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  }
  assert.equal(url, "https://coarena.ai/api/v1/chat/completions");
  assert.equal(init.headers.Authorization, "Bearer test-coarena-key");
  const payload = JSON.parse(init.body);
  assert.equal(payload.model, "claude-fable-5-2");
  assert.equal(payload.max_tokens, 1024);
  assert.equal(payload.store, false);
  return new Response(JSON.stringify({
    choices: [{ message: { content: "Coarena Claude response" } }],
    usage: { total_tokens: 25 }
  }), { status: 200, headers: { "content-type": "application/json", "x-coarena-request-id": "chatcmpl-test-coarena-123" } });
}, async () => {
  const env = makeEnv({ groq: false, gemini: false, workersAI: false,
    coarena: true, coarenaDataApproved: true, coarenaFreeOnly: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.provider, "coarena");
  assert.equal(payload.model, "claude-fable-5-2");
  assert.equal(payload.text, "Coarena Claude response");
  assert.equal(payload.requestId, "chatcmpl-test-coarena-123");
  assert.equal(env.state.audit.length, 1);
  assert.equal(JSON.stringify(env.state.audit).includes(validBody.messages[0].content), false);
}));

test("Coarena is skipped when Claude model is absent from its live model catalogue", async () => withFetch(async (url, init = {}) => {
  if (url === "https://coarena.ai/api/v1/credits") {
    return new Response(JSON.stringify({ plan: "free", auto_recharge: false }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  }
  assert.equal(url, "https://coarena.ai/api/v1/models");
  return new Response(JSON.stringify({ data: [{ id: "deepseek-v4-1-flash-1017" }] }), {
    status: 200, headers: { "content-type": "application/json" }
  });
}, async () => {
  const env = makeEnv({ groq: false, workersAI: false, coarena: true,
    coarenaDataApproved: true, coarenaFreeOnly: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 503);
  assert.equal(env.state.audit.length, 1);
}));


test("Coarena refuses any account that is not on the free plan or has auto-recharge enabled", async () => withFetch(async (url) => {
  if (url !== "https://coarena.ai/api/v1/credits") throw new Error("models/inference must not be called");
  return new Response(JSON.stringify({ plan: "credits", auto_recharge: true }), {
    status: 200, headers: { "content-type": "application/json" }
  });
}, async () => {
  const env = makeEnv({ groq: false, workersAI: false, coarena: true,
    coarenaDataApproved: true, coarenaFreeOnly: true });
  const response = await onRequestPost({ request: makeRequest(validBody), env });
  assert.equal(response.status, 503);
  assert.equal(env.state.audit.length, 1);
}));

test("Coarena reply feedback is admin-only and forwards only the rating and request id", async () => withFetch(async (url, init = {}) => {
  if (url !== "https://coarena.ai/api/v1/feedback") throw new Error("unexpected external request");
  assert.equal(init.method, "POST");
  assert.equal(init.headers.Authorization, "Bearer test-coarena-key");
  assert.deepEqual(JSON.parse(init.body), { request_id: "chatcmpl-test-coarena-123", rating: "up" });
  return new Response(JSON.stringify({ ok: true }), {
    status: 200, headers: { "content-type": "application/json" }
  });
}, async () => {
  const env = makeEnv({ coarena: true, coarenaDataApproved: true, coarenaFreeOnly: true });
  const response = await onRequestPostFeedback({
    request: makeRequest({ request_id: "chatcmpl-test-coarena-123", rating: "up" }), env
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
}));

test("Coarena reply feedback rejects non-admin accounts and malformed ratings", async () => withFetch(async () => {
  throw new Error("feedback provider must not be called");
}, async () => {
  const memberEnv = makeEnv({ role: "member", coarena: true, coarenaDataApproved: true, coarenaFreeOnly: true });
  const denied = await onRequestPostFeedback({
    request: makeRequest({ request_id: "chatcmpl-test-coarena-123", rating: "up" }), env: memberEnv
  });
  assert.equal(denied.status, 403);
  const adminEnv = makeEnv({ coarena: true, coarenaDataApproved: true, coarenaFreeOnly: true });
  const invalid = await onRequestPostFeedback({
    request: makeRequest({ request_id: "bad", rating: "excellent" }), env: adminEnv
  });
  assert.equal(invalid.status, 400);
}));
