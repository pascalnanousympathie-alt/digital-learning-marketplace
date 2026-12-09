import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/products/[id].js";

const productId = "11111111-1111-4111-8111-111111111111";
function makeDb({ product = null, media = [] } = {}) {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        bind(...args) { this.args = args; return this; },
        async first() { return product; },
        async all() { return { results: media }; }
      };
    }
  };
}

test("public product detail includes only approved media metadata", async () => {
  const DB = makeDb({
    product: { id: productId, title: "Formation", description: "Description complète", category: "Business", priceMga: 15000, seller: "Vendeur" },
    media: [
      { id: "media-1", type: "pdf", filename: "cours.pdf", mimeType: "application/pdf", byteSize: 2048, durationSeconds: 0 },
      { id: "media-2", type: "video", filename: "cours.mp4", mimeType: "video/mp4", byteSize: 4096, durationSeconds: 120 },
      { id: "media-3", type: "video", filename: "script.html", mimeType: "text/html", byteSize: 50, durationSeconds: 0 },
      { id: "media-4", type: "document", filename: "archive.zip", mimeType: "application/zip", byteSize: 512, durationSeconds: 0 },
      { id: "media-5", type: "document", filename: "unknown.bin", mimeType: "application/octet-stream", byteSize: 64, durationSeconds: 0 }
    ]
  });
  const response = await onRequestGet({ env: { DB }, params: { id: productId } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "public, max-age=30, s-maxage=60");
  const body = await response.json();
  assert.equal(body.product.priceMga, 15000);
  assert.equal(body.product.seller, "Vendeur");
  assert.deepEqual(body.product.media.map(item => item.id), ["media-1", "media-2", "media-4", "media-5"]);
  assert.equal(JSON.stringify(body).includes("private_object_key"), false);
  assert.match(DB.queries[0], /p\.status = 'approved'/);
  assert.match(DB.queries[1], /review_status = 'approved'/);
});

test("rejects malformed product IDs before database access", async () => {
  const DB = makeDb();
  const response = await onRequestGet({ env: { DB }, params: { id: "not-a-uuid" } });
  assert.equal(response.status, 400);
  assert.equal(DB.queries.length, 0);
});

test("does not expose pending or missing products", async () => {
  const response = await onRequestGet({ env: { DB: makeDb() }, params: { id: productId } });
  assert.equal(response.status, 404);
});

test("returns a safe service error when the database is unavailable", async () => {
  const response = await onRequestGet({ env: {}, params: { id: productId } });
  assert.equal(response.status, 503);
});
