import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/me.js";

const clientId = "marketplace-member-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "member-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = encode({ alg: "RS256", typ: "JWT", kid: "member-key" }) + "." + encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "member-subject",
    email: "member@example.test", email_verified: true, name: "Member",
    iat: now, exp: now + 3600
  });
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}
function makeDb(existingCode = null, role = "member", paidPurchaseCount = 0, eligibleCoursePurchaseCount = paidPurchaseCount) {
  let savedCode = existingCode;
  const writes = [];
  const queries = [];
  return {
    writes,
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        args: [],
        bind(...args) { this.args = args; return this; },
        async run() {
          if (sql.includes("INSERT INTO users")) return { meta: { changes: 1 } };
          if (sql.includes("INSERT OR IGNORE INTO referral_codes")) {
            writes.push(this.args);
            if (!savedCode) savedCode = this.args[1];
            return { meta: { changes: savedCode === this.args[1] ? 1 : 0 } };
          }
          return { meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("FROM users")) return { id: "member-1", displayName: "Member", role, kycStatus: "not_started" };
          if (sql.includes("paid_count")) return { paid_count: paidPurchaseCount };
          if (sql.includes("eligible_course_purchase_count")) return { eligible_course_purchase_count: eligibleCoursePurchaseCount };
          if (sql.includes("FROM referral_codes")) return savedCode ? { code: savedCode } : null;
          return null;
        }
      };
    }
  };
}
async function call(DB) {
  globalThis.fetch = async (url, options = {}) => {
    if (url === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
    }
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.equal(new URLSearchParams(options.body).get("secret"), "turnstile-test-secret");
    assert.equal(new URLSearchParams(options.body).get("response"), "turnstile-test-token");
    return new Response(JSON.stringify({ success:true, hostname:"marketplace.test", action:"login" }));
  };
  try {
    return await onRequestGet({
      request: new Request("https://marketplace.test/api/me", { headers: { authorization: "Bearer " + token(), "x-turnstile-token":"turnstile-test-token" } }),
      env: { DB, GOOGLE_CLIENT_ID: clientId, TURNSTILE_SECRET_KEY:"turnstile-test-secret", TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test" }
    });
  } finally { globalThis.fetch = originalFetch; }
}

test("member endpoint provisions and returns a unique referral code", async () => {
  const DB = makeDb();
  const response = await call(DB);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.match(body.user.referralCode, /^[A-F0-9]{12}$/);
  assert.equal(body.user.paidPurchaseCount, 0);
  assert.equal(body.user.canSubmitFormation, false);
  assert.equal(DB.writes.length, 1);
});

test("member endpoint reuses an existing referral code without creating another", async () => {
  const DB = makeDb("MADA2026");
  const response = await call(DB);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.referralCode, "MADA2026");
  assert.equal(DB.writes.length, 0);
});


test("member becomes eligible after buying an approved course with an approved video", async () => {
  const DB = makeDb(null, "member", 2, 1);
  const response = await call(DB);
  assert.equal(response.status, 200);
  const { user } = await response.json();
  assert.equal(user.paidPurchaseCount, 2);
  assert.equal(user.eligibleCoursePurchaseCount, 1);
  assert.equal(user.canSubmitFormation, true);
  const eligibilitySql = DB.queries.find(sql => sql.includes("eligible_course_purchase_count"));
  assert.match(eligibilitySql, /FROM purchases p/);
  assert.match(eligibilitySql, /JOIN products pr/);
  assert.match(eligibilitySql, /pr.status = 'approved'/);
  assert.match(eligibilitySql, /JOIN media_assets m/);
  assert.match(eligibilitySql, /m.review_status = 'approved'/);
  assert.match(eligibilitySql, /m.media_type = 'video'/);
  assert.match(eligibilitySql, /p.status = 'paid'/);
  assert.ok(eligibilitySql.includes("COUNT(DISTINCT p.id)"));
});

test("paid ebook or document purchases alone do not grant seller eligibility", async () => {
  const DB = makeDb(null, "member", 2, 0);
  const response = await call(DB);
  assert.equal(response.status, 200);
  const { user } = await response.json();
  assert.equal(user.paidPurchaseCount, 2);
  assert.equal(user.eligibleCoursePurchaseCount, 0);
  assert.equal(user.canSubmitFormation, false);
  assert.ok(DB.queries.some(sql => sql.includes("m.media_type = 'video'")));
});

test("D1 admin may submit the first formation without a paid purchase", async () => {
  const response = await call(makeDb(null, "admin", 0));
  assert.equal(response.status, 200);
  const { user } = await response.json();
  assert.equal(user.role, "admin");
  assert.equal(user.paidPurchaseCount, 0);
  assert.equal(user.eligibleCoursePurchaseCount, 0);
  assert.equal(user.canSubmitFormation, true);
});
