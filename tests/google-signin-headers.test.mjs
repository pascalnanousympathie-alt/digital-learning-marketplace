import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const headers = await readFile(new URL("../public/_headers", import.meta.url), "utf8");

test("Cloudflare Pages keeps the Google Identity Services popup opener relationship", () => {
  assert.match(headers, /^[ \t]*Cross-Origin-Opener-Policy:\s*same-origin-allow-popups\s*$/im);
  assert.match(headers, /^[ \t]*X-Content-Type-Options:\s*nosniff\s*$/im);
  assert.match(headers, /^[ \t]*Referrer-Policy:\s*strict-origin-when-cross-origin\s*$/im);
});
