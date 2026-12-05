import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/products.js";

function makeDb(rows = []) {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      return {
        args: [],
        bind(...args) { this.args = args; return this; },
        async all() { queries.push({ sql, args: this.args }); return { results: rows }; }
      };
    }
  };
}

test("public catalogue returns only the approved-product query and approved media aggregates", async () => {
  const rows = [{
    id: "product-1", title: "Course", description: "Description",
    category: "Business", price_mga: 12000, seller: "Seller",
    video_count: 2, document_count: 1, duration_seconds: 3600, byte_size: 900000
  }];
  const DB = makeDb(rows);
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?limit=50&offset=0"),
    env: { DB }
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.items.length, 1);
  assert.equal(body.items[0].id, "product-1");
  assert.equal(body.items[0].price_mga, 12000);
  assert.equal(DB.queries.length, 1);
  assert.match(DB.queries[0].sql, /p\.status = 'approved'/);
  assert.match(DB.queries[0].sql, /m\.review_status = 'approved'/);
});

test("public catalogue rejects an unknown category before querying D1", async () => {
  const DB = makeDb();
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?category=unknown"),
    env: { DB }
  });
  assert.equal(response.status, 400);
  assert.equal(DB.queries.length, 0);
});


test("public catalogue applies category, escaped search, and the requested offset", async () => {
  const DB = makeDb([]);
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?category=Business&q=100%25_%20plan&limit=50&offset=50"),
    env: { DB }
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.items, []);
  assert.equal(body.limit, 50);
  assert.equal(body.offset, 50);
  assert.deepEqual(DB.queries[0].args, ["Business", "%100\\%\\_ plan%", "%100\\%\\_ plan%", 50, 50]);
  assert.match(DB.queries[0].sql, /LIMIT \? OFFSET \?/);
});

test("public catalogue caps page size at 50 and clamps negative offsets", async () => {
  const DB = makeDb([]);
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?limit=500&offset=-10"),
    env: { DB }
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.limit, 50);
  assert.equal(body.offset, 0);
  assert.deepEqual(DB.queries[0].args.slice(-2), [50, 0]);
});

test("public catalogue fails closed when the D1 binding is missing", async () => {
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products"),
    env: {}
  });
  assert.equal(response.status, 503);
});
