import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Blob, File } from "node:buffer";
import vm from "node:vm";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");
const start = app.indexOf("function uploadMime(");
const end = app.indexOf("async function collectMedia(", start);
assert.ok(start >= 0 && end > start, "The actual multipart upload functions must be present.");

test("seller upload submits the current notice and consent versions for its synthetic file", async () => {
  const calls = [];
  const file = new File(["%PDF-1.7"], "synthetic.pdf", { type: "application/pdf" });
  const response = body => ({ ok: true, json: async () => body });
  const context = vm.createContext({
    currentUser:null, Blob, selectedFile: file, authHeaders: () => ({}),
    fetch: async (path, options) => {
      assert.ok(path.startsWith("/api/products/synthetic-product/media"));
      const body = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
      calls.push({ method: options.method, body });
      if (body?.action === "create") {
        assert.equal(body.scanConsentAccepted, true);
        assert.equal(body.noticeVersion, PRIVATE_MEDIA_SCAN_POLICY.records.privacyNotice.version);
        assert.equal(body.consentVersion, PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent.version);
        return response({ uploadId: "synthetic-upload" });
      }
      if (options.method === "GET") return response({ uploadedParts: [], partCount: 1, partSize: file.size });
      if (options.method === "PUT") {
        assert.ok(body instanceof Blob);
        assert.equal(await body.text(), "%PDF-1.7");
        return response({ partNumber: 1 });
      }
      assert.equal(body.action, "complete");
      return response({ media: { id: "synthetic-media", reviewStatus: "pending" } });
    }
  });
  vm.runInContext(app.slice(start, end), context);
  const result = await vm.runInContext('uploadSellerMedia("synthetic-product", selectedFile)', context);
  assert.equal(result.media.reviewStatus, "pending");
  assert.deepEqual(calls.map(call => call.method), ["POST", "GET", "PUT", "POST"]);
});
