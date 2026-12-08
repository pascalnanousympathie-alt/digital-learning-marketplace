import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

test("admin withdrawal review UI is hidden by default and exposes hold/reject only", () => {
  assert.match(html, /id="withdrawal-review-panel"[^>]*hidden/);
  assert.match(app, /currentUser\?\.role !== "admin"/);
  assert.match(app, /api\("\/api\/admin\/withdrawals"\)/);
  assert.match(app, /data-withdrawal-action="hold"/);
  assert.match(app, /data-withdrawal-action="reject"/);
  assert.doesNotMatch(app, /data-withdrawal-action="approve"/);
  assert.doesNotMatch(app, /data-withdrawal-action="paid"/);
});
