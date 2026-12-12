// End-to-end handler integration against one real, isolated SQLite database.
// Provider responses and media bytes are synthetic. Never call a live provider.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { generateKeyPairSync, sign, createHmac, createHash, randomUUID } from "node:crypto";
import { onRequestGet as me } from "../functions/api/me.js";
import { onRequestPost as submit, onRequestGet as catalogue } from "../functions/api/products.js";
import { onRequestGet as moderation, onRequestPost as review } from "../functions/api/admin/moderation.js";
import { onRequestPost as checkout } from "../functions/api/papi/checkout.js";
import { onRequestPost as callback } from "../functions/api/webhooks/papi.js";
import { onRequestPost as reverse } from "../functions/api/admin/purchases/[id]/reverse-papi.js";
import { onRequestGet as library } from "../functions/api/me/purchases.js";
import { onRequestGet as wallet } from "../functions/api/me/wallet.js";
import { onRequestPost as requestWithdrawal, onRequestGet as withdrawalHistory } from "../functions/api/me/withdrawals.js";
import { onRequestGet as withdrawalQueue } from "../functions/api/admin/withdrawals.js";
import { onRequestPost as reviewWithdrawal } from "../functions/api/admin/withdrawals/[id]/review.js";
import { onRequestGet as download } from "../functions/api/purchases/[id]/media/[mediaId].js";

function sqliteD1() {
  const sql = new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys = ON");
  const dir = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(dir).filter(n => /^\d+.*\.sql$/.test(n)).sort()) {
    sql.exec(readFileSync(new URL(name, dir), "utf8"));
  }
  const adapter = {
    prepare(statement) {
      let values = [];
      const run = () => ({ success: true, meta: { changes: Number(sql.prepare(statement).run(...values).changes) } });
      return {
        bind(...args) { values = args; return this; },
        async first() { return sql.prepare(statement).get(...values) ?? null; },
        async all() { return { success: true, results: sql.prepare(statement).all(...values) }; },
        async run() { return run(); },
        _executeFixtureBatch: run
      };
    },
    async batch(statements) {
      sql.exec("BEGIN IMMEDIATE");
      try {
        const rows = statements.map(s => s._executeFixtureBatch());
        sql.exec("COMMIT");
        return rows;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    }
  };
  return { sql, adapter };
}

const origin = "https://scan-mainline-preview.academie-numerique-preview.pages.dev";
const host = new URL(origin).hostname;
const clientId = "synthetic-lifecycle.apps.googleusercontent.com";
const signingSecret = "pwhsec_" + "a".repeat(64);
const apiKey = "fixture-papi-key-not-real";
const actor = {
  admin: "qa-admin", affiliate: "qa-affiliate", seller: "qa-seller",
  buyer: "qa-buyer", outsider: "qa-outsider"
};

