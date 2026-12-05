import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/me.js";

const clientId = "marketplace-me-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "me-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "me-key" })}.${enc({
    iss: "https://accounts.google.com", aud: clientId, sub: "member-subject",
    email: "member@example.test", email_verified: true, iat: now, exp: now + 3600
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeDb() {
  const stored = { referralCode: null, inserts: 0 };
  return {
    stored,
    prepare(sql) {
      return {
        args: [],
        bind(...args) { this.args = args; return this; },
        async run() {
          if (sql.includes("INSERT INTO referral_codes")) {
            stored.inserts += 1;
            stored.referralCode = this.args[1];
          }
          return { meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("WHERE auth_subject = ?")) {
            return { id: "member-1", displayName: "Member", role: "member", kycStatus: "not_started" };
          }
          if (sql.includes("FROM referral_codes")) {
            return stored.referralCode ? { code: stored.referralCode } : null;
          }
          return null;
        }
      };
    }
  };
}

async function call(DB) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public,max-age=300" }
    });
  };
  try {
    return await onRequestGet({
      request: new Request("https://marketplace.test/api/me", {
        headers: { authorization: `Bearer ${token()}` }
      }),
      env: { DB, GOOGLE_CLIENT_ID: clientId }
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("member receives a stable referral code created once in D1", async () => {
  const DB = makeDb();
  const first = await call(DB);
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.user.id, "member-1");
  assert.match(firstBody.user.referralCode, /^MADA[A-F0-9]{16}$/);
  assert.equal(DB.stored.inserts, 1);

  const second = await call(DB);
  assert.equal(second.status, 200);
  const secondBody = await second.json();
  assert.equal(secondBody.user.referralCode, firstBody.user.referralCode);
  assert.equal(DB.stored.inserts, 1);
});
