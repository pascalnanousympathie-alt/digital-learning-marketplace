import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { onRequestGet } from "../functions/api/products.js";

const migrationsDirectory = new URL("../migrations/", import.meta.url);
const schema = readdirSync(migrationsDirectory)
  .filter(fileName => /^\d+.*\.sql$/.test(fileName))
  .sort()
  .map(fileName => readFileSync(new URL(fileName, migrationsDirectory), "utf8"))
  .join("\n");

// Execute the API's real SQL with Python's standard-library SQLite engine;
// this avoids adding a native Node dependency to the project.
const sqliteBridge = String.raw`
import json
import sqlite3
import sys

payload = json.load(sys.stdin)
connection = sqlite3.connect(":memory:")
connection.row_factory = sqlite3.Row
connection.executescript(payload["schema"])
connection.execute(
    "INSERT INTO users (id, auth_subject, display_name) VALUES (?, ?, ?)",
    ("owner-1", "auth-owner-1", "Seller One"),
)
products = [
    ("approved-1", r"Module_100%\done - avancé", "Description de test", "Numérique", 12000, "approved", "2026-12-10T03:00:00Z"),
    ("approved-2", "Autre formation", "Deuxième description", "Numérique", 15000, "approved", "2026-12-10T02:00:00Z"),
    ("approved-empty", "Formation sans média", "Aucun média approuvé", "Numérique", 9000, "approved", "2026-12-10T01:00:00Z"),
    ("pending-1", "Formation pending", "Ne doit pas être publique", "Numérique", 10000, "pending", "2026-12-10T04:00:00Z"),
    ("rejected-1", "Formation rejected", "Ne doit pas être publique", "Numérique", 10000, "rejected", "2026-12-10T05:00:00Z"),
]
connection.executemany(
    """INSERT INTO products
       (id, owner_user_id, title, description, category, price_mga, status, created_at)
       VALUES (?, 'owner-1', ?, ?, ?, ?, ?, ?)""",
    products,
)
media = [
    ("video-1", "approved-1", "video", "products/approved-1/video-1", "one.mp4", "video/mp4", 1000, 3600, "approved"),
    ("video-2", "approved-1", "video", "products/approved-1/video-2", "two.mp4", "video/mp4", 2000, 1800, "approved"),
    ("pdf-1", "approved-1", "pdf", "products/approved-1/pdf-1", "one.pdf", "application/pdf", 4000, 0, "approved"),
    ("doc-1", "approved-1", "document", "products/approved-1/doc-1", "one.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 5000, 0, "approved"),
    ("ebook-1", "approved-1", "ebook", "products/approved-1/ebook-1", "one.epub", "application/epub+zip", 6000, 0, "approved"),
    ("video-pending", "approved-1", "video", "products/approved-1/video-pending", "pending.mp4", "video/mp4", 9000, 7200, "pending"),
    ("pdf-rejected", "approved-1", "pdf", "products/approved-1/pdf-rejected", "rejected.pdf", "application/pdf", 11000, 0, "rejected"),
    ("video-3", "approved-2", "video", "products/approved-2/video-3", "three.mp4", "video/mp4", 700, 600, "approved"),
    ("pdf-2", "approved-2", "pdf", "products/approved-2/pdf-2", "two.pdf", "application/pdf", 800, 0, "approved"),
    ("pending-product-media", "pending-1", "video", "products/pending-1/video", "pending-product.mp4", "video/mp4", 13000, 9000, "approved"),
    ("rejected-product-media", "rejected-1", "pdf", "products/rejected-1/pdf", "rejected-product.pdf", "application/pdf", 14000, 0, "approved"),
]
connection.executemany(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename, mime_type,
        byte_size, duration_seconds, review_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
    media,
)
if payload["splitDuration"]:
    connection.execute("UPDATE media_assets SET duration_seconds=1800 WHERE id='video-1'")
cursor = connection.execute(payload["sql"], payload["args"])
print(json.dumps([dict(row) for row in cursor.fetchall()], ensure_ascii=False))
`;

