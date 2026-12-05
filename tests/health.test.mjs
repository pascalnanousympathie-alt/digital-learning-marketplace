import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/health.js";

test("health route is a public liveness response with no-store cache policy", async () => {
  const response = await onRequestGet({ env: {} });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, "digital-learning-marketplace");
  assert.equal(body.mode, "prototype");
  assert.equal(body.payments, "disabled");
  assert.equal(body.storage, "not-configured");
  assert.equal(typeof body.timestamp, "string");
  assert.ok(Number.isFinite(Date.parse(body.timestamp)));
});

test("health route does not reflect or disclose secret-like environment values", async () => {
  const response = await onRequestGet({ env: {
    GOOGLE_CLIENT_ID: "do-not-return",
    BSC_PAYMENT_WALLET: "do-not-return",
    BSC_RPC_URL: "https://secret.invalid",
    DB: {},
    MEDIA_BUCKET: {}
  } });
  const bodyText = await response.text();
  assert.equal(bodyText.includes("do-not-return"), false);
  assert.equal(bodyText.includes("secret.invalid"), false);
});
