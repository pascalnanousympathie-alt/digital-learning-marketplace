import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/config.js";

test("public config exposes only public OAuth and Turnstile identifiers", async () => {
  const response = await onRequestGet({
    env: {
      GOOGLE_CLIENT_ID: "1234567890-example.apps.googleusercontent.com",
      TURNSTILE_SITE_KEY: "0x-test-site-key",
      TURNSTILE_SECRET_KEY: "must-never-be-returned",
      GOOGLE_CLIENT_SECRET: "must-never-be-returned",
      BSC_PAYMENT_WALLET: "0x1111111111111111111111111111111111111111"
    }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    googleClientId: "1234567890-example.apps.googleusercontent.com",
    turnstileSiteKey: "0x-test-site-key"
  });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("public config remains safe when Google OAuth is not configured", async () => {
  const response = await onRequestGet({ env: {} });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { googleClientId: "", turnstileSiteKey: "" });
});
