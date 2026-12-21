import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/products.js";

function makeDb(rows = []) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      const call = { sql, args: [] };
      calls.push(call);
      return {
        bind(...args) { call.args = args; return this; },
        async all() { return { results: rows }; }
      };
    }
  };
}

test("public catalogue derives counters, duration and bytes from approved media only", async () => {
  const expected = [{
    id: "product-1",
    title: "Formation",
    video_count: 2,
    document_count: 3,
    duration_seconds: 5400,
    byte_size: 123456789
  }];
  const DB = makeDb(expected);
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?category=Num%C3%A9rique&q=module_100%25%5Cdone&limit=100&offset=-4"),
    env: { DB }
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "public, max-age=30, s-maxage=60");
  const payload = await response.json();
  assert.deepEqual(payload.items, expected);
  assert.equal(payload.limit, 50);
  assert.equal(payload.offset, 0);

  assert.equal(DB.calls.length, 1);
  const { sql, args } = DB.calls[0];
  assert.match(sql, /p\.status = 'approved'/);
  assert.match(sql, /m\.review_status = 'approved'/);
  assert.match(sql, /COALESCE\(SUM\(CASE WHEN m\.media_type = 'video' THEN 1 ELSE 0 END\), 0\) AS video_count/);
  assert.match(sql, /COALESCE\(SUM\(CASE WHEN m\.media_type IN \('pdf','document','ebook'\) THEN 1 ELSE 0 END\), 0\) AS document_count/);
  assert.match(sql, /COALESCE\(SUM\(CASE WHEN m\.media_type = 'video' THEN m\.duration_seconds ELSE 0 END\), 0\) AS duration_seconds/);
  assert.match(sql, /COALESCE\(SUM\(m\.byte_size\), 0\) AS byte_size/);
  assert.deepEqual(args, ["Numérique", "%module\\_100\\%\\\\done%", "%module\\_100\\%\\\\done%", 50, 0]);
});

test("public catalogue rejects unknown categories before querying D1", async () => {
  const DB = makeDb();
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?category=Unknown"),
    env: { DB }
  });
  assert.equal(response.status, 400);
  assert.equal(DB.calls.length, 0);
});

test("public catalogue fails closed when the D1 binding is absent", async () => {
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products"),
    env: {}
  });
  assert.equal(response.status, 503);
});

test("catalogue validates refinement parameters and never interpolates arbitrary SQL",async()=>{
 for(const query of ["format=unknown","sort=price-asc%3BSELECT","duration=bad","budget=-1","budget=1.5","budget=100000001","budget=1e3"]){
  const DB=makeDb();
  const response=await onRequestGet({request:new Request("https://marketplace.test/api/products?"+query),env:{DB}});
  assert.equal(response.status,400,query);assert.equal(DB.calls.length,0,query);
 }
 const DB=makeDb();
 const response=await onRequestGet({request:new Request("https://marketplace.test/api/products?format=mixed&duration=medium&budget=15000&sort=price-asc&limit=1&offset=2"),env:{DB}});
 assert.equal(response.status,200);
 assert.equal((await response.json()).refinementVersion,1);
 const {sql,args}=DB.calls[0];
 assert.match(sql,/p.price_mga <= \?/);
 assert.match(sql,/HAVING video_count > 0 AND document_count > 0/);
 const total = "COALESCE(SUM(CASE WHEN m.media_type = 'video' THEN m.duration_seconds ELSE 0 END), 0)";
 assert.ok(sql.includes(total+" > 1800 AND "+total+" <= 7200"));
 assert.match(sql,/ORDER BY p.price_mga ASC, p.created_at DESC, p.id ASC/);
 assert.deepEqual(args,[15000,1,2]);
});
