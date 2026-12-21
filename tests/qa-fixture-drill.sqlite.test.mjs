// Offline rehearsal only. No remote adapter, credential, checkout or approval.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { onRequestPost as submit } from "../functions/api/products.js";
import {
  ANQA_MODE, CANDIDATE_ORIGIN, MEDIA_QA_FIXTURE_TITLE, MEDIA_QA_MODE, candidateRouteAllowed
} from "../functions/_shared/candidate-workspace-mode.js";

test("v4 profiles do not grant product creation or cross-profile writes", () => {
  const id = randomUUID();
  for (const mode of [ANQA_MODE, MEDIA_QA_MODE]) {
    const allow = path => candidateRouteAllowed(new Request(CANDIDATE_ORIGIN + path, { method: "POST" }),
      { ACADEMIE_RUNTIME_MODE: mode, CANDIDATE_QA_PRODUCT_ID: id });
    assert.equal(allow("/api/products"), false);
    assert.equal(allow("/api/admin/moderation"), false);
    assert.equal(allow("/api/products/" + id + "/media"), mode === MEDIA_QA_MODE);
    assert.equal(allow("/api/products/" + randomUUID() + "/media"), false);
    assert.equal(allow("/api/papi/checkout"), mode === ANQA_MODE);
  }
});

test("isolated Admin preparation keeps PDF pending, refuses 300 MGA and rolls back", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const dir = new URL("../migrations/", import.meta.url);
  const names = readdirSync(dir).filter(n => /^\d{4}_.*\.sql$/.test(n)).sort();
  assert.equal(names.length, 24);
  db.exec("PRAGMA foreign_keys=ON");
  for (const name of names) db.exec(readFileSync(new URL(name, dir), "utf8"));
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      let params = [];
      return {
        bind(...args) { params = args; return this; },
        first() { return stmt.get(...params) ?? null; },
        run() { return { meta: { changes: stmt.run(...params).changes } }; }
      };
    },
    batch(items) {
      db.exec("SAVEPOINT submission");
      try {
        const result = items.map(s => s.run());
        db.exec("RELEASE submission");
        return result;
      } catch (error) {
        db.exec("ROLLBACK TO submission; RELEASE submission");
        throw error;
      }
    }
  };
  const env = { DB, GOOGLE_CLIENT_ID: "qa-drill.apps.googleusercontent.com",
    TURNSTILE_SECRET_KEY: "synthetic-only", TURNSTILE_ALLOWED_HOSTNAME: "marketplace.test" };
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "qa-drill", alg: "RS256", use: "sig" };
  const challenges = new Set();
  let unexpected = 0;
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    if (url === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys: [jwk] });
    if (url === "https://challenges.cloudflare.com/turnstile/v0/siteverify" && init.method === "POST") {
      const body = new URLSearchParams(init.body);
      assert.equal(body.get("secret"), env.TURNSTILE_SECRET_KEY);
      return Response.json({ success: challenges.delete(body.get("response")),
        hostname: "marketplace.test", action: "seller_submission" });
    }
    unexpected++;
    throw Error("Network prohibited");
  });
  async function send(sub, id, title, priceMga) {
    const encode = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const data = encode({ alg: "RS256", typ: "JWT", kid: jwk.kid }) + "." + encode({
      iss: "https://accounts.google.com", aud: env.GOOGLE_CLIENT_ID, sub, email: sub+"@example.test",
      email_verified: true, iat: now, exp: now + 300, role: "admin" // Never trust this claim.
    });
    const challenge = randomUUID();
    challenges.add(challenge);
    return submit({ env, request: new Request("https://marketplace.test/api/products", {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": id,
        "X-Turnstile-Token": challenge, Authorization: "Bearer " + data + "." +
          sign("RSA-SHA256", Buffer.from(data), privateKey).toString("base64url") },
      body: JSON.stringify({ title, priceMga, category: "Business", description: "Synthetic QA drill for private preparation." })
    }) });
  }
  const admin = randomUUID(), buyer = randomUUID(), pdf = randomUUID(), video = randomUUID();
  db.exec("BEGIN");
  try {
    const seed = db.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,?)");
    seed.run(admin, "qa-owner", "QA Owner", "admin");
    seed.run(buyer, "qa-buyer", "QA Buyer", "member");
    assert.equal((await send("qa-buyer", pdf, MEDIA_QA_FIXTURE_TITLE, 1000)).status, 403);
    assert.equal((await send("qa-owner", video, "QA synthetic video", 300)).status, 400);
    assert.equal(db.prepare("SELECT count(*) n FROM products").get().n, 0);
    assert.equal((await send("qa-owner", pdf, MEDIA_QA_FIXTURE_TITLE, 1000)).status, 201);
    assert.equal((await send("qa-owner", pdf, MEDIA_QA_FIXTURE_TITLE, 1000)).status, 200);
    assert.equal((await send("qa-owner", pdf, "Different title", 1000)).status, 409);
    const row = db.prepare("SELECT * FROM products").all();
    assert.equal(row.length, 1);
    assert.deepEqual([row[0].id, row[0].owner_user_id, row[0].status, row[0].title],
      [pdf, admin, "pending", MEDIA_QA_FIXTURE_TITLE]);
    assert.equal(db.prepare("SELECT count(*) n FROM audit_log WHERE resource_id=? AND actor_user_id=? AND action='admin_bootstrap_product_created'").get(pdf, admin).n, 1);
    assert.equal(db.prepare("SELECT count(*) n FROM purchases").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) n FROM media_assets").get().n, 0);
    assert.equal(challenges.size, 0);
    assert.equal(unexpected, 0);
  } finally {
    db.exec("ROLLBACK");
  }
  assert.equal(db.prepare("SELECT count(*) n FROM products").get().n, 0);
  assert.equal(db.prepare("SELECT count(*) n FROM users WHERE id IN (?,?)").get(admin, buyer).n, 0);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