const makeSqliteDb = (splitDuration = false) => ({
  prepare(sql) {
    let args = [];
    return {
      bind(...values) {
        args = values;
        return this;
      },
      async all() {
        const execution = spawnSync("python3", ["-c", sqliteBridge], {
          encoding: "utf8",
          input: JSON.stringify({ schema, sql, args, splitDuration }),
          maxBuffer: 1024 * 1024,
        });
        if (execution.error) throw execution.error;
        if (execution.status !== 0) {
          throw new Error(`SQLite integration bridge failed: ${execution.stderr || execution.stdout}`);
        }
        return { results: JSON.parse(execution.stdout) };
      },
    };
  },
});

test("catalogue executes against SQLite and aggregates approved media only", async () => {
  const response = await onRequestGet({
    request: new Request(
      "https://marketplace.test/api/products?category=Num%C3%A9rique&q=module_100%25%5Cdone&limit=100&offset=-4",
    ),
    env: { DB: makeSqliteDb() },
  });

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.limit, 50);
  assert.equal(payload.offset, 0);
  assert.equal(payload.items.length, 1);
  assert.deepEqual(
    {
      id: payload.items[0].id,
      video_count: payload.items[0].video_count,
      document_count: payload.items[0].document_count,
      duration_seconds: payload.items[0].duration_seconds,
      byte_size: payload.items[0].byte_size,
    },
    {
      id: "approved-1",
      video_count: 2,
      document_count: 3,
      duration_seconds: 5400,
      byte_size: 18000,
    },
  );
});

test("catalogue hides non-approved products and returns zero aggregates for approved products without media", async () => {
  const response = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?limit=50"),
    env: { DB: makeSqliteDb() },
  });

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual(payload.items.map(item => item.id), [
    "approved-1",
    "approved-2",
    "approved-empty",
  ]);
  const empty = payload.items.find(item => item.id === "approved-empty");
  assert.equal(empty.video_count, 0);
  assert.equal(empty.document_count, 0);
  assert.equal(empty.duration_seconds, 0);
  assert.equal(empty.byte_size, 0);
});

test("catalogue binds search text and applies pagination in SQLite", async () => {
  const injectionLike = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?q=%27%20OR%201%3D1%20--"),
    env: { DB: makeSqliteDb() },
  });
  assert.equal(injectionLike.status, 200);
  assert.deepEqual((await injectionLike.json()).items, []);

  const paginated = await onRequestGet({
    request: new Request("https://marketplace.test/api/products?limit=1&offset=1"),
    env: { DB: makeSqliteDb() },
  });
  assert.equal(paginated.status, 200);
  const payload = await paginated.json();
  assert.equal(payload.limit, 1);
  assert.equal(payload.offset, 1);
  assert.deepEqual(payload.items.map(item => item.id), ["approved-2"]);
});

test("real SQLite filters approved media, budget and duration before pagination",async()=>{
 const cases=[
  ["format=mixed&budget=14000&sort=price-asc",["approved-1"]],
  ["format=video&sort=price-desc&limit=1&offset=1",["approved-1"]],
  ["format=documents&duration=short",["approved-2"]],
  ["duration=medium",["approved-1"]],
  ["duration=long",[]],
  ["format=video&budget=10000",[]]
 ];
 for(const [query,expected] of cases){
  const response=await onRequestGet({request:new Request("https://marketplace.test/api/products?"+query),env:{DB:makeSqliteDb()}});
  assert.equal(response.status,200,query);
  const payload=await response.json();assert.equal(payload.refinementVersion,1);
  assert.deepEqual(payload.items.map(x=>x.id),expected,query);
 }
});

test("two 30-minute lessons form one medium course before pagination", async () => {
  for (const [duration, expected] of [["medium", "approved-1"], ["short", "approved-2"]]) {
    const response = await onRequestGet({
      request: new Request("https://marketplace.test/api/products?limit=1&duration=" + duration),
      env: { DB: makeSqliteDb(true) },
    });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).items.map(item => item.id), [expected]);
  }
});
