import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { verifyGoogleIdToken, AuthTokenError, AuthProviderUnavailableError } from "../functions/_shared/google-auth.js";
import { hasAnyRole } from "../functions/_shared/rbac.js";
import { authenticateRequest } from "../functions/_shared/rbac.js";
import { TurnstileTokenError } from "../functions/_shared/turnstile.js";

const CLIENT_ID = "marketplace-test.apps.googleusercontent.com";
const NOW = 1_800_000_000_000;
const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicExponent: 0x10001
});
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key", use: "sig", alg: "RS256" };

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function makeToken(claimOverrides = {}, key = privateKey) {
  const header = encode({ alg: "RS256", typ: "JWT", kid: "test-key" });
  const claims = encode({
    iss: "https://accounts.google.com",
    aud: CLIENT_ID,
    sub: "google-subject-123",
    email: "member@example.test",
    email_verified: true,
    name: "Marketplace Member",
    iat: Math.floor(NOW / 1000),
    exp: Math.floor(NOW / 1000) + 3600,
    ...claimOverrides
  });
  const signingInput = header + "." + claims;
  return signingInput + "." + sign("RSA-SHA256", Buffer.from(signingInput), key).toString("base64url");
}

function makeLiveToken(overrides = {}) {
  const current = Math.floor(Date.now() / 1000);
  return makeToken({ iat: current, exp: current + 3600, ...overrides });
}

const fetchKeys = async () => new Response(JSON.stringify({ keys: [jwk] }), {
  status: 200,
  headers: { "content-type": "application/json", "cache-control": "public, max-age=300" }
});

test("verifies a Google RS256 identity token and returns limited identity data", async () => {
  const identity = await verifyGoogleIdToken(makeToken(), {
    clientId: CLIENT_ID,
    fetchImpl: fetchKeys,
    now: NOW
  });
  assert.deepEqual(identity, {
    sub: "google-subject-123",
    email: "member@example.test",
    name: "Marketplace Member"
  });
});

