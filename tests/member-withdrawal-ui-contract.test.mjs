import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

test("member withdrawal UI stays disabled until the server exposes safe request limits", () => {
  assert.match(html, /id="withdrawal-request-submit"[^>]*disabled/);
  assert.match(app, /payload\.requestEnabled === true/);
  assert.match(app, /Idempotency-Key/);
  assert.match(app, /currency: "MGA"/);
  assert.match(app, /compliance_hold/);
  assert.doesNotMatch(app, /data-withdrawal-action="approve"/);
});