test("authenticated marketplace lifecycle: approval, sandbox purchases, three commission splits, access and reversal", async () => {
  const { sql, adapter } = sqliteD1();
  const originalFetch = globalThis.fetch;
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "synthetic-lifecycle", alg: "RS256", use: "sig" };
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
  function token(who, claims = {}) {
    const now = Math.floor(Date.now() / 1000);
    const data = encode({ alg: "RS256", typ: "JWT", kid: jwk.kid }) + "." + encode({
      iss: "https://accounts.google.com", aud: clientId, sub: who,
      email: who + "@example.test", email_verified: true, name: who,
      iat: now, exp: now + 600, ...claims
    });
    return data + "." + sign("RSA-SHA256", Buffer.from(data), privateKey).toString("base64url");
  }
  const objects = new Map();
  const payments = new Map();
  const challenges = new Map();
  const network = { creates: 0, reads: 0, unexpected: 0, objectReads: 0 };
  const env = {
    DB: adapter, GOOGLE_CLIENT_ID: clientId,
    TURNSTILE_SECRET_KEY: "synthetic-only", TURNSTILE_ALLOWED_HOSTNAME: host,
    PAPI_SANDBOX_ONLY: "true", PAPI_SANDBOX_API_KEY: apiKey, PAPI_SANDBOX_SIGNING_SECRET: signingSecret,
    MEDIA_BUCKET: {
      async get(key) {
        network.objectReads++;
        const bytes = objects.get(key);
        return bytes ? { size: bytes.length, body: new Response(bytes).body } : null;
      }
    }
  };
  // Fail closed for every destination except these exact in-process provider fixtures.
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(String(input));
    if (url.href === "https://www.googleapis.com/oauth2/v3/certs" && (!options.method || options.method === "GET")) {
      return Response.json({ keys: [jwk] }, { headers: { "cache-control": "max-age=300" } });
    }
    if (url.href === "https://challenges.cloudflare.com/turnstile/v0/siteverify" && options.method === "POST") {
      const body = new URLSearchParams(options.body);
      assert.equal(body.get("secret"), "synthetic-only");
      const challenge = body.get("response");
      const action = challenges.get(challenge);
      challenges.delete(challenge);
      return Response.json(action ? { success: true, hostname: host, action } : { success: false });
    }
    if (url.origin === "https://app.papi.mg" && url.pathname.startsWith("/engine/api/payment-links")) {
      assert.equal(new Headers(options.headers).get("token"), apiKey);
      if (options.method === "POST" && url.pathname === "/engine/api/payment-links") {
        const body = JSON.parse(options.body);
        assert.equal(body.currency, "MGA");
        assert.equal(body.notificationUrl, origin + "/api/webhooks/papi");
        assert.equal(Object.hasOwn(body, "isTestMode"), false);
        assert.ok(!payments.has(body.reference), "Unexpected duplicate provider checkout");
        const data = {
          merchantPaymentReference: body.reference, amount: body.amount, currency: "MGA",
          isTestMode: true, linkStatus: "ACTIVE", paymentStatus: null, paymentMethod: body.provider,
          notificationToken: "fixture-notification-" + randomUUID(),
          paymentLink: "https://payment-form.papi.mg/synthetic/" + body.reference,
          linkExpirationDateTime: Date.now() + 600000
        };
        payments.set(body.reference, data);
        network.creates++;
        return Response.json({ data: { ...data, paymentReference: body.reference } });
      }
      if (options.method === "GET" && url.pathname.startsWith("/engine/api/payment-links/")) {
        const reference = decodeURIComponent(url.pathname.split("/").at(-1));
        assert.ok(payments.has(reference), "Unexpected provider reference");
        network.reads++;
        return Response.json({ data: payments.get(reference) });
      }
    }
    network.unexpected++;
    throw new Error("External network is forbidden in this integration test");
  };

  async function call(handler, path, { who, body, status = 200, params, action, headers = {}, claims, raw = false } = {}) {
    const h = new Headers(headers);
    if (who) h.set("authorization", "Bearer " + token(who, claims));
    if (action) {
      const challenge = randomUUID();
      challenges.set(challenge, action);
      h.set("x-turnstile-token", challenge);
    }
    if (body !== undefined) h.set("content-type", "application/json");
    const response = await handler({
      env, params, request: new Request(origin + path, {
        method: body === undefined ? "GET" : "POST", headers: h,
        body: body === undefined ? undefined : JSON.stringify(body)
      })
    });
    assert.equal(response.status, status, path + " " + await response.clone().text());
    return raw ? response : response.json();
  }
  const profile = (who, claims) => call(me, "/api/me", { who, claims, action: "login" });
  const books = who => call(library, "/api/me/purchases", { who });
  const balance = async who => (await call(wallet, "/api/me/wallet", { who })).balanceMGA;
  const makeProduct = (who, title, price, status = 201) => call(submit, "/api/products", {
    who, action: "seller_submission", status,
    body: { title, description: "Fixture de formation synthétique sans contenu réel.", category: "Numérique", priceMga: price }
  });
  const approve = (who, id, status = 200) => call(review, "/api/admin/moderation", {
    who, status, body: { productId: id, decision: "approved" }
  });
  function attachFixture(productId, type) {
    const id = randomUUID(), inspection = randomUUID();
    const mime = type === "video" ? "video/mp4" : "application/pdf";
    const key = "products/" + productId + "/" + id;
    const bytes = Buffer.from(type === "video" ? "synthetic-video-fixture" : "%PDF-qa\n");
    sql.prepare("INSERT INTO media_assets (id,product_id,media_type,private_object_key,original_filename,mime_type,byte_size,review_status) VALUES (?,?,?,?,?,?,?,'pending')")
      .run(id, productId, type, key, type === "video" ? "fixture.mp4" : "fixture.pdf", mime, bytes.length);
    sql.prepare("INSERT INTO media_inspections (id,media_id,status) VALUES (?,?,'pending')").run(inspection, id);
    objects.set(key, bytes);
    return { id, productId, key, bytes, type, inspection };
  }
  function attestSyntheticFixture(media) {
    // This is an explicitly synthetic attestation, not a ClamAV execution or a seller upload.
    sql.prepare("UPDATE media_inspections SET status='clean',scanner_name='synthetic-fixture',scanner_version='test',signature_database_version='test',sha256=?,scanned_at=?,bytes_scanned=?,scan_complete=1,limits_exceeded=0 WHERE id=?")
      .run(createHash("sha256").update(media.bytes).digest("hex"), new Date().toISOString(), media.bytes.length, media.inspection);
    if (media.type === "video") sql.prepare("UPDATE media_assets SET duration_seconds=120 WHERE id=?").run(media.id);
  }
  function ledgerFor(purchaseId) {
    return sql.prepare("SELECT beneficiary_role AS role, amount_mga AS amount, status FROM commission_ledger WHERE purchase_id=? AND reversal_of IS NULL ORDER BY beneficiary_role").all(purchaseId)
      .map(row => ({ ...row }));
  }
  function checkLedger() {
    const imbalance = sql.prepare("SELECT wt.id FROM wallet_transactions wt LEFT JOIN wallet_ledger_entries e ON e.transaction_id=wt.id WHERE wt.status='posted' GROUP BY wt.id HAVING SUM(CASE WHEN e.direction='credit' THEN e.amount_minor ELSE -e.amount_minor END)<>0 OR COUNT(e.id)<2").all();
    assert.equal(imbalance.length, 0, "Every posted transaction must be balanced");
    assert.equal(sql.prepare("PRAGMA foreign_key_check").all().length, 0);
  }
  function callbackBody(data) {
    return {
      paymentStatus: data.paymentStatus, paymentMethod: data.paymentMethod,
      currency: data.currency, amount: data.amount, fee: 137,
      merchantPaymentReference: data.merchantPaymentReference,
      paymentReference: data.papiPaymentReference, notificationToken: data.notificationToken
    };
  }
  function callbackHeaders(body) {
    const time = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", signingSecret).update(time + "." + JSON.stringify(body)).digest("hex");
    return { "x-papi-signature": "t=" + time + ",v1=" + sig };
  }
  async function purchase(who, productId, provider, referralCode, label, expectedAllocations, media) {
    const createCount = network.creates;
    const checkoutBody = { productId, provider, referralCode };
    const headers = { "idempotency-key": "lifecycle-" + label };
    const order = await call(checkout, "/api/papi/checkout", { who, body: checkoutBody, headers, status: 201 });
    assert.equal(order.isTestMode, true);
    assert.equal(order.status, "pending");
    assert.equal(network.creates, createCount + 1);
    const purchaseId = order.purchaseId;
    const data = payments.get("AN-" + purchaseId);
    assert.ok(data);
    const params = { id: purchaseId, mediaId: media.id };
    const mediaPath = "/api/purchases/" + purchaseId + "/media/" + media.id;
    const reads = network.objectReads;
    assert.ok(!(await books(who)).items.some(item => item.purchaseId === purchaseId));
    await call(download, mediaPath, { who, params, status: 404 });
    assert.equal(network.objectReads, reads);
    const resumed = await call(checkout, "/api/papi/checkout", { who, body: checkoutBody, headers });
    assert.equal(resumed.reused, true); assert.equal(resumed.purchaseId, purchaseId);
    assert.equal(network.creates, createCount + 1);
    Object.assign(data, { paymentStatus: "PENDING", papiPaymentReference: "fixture-" + purchaseId });
    let event = callbackBody(data);
    await call(callback, "/api/webhooks/papi", { body: event, headers: callbackHeaders(event) });
    assert.equal(sql.prepare("SELECT status FROM purchases WHERE id=?").get(purchaseId).status, "pending");
    assert.deepEqual(ledgerFor(purchaseId), []);
    Object.assign(data, { paymentStatus: "SUCCESS", linkStatus: "PAID" });
    event = callbackBody(data);
    const invalidHeaders = callbackHeaders({ ...event, fee: 138 });
    await call(callback, "/api/webhooks/papi", { body: event, headers: invalidHeaders, status: 401 });
    data.isTestMode = false;
    await call(callback, "/api/webhooks/papi", { body: event, headers: callbackHeaders(event), status: 409 });
    data.isTestMode = true;
    assert.equal(sql.prepare("SELECT status FROM purchases WHERE id=?").get(purchaseId).status, "pending");
    const settled = await call(callback, "/api/webhooks/papi", { body: event, headers: callbackHeaders(event) });
    assert.equal(settled.status, "paid");
    const stored = sql.prepare("SELECT status,net_paid_mga,provider_fee_mga FROM purchases WHERE id=?").get(purchaseId);
    assert.equal(stored.status, "paid"); assert.equal(stored.net_paid_mga, data.amount); assert.equal(stored.provider_fee_mga, 137);
    assert.deepEqual(ledgerFor(purchaseId), expectedAllocations.map(([role, amount]) => ({ role, amount, status: "available" })));
    assert.equal(expectedAllocations.reduce((sum, item) => sum + item[1], 0), data.amount);
    const posted = sql.prepare("SELECT COUNT(*) AS n FROM wallet_transactions WHERE reference_id=? AND status='posted'").get(purchaseId).n;
    assert.equal(posted, expectedAllocations.length);
    const duplicate = await call(callback, "/api/webhooks/papi", { body: event, headers: callbackHeaders(event) });
    assert.equal(duplicate.duplicate, true);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM wallet_transactions WHERE reference_id=? AND status='posted'").get(purchaseId).n, posted);
    assert.ok((await books(who)).items.some(item => item.purchaseId === purchaseId));
    await call(download, mediaPath, { who: actor.affiliate, params, status: 404 });
    assert.equal(network.objectReads, reads);
    const file = await call(download, mediaPath, { who, params, raw: true });
    assert.equal(file.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), media.bytes);
    assert.equal(network.objectReads, reads + 1);
    checkLedger();
    console.log("PASS sandbox lifecycle", label, provider, "commission roles", expectedAllocations.map(x=>x[0]).join("/"));
    return { purchaseId, who, media, params, mediaPath, data };
  }
  async function reversal(order, kind, label) {
    const path = "/api/admin/purchases/" + order.purchaseId + "/reverse-papi";
    const body = { kind, reason: "Synthetic reversal fixture, no external money", externalReference: "fixture-reversal-" + label, providerReference: "fixture-provider-" + label };
    const params = { id: order.purchaseId };
    await call(reverse, path, { who: order.who, body, params, status: 403 });
    const requests = network.creates + network.reads;
    const result = await call(reverse, path, { who: actor.admin, body, params });
    assert.equal(result.status, kind === "refund" ? "refunded" : "chargeback");
    assert.equal(result.payout, "disabled");
    assert.equal(network.creates + network.reads, requests, "Reversal must not call the provider");
    const originals = ledgerFor(order.purchaseId);
    assert.ok(originals.every(x => x.status === "reversed"));
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM commission_ledger WHERE purchase_id=? AND reversal_of IS NOT NULL").get(order.purchaseId).n, originals.length);
    assert.equal((await call(reverse, path, { who: actor.admin, body, params })).idempotent, true);
    assert.ok(!(await books(order.who)).items.some(item => item.purchaseId === order.purchaseId));
    const reads = network.objectReads;
    await call(download, order.mediaPath, { who: order.who, params: order.params, status: 404 });
    assert.equal(network.objectReads, reads);
    checkLedger();
  }

  try {
    sql.prepare("INSERT INTO users (id,auth_subject,display_name,role,kyc_status) VALUES (?,?,?,'admin','verified')").run("fixture-admin-id", actor.admin, "Synthetic admin");
    assert.equal((await profile(actor.admin)).user.role, "admin");
    const affiliate = (await profile(actor.affiliate)).user;
    assert.equal((await profile(actor.affiliate)).user.referralCode, affiliate.referralCode);
    const seller = (await profile(actor.seller, { role: "admin" })).user;
    assert.equal(seller.role, "member"); assert.equal(seller.canSubmitFormation, false);
    await makeProduct(actor.seller, "Unauthorized course", 12003, 403);
    await call(moderation, "/api/admin/moderation", { who: actor.seller, status: 403, claims: { role: "admin" } });
    const adminProduct = (await makeProduct(actor.admin, "Cours admin synthétique", 12001)).product;
    assert.equal(adminProduct.status, "pending");
    assert.deepEqual((await call(catalogue, "/api/products")).items, []);
    await approve(actor.admin, adminProduct.id, 409);
    const video = attachFixture(adminProduct.id, "video");
    await approve(actor.admin, adminProduct.id, 409);
    attestSyntheticFixture(video);
    await approve(actor.admin, adminProduct.id);
    const published = (await call(catalogue, "/api/products")).items;
    assert.equal(published.length, 1); assert.equal(published[0].video_count, 1); assert.equal(published[0].duration_seconds, 120);
    const adminSale = await purchase(actor.seller, adminProduct.id, "MVOLA", affiliate.referralCode, "admin-affiliate",
      [["admin",6001],["affiliate",6000]], video);
    assert.equal((await profile(actor.seller)).user.canSubmitFormation, true);
    assert.equal((await profile(actor.seller)).user.paidCourseCount, 1);

    const thirdParty = (await makeProduct(actor.seller, "Dossier vendeur synthétique", 12003)).product;
    const pdf = attachFixture(thirdParty.id, "pdf");
    await approve(actor.seller, thirdParty.id, 403);
    await approve(actor.admin, thirdParty.id, 409);
    assert.ok(!(await call(catalogue, "/api/products")).items.some(x=>x.id===thirdParty.id));
    attestSyntheticFixture(pdf);
    await approve(actor.admin, thirdParty.id);
    const listing = (await call(catalogue, "/api/products")).items.find(x=>x.id===thirdParty.id);
    assert.equal(listing.document_count, 1); assert.equal(listing.byte_size, pdf.bytes.length);
    const thirdSale = await purchase(actor.buyer, thirdParty.id, "ORANGE_MONEY", affiliate.referralCode, "seller-affiliate",
      [["admin",3002],["affiliate",3000],["seller",6001]], pdf);
    assert.equal((await profile(actor.buyer)).user.paidPurchaseCount, 1);
    assert.equal((await profile(actor.buyer)).user.paidCourseCount, 0);
    assert.equal((await profile(actor.buyer)).user.canSubmitFormation, false);
    const selfSale = await purchase(actor.outsider, thirdParty.id, "AIRTEL_MONEY", seller.referralCode, "seller-self-affiliate",
      [["admin",6002],["seller",6001]], pdf);
    assert.equal(await balance(actor.admin),15005);
    assert.equal(await balance(actor.affiliate),9000);
    assert.equal(await balance(actor.seller),12002);
    // Exercise actual reservation and reversal guards on the same financial state.
    const withdrawalPath = "/api/me/withdrawals";
    const withdrawal = (amountMinor, key, status = 202) => call(requestWithdrawal, withdrawalPath, {
      who: actor.seller, body: { amountMinor, currency: "MGA" },
      headers: { "idempotency-key": key }, status
    });
    const initialHistory = await call(withdrawalHistory, withdrawalPath, { who: actor.seller });
    assert.equal(initialHistory.requestEnabled, false);
    await withdrawal(4000, "fixture-disabled", 503);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM withdrawal_requests").get().n, 0);
    // Explicit test-only limits; no deployed settings changed.
    env.WITHDRAWAL_DAILY_LIMIT_MGA = "8000";
    env.WITHDRAWAL_MAX_REQUESTS_PER_DAY = "2";
    const first = await withdrawal(4000, "fixture-withdrawal-1");
    assert.equal(first.request.status, "compliance_hold");
    assert.equal(first.request.riskReason, "kyc_not_verified");
    assert.equal(first.payout, "disabled");
    const repeated = await withdrawal(4000, "fixture-withdrawal-1", 200);
    assert.equal(repeated.reused, true);
    assert.equal(repeated.request.id, first.request.id);
    await withdrawal(3999, "fixture-withdrawal-1", 409);
    await withdrawal(5000, "fixture-daily-limit", 409);
    // KYC verified is simulated only in the isolated database; review is still required.
    sql.prepare("UPDATE users SET kyc_status='verified' WHERE auth_subject=?").run(actor.seller);
    const second = await withdrawal(4000, "fixture-withdrawal-2");
    assert.equal(second.request.riskReason, "manual_risk_review_required");
    assert.equal(second.request.status, "compliance_hold");
    assert.equal(second.payout, "disabled");
    await withdrawal(1, "fixture-frequency-limit", 409);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM withdrawal_requests").get().n, 2);
    const summary = await call(wallet, "/api/me/wallet", { who: actor.seller });
    assert.equal(summary.balanceMGA, 12002);
    assert.equal(summary.reservedMGA, 8000);
    assert.equal(summary.availableMGA, 4002);
    assert.equal((await call(withdrawalHistory, withdrawalPath, { who: actor.affiliate })).items.length, 0);
    await call(withdrawalQueue, "/api/admin/withdrawals", { who: actor.seller, status: 403 });
    assert.equal((await call(withdrawalQueue, "/api/admin/withdrawals", { who: actor.admin })).items.length, 2);
    const beforeReversal = sql.prepare("SELECT COUNT(*) AS n FROM wallet_transactions").get().n;
    const reversalPath = "/api/admin/purchases/" + thirdSale.purchaseId + "/reverse-papi";
    await call(reverse, reversalPath, { who: actor.admin, params: { id: thirdSale.purchaseId }, status: 409,
      body: { kind: "refund", reason: "Synthetic reserved balance conflict", externalReference: "fixture-reserved-conflict", providerReference: "fixture-provider-reserved" } });
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM purchase_reversals").get().n, 0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM wallet_transactions").get().n, beforeReversal);
    assert.equal(sql.prepare("SELECT status FROM purchases WHERE id=?").get(thirdSale.purchaseId).status, "paid");
    assert.ok(ledgerFor(thirdSale.purchaseId).every(x=>x.status==="available"));
    assert.equal(await balance(actor.seller),12002);
    const reviewOne = (who, id, action, reason, status = 200) => call(reviewWithdrawal, "/api/admin/withdrawals/"+id+"/review", {
      who, params: { id }, body: { action, reason }, status
    });
    await reviewOne(actor.seller, first.request.id, "reject", "Synthetic risk review", 403);
    await reviewOne(actor.admin, first.request.id, "approve", "Synthetic risk review", 400);
    const held = await reviewOne(actor.admin, first.request.id, "hold", "Synthetic risk review");
    assert.equal(held.status, "compliance_hold"); assert.equal(held.payout, "disabled");
    for (const id of [first.request.id, second.request.id]) {
      const rejected = await reviewOne(actor.admin, id, "reject", "Synthetic rejection");
      assert.equal(rejected.status, "rejected"); assert.equal(rejected.payout, "disabled");
    }
    const auditCount = () => sql.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action='withdrawal_rejected' AND resource_id=?").get(first.request.id).n;
    assert.equal(auditCount(),1);
    await reviewOne(actor.admin, first.request.id, "reject", "Synthetic rejection", 409);
    assert.equal(auditCount(),1,"A rejected review replay must not create a second rejection audit");
    // Unknown IDs and different reasons on terminal requests are also non-mutations.
    await reviewOne(actor.admin, first.request.id, "reject", "Another synthetic reason", 409);
    assert.equal(auditCount(),1);
    const unknownId = randomUUID();
    await reviewOne(actor.admin, unknownId, "hold", "Unknown synthetic request", 409);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE resource_type='withdrawal_request' AND resource_id=?").get(unknownId).n,0);
    // D1 batch semantics: if the UPDATE fails, the preceding audit INSERT rolls back.
    // Use a TEMP trigger only in this in-memory fixture; no migration or deployed data changes.
    sql.exec("CREATE TEMP TRIGGER fixture_reject_review_failure BEFORE UPDATE ON withdrawal_requests WHEN NEW.risk_reason='Synthetic injected write failure' BEGIN SELECT RAISE(ABORT,'fixture write failure'); END");
    // Create another independently funded synthetic request through the ordinary route.
    // The prior daily count must still block new requests: use a separate actor's wallet.
    const otherRequest = await call(requestWithdrawal, withdrawalPath, { who: actor.affiliate, status: 202,
      body: { amountMinor: 500, currency: "MGA" }, headers: { "idempotency-key": "fixture-rollback-review" } });
    const countOther = () => sql.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE resource_id=? AND action='withdrawal_held'").get(otherRequest.request.id).n;
    assert.equal(countOther(),0);
    await reviewOne(actor.admin, otherRequest.request.id, "hold", "Synthetic injected write failure", 503);
    assert.equal(countOther(),0);
    assert.equal(sql.prepare("SELECT risk_reason FROM withdrawal_requests WHERE id=?").get(otherRequest.request.id).risk_reason,"kyc_not_verified");
    sql.exec("DROP TRIGGER fixture_reject_review_failure");
    await reviewOne(actor.admin, otherRequest.request.id, "reject", "Synthetic rollback verified");
    assert.equal((await call(wallet, "/api/me/wallet", { who: actor.seller })).reservedMGA,0);
    assert.equal((await call(withdrawalQueue, "/api/admin/withdrawals", { who: actor.admin })).items.length,0);
    assert.equal(await balance(actor.seller),12002);
    console.log("PASS withdrawal gates, KYC/manual hold, daily and count limits, ownership, reserved-balance reversal rollback, no payout");
    await reversal(thirdSale, "refund", "third-party");
    assert.equal(await balance(actor.admin),12003);
    assert.equal(await balance(actor.affiliate),6000);
    assert.equal(await balance(actor.seller),6001);
    await reversal(selfSale, "chargeback", "self-affiliate");
    assert.equal(await balance(actor.admin),6001);
    assert.equal(await balance(actor.affiliate),6000);
    assert.equal(await balance(actor.seller),0);
    await reversal(adminSale, "refund", "admin-affiliate");
    assert.equal(await balance(actor.admin),0);
    assert.equal(await balance(actor.affiliate),0);
    assert.equal((await profile(actor.seller)).user.canSubmitFormation, false);
    await makeProduct(actor.seller, "New course after reversal", 12003, 403);
    assert.equal(network.creates, 3);
    assert.equal(network.unexpected, 0);
    checkLedger();
    console.log("PASS lifecycle: all 3 allocations, 3 provider fixtures, 2 refund + 1 chargeback, entitlement revoked; no real provider or storage");
  } finally {
    globalThis.fetch = originalFetch;
    sql.close();
  }
});