test("rejects an audience not registered for this marketplace", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({ aud: "another-client.apps.googleusercontent.com" }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects an ID token that includes an untrusted additional audience", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({
      aud: [CLIENT_ID, "untrusted-client.apps.googleusercontent.com"],
      azp: CLIENT_ID
    }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects expired identity tokens before accepting them", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({ exp: Math.floor(NOW / 1000) - 120 }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects a token whose signature has been tampered with", async () => {
  const token = makeToken();
  const parts = token.split(".");
  parts[1] = encode({ iss: "https://accounts.google.com", aud: CLIENT_ID, sub: "attacker" });
  await assert.rejects(
    verifyGoogleIdToken(parts.join("."), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects accounts whose email is not verified", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({ email_verified: false }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("only database-assigned moderator and admin roles grant moderation access", () => {
  assert.equal(hasAnyRole({ role: "member" }, ["moderator", "admin"]), false);
  assert.equal(hasAnyRole({ role: "seller" }, ["moderator", "admin"]), false);
  assert.equal(hasAnyRole({ role: "moderator" }, ["moderator", "admin"]), true);
  assert.equal(hasAnyRole({ role: "admin" }, ["moderator", "admin"]), true);
  assert.equal(hasAnyRole({ role: "admin" }, ["seller"]), false);
  assert.equal(hasAnyRole(null, ["admin"]), false);
});

import { onRequestGet as getAdminModerationQueue, onRequestPost as postAdminModeration } from "../functions/api/admin/moderation.js";

function fakeD1({ user, products = [], media = [] }) {
  const preparedSql = [];
  const batches = [];
  return {
    preparedSql,
    batches,
    async batch(statements) {
      batches.push(statements);
      return [{ meta: { changes: 1 } }, { meta: { changes: 1 } }, { meta: { changes: 1 } }];
    },
    prepare(sql) {
      preparedSql.push(sql);
      const all = async () => {
        if (sql.includes("FROM products p")) return { results: products };
        if (sql.includes("FROM media_assets")) return { results: media };
        throw new Error("Unexpected SQL query in test.");
      };
      const bound = {
        run: async () => ({ meta: { changes: 0 } }),
        first: async () => user,
        all
      };
      return { ...bound, bind: () => bound };
    }
  };
}

async function withGoogleKeyFetch(callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchKeys;
  try {
    return await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("a member cannot open moderation even when the signed token claims admin", async () => {
  await withGoogleKeyFetch(async () => {
    const DB = fakeD1({
      user: { id: "u-member", displayName: "Member", role: "member", kycStatus: "not_started" }
    });
    const response = await getAdminModerationQueue({
      request: new Request("https://marketplace.test/api/admin/moderation", {
        headers: { authorization: "Bearer " + makeLiveToken({ role: "admin" }) }
      }),
      env: { DB, GOOGLE_CLIENT_ID: CLIENT_ID }
    });
    assert.equal(response.status, 403);
    assert.equal(DB.preparedSql.some((sql) => sql.includes("FROM products p")), false);
  });
});

test("moderators can read pending metadata but never receive private object keys", async () => {
  await withGoogleKeyFetch(async () => {
    const DB = fakeD1({
      user: { id: "u-mod", displayName: "Reviewer", role: "moderator", kycStatus: "not_started" },
      products: [{
        id: "p-pending", title: "Cours test", description: "Description",
        category: "Business", priceMGA: 15000, createdAt: "2026-12-02",
        seller: "Vendeur"
      }],
      media: [{
        productId: "p-pending", id: "m-1", mediaType: "pdf",
        filename: "cours.pdf", mimeType: "application/pdf",
        byteSize: 1024, durationSeconds: 0, reviewStatus: "pending"
      }]
    });
    const response = await getAdminModerationQueue({
      request: new Request("https://marketplace.test/api/admin/moderation", {
        headers: { authorization: "Bearer " + makeLiveToken() }
      }),
      env: { DB, GOOGLE_CLIENT_ID: CLIENT_ID }
    });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.items.length, 1);
    assert.equal(payload.items[0].media[0].filename, "cours.pdf");
    assert.equal(JSON.stringify(payload).includes("private_object_key"), false);
    assert.equal(DB.preparedSql.some((sql) => sql.includes("FROM products p")), true);
  });
});


test("moderator refusal writes product, media and moderation event atomically", async () => {
  await withGoogleKeyFetch(async () => {
    const DB = fakeD1({
      user: { id: "u-mod", displayName: "Reviewer", role: "moderator", kycStatus: "not_started" }
    });
    const response = await postAdminModeration({
      request: new Request("https://marketplace.test/api/admin/moderation", {
        method: "POST",
        headers: {
          authorization: "Bearer " + makeLiveToken(),
          "content-type": "application/json"
        },
        body: JSON.stringify({ productId: "p-pending", decision: "rejected", reason: "Droits non prouvés" })
      }),
      env: { DB, GOOGLE_CLIENT_ID: CLIENT_ID }
    });
    assert.equal(response.status, 200);
    assert.equal(DB.batches.length, 1);
    assert.equal(DB.batches[0].length, 3);
    assert.match(DB.preparedSql.join("\n"), /UPDATE products/);
    assert.match(DB.preparedSql.join("\n"), /UPDATE media_assets/);
    assert.match(DB.preparedSql.join("\n"), /INSERT INTO moderation_events/);
    assert.equal((await response.json()).status, "rejected");
  });
});

test("moderator cannot reject a product without a reason", async () => {
  await withGoogleKeyFetch(async () => {
    const DB = fakeD1({
      user: { id: "u-mod", displayName: "Reviewer", role: "moderator", kycStatus: "not_started" }
    });
    const response = await postAdminModeration({
      request: new Request("https://marketplace.test/api/admin/moderation", {
        method: "POST",
        headers: {
          authorization: "Bearer " + makeLiveToken(),
          "content-type": "application/json"
        },
        body: JSON.stringify({ productId: "p-pending", decision: "rejected" })
      }),
      env: { DB, GOOGLE_CLIENT_ID: CLIENT_ID }
    });
    assert.equal(response.status, 400);
    assert.equal(DB.batches.length, 0);
  });
});


test("moderation rejects null and array JSON bodies before database writes", async () => {
  await withGoogleKeyFetch(async () => {
    for (const body of ["null", "[]"]) {
      const DB = fakeD1({
        user: { id: "u-mod", displayName: "Reviewer", role: "moderator", kycStatus: "not_started" }
      });
      const response = await postAdminModeration({
        request: new Request("https://marketplace.test/api/admin/moderation", {
          method: "POST",
          headers: {
            authorization: "Bearer " + makeLiveToken(),
            "content-type": "application/json"
          },
          body
        }),
        env: { DB, GOOGLE_CLIENT_ID: CLIENT_ID }
      });
      assert.equal(response.status, 400);
      assert.equal(DB.batches.length, 0);
    }
  });
});


test("authentication creates a member but trusts only the D1 role, never token role claims", async () => {
  const originalFetch = globalThis.fetch;
  const statements = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            run: async () => { statements.push({ sql, values }); return { meta: { changes: 1 } }; },
            first: async () => ({ id: "member-db-id", displayName: "Database Member", role: "member", kycStatus: "not_started" })
          };
        }
      };
    }
  };
  globalThis.fetch = async url => {
    assert.equal(String(url), "https://www.googleapis.com/oauth2/v3/certs");
    return fetchKeys();
  };
  try {
    const user = await authenticateRequest(
      new Request("https://marketplace.test/api/me", {
        headers: { authorization: "Bearer " + makeLiveToken({ role: "admin", roles: ["admin", "moderator"] }) }
      }),
      { DB, GOOGLE_CLIENT_ID: CLIENT_ID }
    );
    assert.equal(user.id, "member-db-id");
    assert.equal(user.role, "member");
    assert.equal(statements.length, 1);
    assert.match(statements[0].sql, /ON CONFLICT\(auth_subject\) DO NOTHING/);
    assert.equal(statements[0].values[1], "google-subject-123");
    assert.equal(typeof statements[0].values[0], "string");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Turnstile failure happens before any account bootstrap or D1 write", async () => {
  const originalFetch = globalThis.fetch;
  const prepared = [];
  const DB = {
    prepare(sql) {
      prepared.push(sql);
      return { bind() { return { run: async () => ({ meta: { changes: 1 } }), first: async () => null }; } };
    }
  };
  globalThis.fetch = async url => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs") return fetchKeys();
    assert.equal(String(url), "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    return new Response(JSON.stringify({
      success: false,
      hostname: "preview.academie-numerique-preview.pages.dev",
      action: "seller_submission",
      "error-codes": ["invalid-input-response"]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    await assert.rejects(
      authenticateRequest(
        new Request("https://preview.academie-numerique-preview.pages.dev/api/products", {
          headers: {
            authorization: "Bearer " + makeLiveToken(),
            "x-turnstile-token": "invalid-turnstile-token"
          }
        }),
        {
          DB,
          GOOGLE_CLIENT_ID: CLIENT_ID,
          TURNSTILE_SECRET_KEY: "test-secret",
          TURNSTILE_ALLOWED_HOSTNAME: "academie-numerique-preview.pages.dev"
        },
        { requireTurnstile: true, turnstileAction: "seller_submission" }
      ),
      error => error instanceof TurnstileTokenError
    );
    assert.deepEqual(prepared, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("rejects an identity token from an untrusted issuer", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({ iss: "https://attacker.example" }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects a mismatched authorized party claim", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({ azp: "another-client.apps.googleusercontent.com" }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects identity tokens issued too far in the future", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({ iat: Math.floor(NOW / 1000) + 120 }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects identity tokens with an excessive lifetime", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({
      iat: Math.floor(NOW / 1000),
      exp: Math.floor(NOW / 1000) + 3901
    }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects identity tokens without a subject", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken({ sub: "" }), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("rejects an unrecognized Google signing key identifier", async () => {
  const parts = makeToken().split(".");
  parts[0] = encode({ alg: "RS256", typ: "JWT", kid: "rotated-unknown-key" });
  await assert.rejects(
    verifyGoogleIdToken(parts.join("."), {
      clientId: CLIENT_ID,
      fetchImpl: fetchKeys,
      now: NOW
    }),
    AuthTokenError
  );
});

test("classifies Google signing-key fetch failures as provider unavailable", async () => {
  await assert.rejects(
    verifyGoogleIdToken(makeToken(), {
      clientId: CLIENT_ID,
      fetchImpl: async () => { throw new Error("network unavailable"); },
      now: NOW
    }),
    AuthProviderUnavailableError
  );
});
