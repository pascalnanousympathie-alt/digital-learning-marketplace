import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const loginRoute = await readFile(new URL("../functions/api/me.js", import.meta.url), "utf8");
const sellerRoute = await readFile(new URL("../functions/api/products.js", import.meta.url), "utf8");

test("Turnstile seller widget mounts only while the seller view is visible", () => {
  assert.match(html, /id="turnstile-login"/);
  assert.match(html, /id="turnstile-seller"/);
  assert.match(app, /sellerView\\?\\.classList\\.contains\\("active"\\)/);
});

test("login and seller create use distinct one-time Turnstile tokens", () => {
  assert.match(app, /"X-Turnstile-Token": turnstileToken/);
  assert.match(loginRoute, /turnstileAction: "login"/);
  assert.match(sellerRoute, /turnstileAction: "seller_submission"/);
  assert.match(app, /loginTurnstileToken = ""/);
  assert.match(app, /sellerTurnstileToken = ""/);
});

test("public page loads the Turnstile client", () => {
  assert.ok(html.includes("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"));
});
