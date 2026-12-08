import test from "node:test";
import assert from "node:assert/strict";
import { verifyTurnstile, TurnstileConfigurationError, TurnstileProviderError, TurnstileTokenError } from "../functions/_shared/turnstile.js";

const request = token => new Request("https://preview.academie-numerique-preview.pages.dev/api/me", {
  headers: { "x-turnstile-token": token }
});
const env = {
  TURNSTILE_SECRET_KEY: "test-secret",
  TURNSTILE_ALLOWED_HOSTNAME: "academie-numerique-preview.pages.dev"
};
function fetchResult(payload, ok = true) {
  return async (url, options) => {
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.equal(options.method, "POST");
    assert.equal(new URLSearchParams(options.body).get("secret"), "test-secret");
    return new Response(JSON.stringify(payload), { status: ok ? 200 : 503 });
  };
}

test("accepts a valid token for the exact Pages hostname and expected action", async () => {
  assert.equal(await verifyTurnstile(request("valid-token"), env, {
    expectedAction: "login",
    fetchImpl: fetchResult({ success:true, hostname:"preview.academie-numerique-preview.pages.dev", action:"login" })
  }), true);
});

test("accepts a valid token for a generated Pages preview subdomain", async () => {
  assert.equal(await verifyTurnstile(request("valid-token"), env, {
    expectedAction: "login",
    fetchImpl: fetchResult({ success:true, hostname:"245b1f00.academie-numerique-preview.pages.dev", action:"login" })
  }), true);
});

test("rejects a missing token before calling Siteverify", async () => {
  await assert.rejects(verifyTurnstile(request(""), env, {
    fetchImpl: async () => { throw new Error("must not call provider"); }
  }), TurnstileTokenError);
});

test("fails closed when the encrypted secret is absent", async () => {
  await assert.rejects(verifyTurnstile(request("valid-token"), {}, {
    fetchImpl: fetchResult({ success:true, hostname:"preview.academie-numerique-preview.pages.dev", action:"login" })
  }), TurnstileConfigurationError);
});

test("rejects a failed or replayed Siteverify token", async () => {
  await assert.rejects(verifyTurnstile(request("bad-token"), env, {
    fetchImpl: fetchResult({ success:false, "error-codes":["invalid-input-response"] })
  }), TurnstileTokenError);
});

test("rejects a token minted for another hostname", async () => {
  await assert.rejects(verifyTurnstile(request("valid-token"), env, {
    expectedAction:"login",
    fetchImpl:fetchResult({ success:true, hostname:"evil.example", action:"login" })
  }), TurnstileTokenError);
});

test("rejects a token minted for another action", async () => {
  await assert.rejects(verifyTurnstile(request("valid-token"), env, {
    expectedAction:"seller_submission",
    fetchImpl:fetchResult({ success:true, hostname:"preview.academie-numerique-preview.pages.dev", action:"login" })
  }), TurnstileTokenError);
});

test("rejects oversized tokens before contacting Siteverify", async () => {
  await assert.rejects(verifyTurnstile(request("x".repeat(2049)), env, {
    fetchImpl: async () => { throw new Error("must not call provider"); }
  }), TurnstileTokenError);
});

test("rejects lookalike hostnames outside the configured Pages subdomain", async () => {
  await assert.rejects(verifyTurnstile(
    new Request("https://notacademie-numerique-preview.pages.dev/api/me", { headers: { "x-turnstile-token": "valid-token" } }),
    env,
    { fetchImpl: fetchResult({ success:true, hostname:"notacademie-numerique-preview.pages.dev", action:"login" }) }
  ), TurnstileTokenError);
});

test("fails closed when Cloudflare Siteverify is unavailable", async () => {
  await assert.rejects(verifyTurnstile(request("valid-token"), env, {
    fetchImpl:fetchResult({}, false)
  }), TurnstileProviderError);
});
