// End-to-end handler integration against one real, isolated SQLite database.
// Provider responses and media bytes are synthetic. Never call a live provider.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { generateKeyPairSync, sign, createHmac, createHash, randomUUID } from "node:crypto";
import { onRequestGet as me } from "../functions/api/me.js";
import { onRequestGet as sellerDeposits } from "../functions/api/me/seller-deposits.js";
import { onRequestPost as createMedia } from "../functions/api/products/[id]/media.js";
import { onRequestPost as submit, onRequestGet as catalogue } from "../functions/api/products.js";
import { onRequestGet as moderation, onRequestPost as review } from "../functions/api/admin/moderation.js";
import { onRequestPost as checkout } from "../functions/api/papi/checkout.js";
import { onRequestGet as papiStatus } from "../functions/api/papi/status.js";
import { onRequestPost as callback } from "../functions/api/webhooks/papi.js";
import { onRequestPost as reverse } from "../functions/api/admin/purchases/[id]/reverse-papi.js";
import { onRequestGet as library } from "../functions/api/me/purchases.js";
import { onRequestGet as wallet } from "../functions/api/me/wallet.js";
import { onRequestPost as requestWithdrawal, onRequestGet as withdrawalHistory } from "../functions/api/me/withdrawals.js";
import { onRequestGet as withdrawalQueue } from "../functions/api/admin/withdrawals.js";
import { onRequestPost as reviewWithdrawal } from "../functions/api/admin/withdrawals/[id]/review.js";
import { onRequestGet as download } from "../functions/api/purchases/[id]/media/[mediaId].js";
import { onRequestPost as claimScan } from "../functions/api/internal/media-scan-claim.js";
import { onRequestPost as finishScan } from "../functions/api/internal/media-scan-callback.js";
import { deriveMediaScanToken, sha256Hex } from "../functions/_shared/media-scan-auth.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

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
  async function attestSyntheticFixture(media, { result = "clean", consentMode = "current" } = {}) {
    // Exercise the real claim and callback handlers with local synthetic fixtures.
    // The approved policy and all flags exist ONLY in this test object's memory.
    // No real governance approval, B2 read, ClamAV execution or provider transfer.
    const policy = structuredClone(PRIVATE_MEDIA_SCAN_POLICY);
    policy.status = "approved";
    policy.target.bucket = "synthetic-fixture-bucket";
    for (const record of Object.values(policy.records)) record.status = "approved";
    policy.records.privacyNotice.version = "fixture-notice";
    policy.records.privacyNotice.draftFr = "Notice test uniquement. Aucun traitement réel.";
    policy.records.sellerConsent.version = "fixture-consent";
    policy.records.sellerConsent.draftFr = "Consentement synthétique. Aucun fichier vendeur.";
    const notice = policy.records.privacyNotice, consent = policy.records.sellerConsent;
    const runnerSecret = "synthetic-test-only-runner-credential-32";
    const callbackSecret = "synthetic-test-only-callback-credential-32";
    const scanEnv = {
      DB: adapter, MEDIA_SCAN_RUNNER_SECRET: runnerSecret, MEDIA_SCAN_CALLBACK_SECRET: callbackSecret,
      PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME: policy.target.bucket,
      PRIVATE_MEDIA_SCAN_B2_PREFIX: policy.target.prefix,
      PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles",
      PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED: "true",
      PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION: notice.version,
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION: consent.version,
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "synthetic-fixture",
      PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "synthetic-fixture",
      PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "synthetic-fixture"
    };
    for (const flag of policy.approvals) scanEnv[flag] = "true";
    const owner = sql.prepare("SELECT owner_user_id FROM products WHERE id=?").get(media.productId).owner_user_id;
    if(consentMode==="withdraw-running"){
      sql.prepare("INSERT INTO media_consent_policy VALUES (1,?,?,?,?)")
        .run(notice.version,consent.version,await sha256Hex(notice.draftFr),await sha256Hex(consent.draftFr));
    }
    const consentId = randomUUID(), jobId = randomUUID(), expiresAt = new Date(Date.now()+300000).toISOString();
    const nonce = await deriveMediaScanToken(runnerSecret,"nonce",jobId);
    const leaseToken = await deriveMediaScanToken(runnerSecret,"lease",jobId);
    // Insert the synthetic upload/consent/lease fixture, then never directly
    // write a successful inspection. Only the real callback may attest it.
    sql.prepare("INSERT INTO media_scan_consents (id,media_id,seller_user_id,notice_version,consent_version,notice_text_sha256,consent_text_sha256,accepted_at) VALUES (?,?,?,?,?,?,?,?)")
      .run(consentId,media.id,owner,notice.version,consentMode==="stale"?"obsolete-fixture":consent.version,
        await sha256Hex(notice.draftFr),await sha256Hex(consent.draftFr),new Date(Date.now()-60000).toISOString());
    sql.prepare("UPDATE media_inspections SET lease_token=?,lease_until=? WHERE id=?").run(leaseToken,expiresAt,media.inspection);
    sql.prepare("INSERT INTO media_scan_jobs (id,inspection_id,media_id,object_key,object_size,attempt,nonce_sha256,lease_token_sha256,expires_at) VALUES (?,?,?,?,?,1,?,?,?)")
      .run(jobId,media.inspection,media.id,media.key,media.bytes.length,await sha256Hex(nonce),await sha256Hex(leaseToken),expiresAt);
    if(consentMode==="revoked")sql.prepare("UPDATE media_scan_consents SET revoked_at=? WHERE id=?").run(new Date().toISOString(),consentId);
    const job = () => sql.prepare("SELECT status,callback_received_at,result_status FROM media_scan_jobs WHERE id=?").get(jobId);
    const inspection = () => sql.prepare("SELECT status,lease_token,lease_until,sha256,bytes_scanned,scan_complete FROM media_inspections WHERE id=?").get(media.inspection);
    const auditCount = action => sql.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action=? AND resource_id=?").get(action,media.id).n;
    const claim = async (expected, { useFixturePolicy = true, auth = runnerSecret } = {}) => {
      const response = await claimScan({env:scanEnv,...(useFixturePolicy?{policy}:{}),
        request:new Request(origin+"/api/internal/media-scan-claim",{
          method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+auth},body:JSON.stringify({jobId})
        })});
      assert.equal(response.status,expected,"synthetic scan claim");
      const body=await response.json();
      if(expected!==200){assert.equal(body.nonce,undefined);assert.equal(body.leaseToken,undefined)}
      return body;
    };
    // The actual central draft is never changed or implicitly approved.
    await claim(503,{useFixturePolicy:false});
    await claim(401,{auth:"incorrect-synthetic-auth"});
    assert.equal(job().status,"pending");
    if (consentMode === "changed-owner") {
      sql.prepare("UPDATE products SET owner_user_id=(SELECT id FROM users WHERE auth_subject=?) WHERE id=?").run(actor.seller, media.productId);
    }
    if(["revoked","stale","changed-owner"].includes(consentMode)){
      await claim(409);
      assert.equal(job().status,"pending");
      assert.equal(inspection().status,"pending");
      console.log("PASS synthetic scan claim rejects",consentMode,"consent");
      return;
    }
    const data=await claim(200);
    assert.equal(data.jobId,jobId);assert.equal(data.mediaId,media.id);
    assert.equal(data.objectKey,media.key);assert.equal(data.objectSize,media.bytes.length);
    assert.equal(data.nonce,nonce);assert.equal(data.leaseToken,leaseToken);
    assert.equal(data.callbackUrl,origin+"/api/internal/media-scan-callback");
    assert.equal(job().status,"running");await claim(409);
    const base={jobId,nonce,leaseToken,mediaId:media.id,objectKey:media.key,expiresAt};
    const payload=result==="failed"
      ? {...base,status:"failed",errorCode:"runner_failed"}
      : {...base,status:result,scannerName:"synthetic-fixture",scannerVersion:"test",signatureDatabaseVersion:"test",
          sha256:createHash("sha256").update(media.bytes).digest("hex"),
          bytesScanned:media.bytes.length,scanComplete:true,limitsExceeded:false,
          detectedMediaType:media.type,durationSeconds:media.type==="video"&&result==="clean"?120:0};
    const finish=async (body,expected,validSignature=true)=>{
      const raw=JSON.stringify(body);
      const signature="sha256="+(validSignature?createHmac("sha256",callbackSecret).update(raw).digest("hex"):"0".repeat(64));
      const response=await finishScan({env:scanEnv,policy,request:new Request(data.callbackUrl,{
        method:"POST",headers:{"Content-Type":"application/json","x-media-scan-signature":signature},body:raw
      })});
      assert.equal(response.status,expected,"synthetic scan callback");
      return response.json();
    };
    await finish(payload,401,false);
    await finish({...payload,nonce:"incorrect-synthetic-nonce"},409);
    if(result!=="failed"){
      await finish({...payload,bytesScanned:media.bytes.length+1},422);
      await finish({...payload,scanComplete:false},422);
      await finish({...payload,limitsExceeded:true},422);
    }
    assert.equal(job().status,"running");assert.equal(job().callback_received_at,null);
    assert.equal(inspection().status,"pending");
    if(consentMode==="withdraw-running"){
      sql.prepare("INSERT INTO media_consent_decisions(request_id,media_id,actor,prior_id,prior_revoked_at,decision) VALUES (?,?,?,?,NULL,'withdraw')")
        .run(randomUUID(),media.id,owner,consentId);
      assert.equal(job().status,"expired");
      assert.equal(inspection().lease_token,null);
      assert.equal(inspection().lease_until,null);
      await finish(payload,409);
      assert.equal(job().callback_received_at,null);
      assert.equal(inspection().sha256,null);
      assert.equal(inspection().status,"pending");
      assert.equal(auditCount("media_content_inspected_clean"),0);
      console.log("PASS withdrawal after claim expires job, clears lease and rejects late signed callback");
      return;
    }
    if (consentMode === "revoked-after-claim" || consentMode === "revoked-before-write") {
      const revoke = () => sql.prepare("UPDATE media_scan_consents SET revoked_at=? WHERE id=?").run(new Date().toISOString(), consentId);
      const batch = adapter.batch;
      if (consentMode === "revoked-after-claim") revoke();
      else adapter.batch = statements => { revoke(); return batch.call(adapter, statements); };
      try { await finish(payload, consentMode === "revoked-after-claim" ? 409 : 503); }
      finally { adapter.batch = batch; }
      assert.equal(job().status, "running");
      assert.equal(job().callback_received_at, null);
      assert.equal(inspection().status, "pending");
      assert.equal(inspection().sha256, null);
      assert.equal(auditCount("media_content_inspected_clean"), 0);
      return;
    }
    const finished=await finish(payload,200);
    assert.equal(finished.status,result);
    assert.equal(job().status,result==="failed"?"failed":"completed");
    assert.equal(inspection().status,result==="failed"?"error":result);
    assert.equal(inspection().lease_token,null);assert.equal(inspection().lease_until,null);
    const action=result==="failed"?"media_scan_job_failed":"media_content_inspected_"+result;
    assert.equal(auditCount(action),1);
    if(result!=="failed"){
      assert.equal(inspection().sha256,payload.sha256);
      assert.equal(inspection().bytes_scanned,media.bytes.length);
      assert.equal(inspection().scan_complete,1);
      assert.equal(job().result_status,result);
    }
    assert.equal(sql.prepare("SELECT review_status FROM media_assets WHERE id=?").get(media.id).review_status,"pending");
    assert.equal(sql.prepare("SELECT status FROM products WHERE id=?").get(media.productId).status,"pending");
    await finish(payload,409);
    assert.equal(auditCount(action),1,"Scan callback replay must not append another audit");
    console.log("PASS synthetic scan claim/callback",result,media.type,"exact bytes, replay rejected, moderation separate");
  }
  function ledgerFor(purchaseId) {
    return sql.prepare("SELECT beneficiary_role AS role, amount_mga AS amount, status FROM commission_ledger WHERE purchase_id=? AND reversal_of IS NULL ORDER BY beneficiary_role").all(purchaseId)
      .map(row => ({ ...row }));
  }
  function checkLedger(db = sql) {
    const imbalance = db.prepare("SELECT wt.id FROM wallet_transactions wt LEFT JOIN wallet_ledger_entries e ON e.transaction_id=wt.id WHERE wt.status='posted' GROUP BY wt.id HAVING SUM(CASE WHEN e.direction='credit' THEN e.amount_minor ELSE -e.amount_minor END)<>0 OR COUNT(e.id)<2").all();
    assert.equal(imbalance.length, 0, "Every posted transaction must be balanced");
    assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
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
    // An unconfirmed fee must never create an entitlement or wallet entry.
    data.fee = null;
    const waiting = await call(papiStatus, "/api/papi/status?purchaseId=" + purchaseId, { who, status: 202 });
    assert.equal(waiting.status, "confirming");
    const retry = await call(checkout, "/api/papi/checkout", { who, body: { purchaseId }, headers, status: 202 });
    assert.equal(retry.status, "confirming");
    data.fee = event.fee + 1;
    await call(callback, "/api/webhooks/papi", { body: event, headers: callbackHeaders(event), status: 409 });
    assert.deepEqual(ledgerFor(purchaseId), []);
    await call(download, mediaPath, { who, params, status: 404 });
    assert.equal(network.objectReads, reads);
    assert.equal(network.creates, createCount + 1);
    delete data.fee;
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
    return { purchaseId, who, media, params, mediaPath, data, checkoutBody, headers };
  }
  async function reversal(order, kind, label) {
    const path = "/api/admin/purchases/" + order.purchaseId + "/reverse-papi";
    const body = { kind, reason: "Synthetic reversal fixture, no external money", externalReference: "fixture-reversal-" + label, providerReference: "fixture-provider-" + label };
    const params = { id: order.purchaseId };
    await call(reverse, path, { who: order.who, body, params, status: 403 });
    const requests = network.creates + network.reads;
    // Deterministic race: buyer starts a download while paid, then a real
    // reversal commits in this same SQLite DB before storage returns bytes.
    // All fixtures and providers are in-process; no real storage or payments.
    const get = env.MEDIA_BUCKET.get;
    let entered, unblock, timeout, cancelled = 0, pending, result;
    const ready = new Promise(resolve => { entered = resolve; });
    const release = new Promise(resolve => { unblock = resolve; });
    env.MEDIA_BUCKET.get = async function(key) {
      const object = await get.call(this,key);
      assert.ok(object,"synthetic media missing");
      entered();
      await release;
      const bytes = new Uint8Array(await new Response(object.body).arrayBuffer());
      return {size:object.size,body:new ReadableStream({
        start(controller){controller.enqueue(bytes);},
        cancel(){cancelled++;}
      })};
    };
    try {
      pending = download({env,params:order.params,request:new Request(origin+order.mediaPath,{
        headers:{authorization:"Bearer "+token(order.who)}
      })});
      await Promise.race([ready,new Promise((_,reject)=>{
        timeout=setTimeout(()=>reject(Error("Synthetic storage barrier not reached")),3000);
      })]);
      // A competing request passed the prechecks, but loses the race to the
      // same reversal kind with different evidence before its atomic batch.
      const originalBatch = adapter.batch;
      adapter.batch = async statements => {
        adapter.batch = originalBatch;
        result = await call(reverse, path, { who: actor.admin, body, params });
        return originalBatch.call(adapter, statements);
      };
      try {
        await call(reverse, path, { who: actor.admin, params, status: 409,
          body: { ...body, externalReference: body.externalReference + "-loser",
            providerReference: body.providerReference + "-loser" } });
      } finally {
        adapter.batch = originalBatch;
      }
      const audit = sql.prepare("SELECT metadata_json FROM audit_log WHERE resource_id=? AND action=?")
        .all(order.purchaseId, "papi_" + kind + "_recorded");
      assert.equal(audit.length, 1, "only the winning reversal may create an audit record");
      assert.equal(JSON.parse(audit[0].metadata_json).providerReference, body.providerReference);
      assert.equal(sql.prepare("SELECT status FROM purchases WHERE id=?").get(order.purchaseId).status,
        kind === "refund" ? "refunded" : "chargeback");
    } finally {
      clearTimeout(timeout);
      unblock();
      env.MEDIA_BUCKET.get=get;
    }
    const raced=await pending;
    assert.equal(raced.status,404,"reversal committed before storage returned");
    assert.equal(raced.headers.get("content-disposition"),null);
    assert.equal(raced.headers.get("cache-control"),"no-store");
    assert.equal(cancelled,1,"unapproved stream cancelled");
    console.log("PASS entitlement rechecked after concurrent "+kind+" before response");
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
    // Provider success remains historical after reversal. The purchase state
    // controls access and every status/resume response.
    const terminal = kind === "refund" ? "refunded" : "chargeback";
    const before = sql.prepare("SELECT COUNT(*) AS n FROM wallet_transactions").get().n;
    const calls = network.creates + network.reads;
    const status = await call(papiStatus, "/api/papi/status?purchaseId=" + order.purchaseId, { who: order.who, status: 409 });
    assert.equal(status.status, terminal);
    const byPurchase = await call(checkout, "/api/papi/checkout", { who: order.who, body: { purchaseId: order.purchaseId }, headers: order.headers, status: 409 });
    assert.equal(byPurchase.status, terminal);
    const byKey = await call(checkout, "/api/papi/checkout", { who: order.who, body: order.checkoutBody, headers: order.headers, status: 409 });
    assert.equal(byKey.status, terminal);
    const replayEvent = callbackBody(order.data);
    const replay = await call(callback, "/api/webhooks/papi", { body: replayEvent, headers: callbackHeaders(replayEvent) });
    assert.equal(replay.duplicate, true); // historical provider acknowledgement, not an entitlement
    assert.equal(network.creates + network.reads, calls);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM wallet_transactions").get().n, before);
    assert.equal(sql.prepare("SELECT status FROM purchases WHERE id=?").get(order.purchaseId).status, terminal);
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
    const deposits=(who,query="")=>call(sellerDeposits,"/api/me/seller-deposits"+query,{who});
    await call(sellerDeposits,"/api/me/seller-deposits",{status:401});
    const empty=(await deposits(actor.admin)).items.find(x=>x.id===adminProduct.id);
    assert.equal(empty.canCompleteEmpty,true);
    assert.equal(empty.fileCount,0);
    assert.deepEqual((await deposits(actor.affiliate)).items,[]);
    await call(sellerDeposits,"/api/me/seller-deposits?id="+adminProduct.id,{who:actor.seller,status:404});
    await call(sellerDeposits,"/api/me/seller-deposits?limit=31",{who:actor.admin,status:400});
    const transferId=randomUUID(),transferMediaId=randomUUID();
    sql.prepare("INSERT INTO media_multipart_uploads(id,product_id,owner_user_id,media_id,object_key,upload_id,original_filename,mime_type,total_size,part_size) VALUES(?,?,?,?,?,?,?,?,?,?)").run(transferId,adminProduct.id,"fixture-admin-id",transferMediaId,"synthetic-private-key","fixture-private-upload-id","secret-synthetic.pdf","application/pdf",10,8388608);
    const partial=(await deposits(actor.admin,"?id="+adminProduct.id)).items[0];
    assert.equal(partial.unfinishedTransfers,1);
    assert.equal(partial.canCompleteEmpty,false);
    assert.doesNotMatch(JSON.stringify(partial),/synthetic-private-key|fixture-private-upload-id|secret-synthetic.pdf/);
    sql.prepare("DELETE FROM media_multipart_uploads WHERE id=?").run(transferId);
    const createMediaId=randomUUID(),liveParts=new Set();
    let multipartAllocations=0;
    env.MEDIA_BUCKET.createMultipartUpload=async()=>{
      multipartAllocations++;const uploadId="synthetic-resume-"+multipartAllocations;liveParts.add(uploadId);
      return {uploadId,abort:async()=>liveParts.delete(uploadId)};
    };
    const createAttempt={action:"create",clientMediaId:createMediaId,filename:"synthetic-upload.pdf",mimeType:"application/pdf",totalSize:8,
      scanConsentAccepted:true,noticeVersion:PRIVATE_MEDIA_SCAN_POLICY.records.privacyNotice.version,consentVersion:PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent.version};
    const createFor=(body,status=200)=>call(createMedia,"/api/products/"+adminProduct.id+"/media",{who:actor.admin,params:{id:adminProduct.id},body,status});
    const batchBeforeCreate=adapter.batch.bind(adapter);
    adapter.batch=async statements=>{
      await batchBeforeCreate(statements);
      throw new Error("Synthetic lost multipart database acknowledgment");
    };
    let createdTransfer;
    try{createdTransfer=await createFor(createAttempt);}finally{adapter.batch=batchBeforeCreate;}
    assert.equal(createdTransfer.mediaId,createMediaId);assert.equal(createdTransfer.reused,true);
    assert.ok(liveParts.has(createdTransfer.uploadId));
    assert.equal((await createFor(createAttempt)).uploadId,createdTransfer.uploadId);
    await createFor({...createAttempt,totalSize:9},409);
    assert.equal(multipartAllocations,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM media_multipart_uploads WHERE media_id=?").get(createMediaId).n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE resource_id=? AND action='seller_media_upload_started'").get(createMediaId).n,1);
    sql.prepare("DELETE FROM media_multipart_uploads WHERE media_id=?").run(createMediaId);
    liveParts.clear();
    delete env.MEDIA_BUCKET.createMultipartUpload;
    console.log("PASS multipart create: real SQLite atomic admission, lost acknowledgment, one retained upload and audit");
    assert.deepEqual((await call(catalogue, "/api/products")).items, []);
    await approve(actor.admin, adminProduct.id, 409);
    const video = attachFixture(adminProduct.id, "video");
    await approve(actor.admin, adminProduct.id, 409);
    const inspectionFlag=async()=>{
      const queue=await call(moderation,"/api/admin/moderation",{who:actor.admin});
      assert.equal(queue.scanPolicyApproved,false);
      const file=queue.items.find(item=>item.id===adminProduct.id).media.find(m=>m.id===video.id);
      assert.equal(Object.hasOwn(file,"sha256"),false);
      return file.inspectionVerified;
    };
    assert.equal(await inspectionFlag(),0);
    await attestSyntheticFixture(video);
    assert.equal(await inspectionFlag(),1);
    const checked=(await deposits(actor.admin,"?id="+adminProduct.id)).items[0];
    const receiptQuery="?id="+adminProduct.id+"&mediaId="+video.id;
    const receipt=await deposits(actor.admin,receiptQuery);
    assert.deepEqual(receipt,{recorded:true,media:{id:video.id,productId:adminProduct.id,byteSize:video.bytes.length,reviewStatus:"pending"}});
    await call(sellerDeposits,"/api/me/seller-deposits"+receiptQuery,{who:actor.affiliate,status:404});
    await call(sellerDeposits,"/api/me/seller-deposits?mediaId="+video.id,{who:actor.admin,status:400});
    await call(sellerDeposits,"/api/me/seller-deposits?id="+adminProduct.id+"&mediaId="+randomUUID(),{who:actor.admin,status:404});
    assert.doesNotMatch(JSON.stringify(receipt),/private_object_key|upload_id|filename|lease|nonce/);
    assert.equal(checked.fileCount,1);assert.equal(checked.cleanCount,1);assert.equal(checked.canCompleteEmpty,false);
    await approve(actor.admin, adminProduct.id);
    assert.equal((await deposits(actor.admin,"?id="+adminProduct.id)).items[0].status,"approved");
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
    await attestSyntheticFixture(pdf);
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

    // A discounted order fixture is seeded ONLY in this in-memory database.
    // It proves settlement/reversal of a server-authorized net, not a coupon
    // or discount-creation policy in the actual checkout route.
    const discountedBuyer = await profile(actor.seller);
    const discountedId = randomUUID(), discountedKey = "lifecycle-discount";
    const discountedHeaders = { "idempotency-key": discountedKey };
    const discountedBody = { productId: adminProduct.id, provider: "MVOLA", referralCode: affiliate.referralCode };
    const createCalls = network.creates;
    await call(checkout, "/api/papi/checkout", { who: actor.seller, body: { ...discountedBody, discountAmountMGA: 2002 }, headers: discountedHeaders, status: 400 });
    assert.equal(network.creates, createCalls);
    const buyerId = discountedBuyer.user.id;
    const data = {
      merchantPaymentReference: "AN-" + discountedId, amount: 9999, currency: "MGA",
      isTestMode: true, linkStatus: "PAID", paymentStatus: "SUCCESS", paymentMethod: "MVOLA",
      notificationToken: "fixture-notification-" + randomUUID(),
      paymentLink: "https://payment-form.papi.mg/synthetic/" + discountedId,
      papiPaymentReference: "fixture-" + discountedId, linkExpirationDateTime: Date.now() + 600000
    };
    sql.prepare("INSERT INTO purchases (id,buyer_user_id,product_id,gross_amount_mga,discount_amount_mga,net_paid_mga,status) VALUES (?,?,?,?,?,?,'pending')").run(discountedId,buyerId,adminProduct.id,12001,2002,9999);
    sql.prepare("INSERT INTO referral_attributions (id,purchase_id,buyer_user_id,referrer_user_id,referral_code) VALUES (?,?,?,?,?)").run(randomUUID(),discountedId,buyerId,affiliate.id,affiliate.referralCode);
    sql.prepare("INSERT INTO papi_payment_attempts (id,purchase_id,buyer_user_id,merchant_reference,idempotency_key,provider,amount_mga,payment_link,notification_token,status,is_test_mode) VALUES (?,?,?,?,?,'MVOLA',?,?,?,'pending',1)").run(randomUUID(),discountedId,buyerId,data.merchantPaymentReference,discountedKey,data.amount,data.paymentLink,data.notificationToken);
    payments.set(data.merchantPaymentReference,data);
    const grossEvent = { ...callbackBody(data), amount: 12001 };
    const readCalls = network.reads;
    await call(callback, "/api/webhooks/papi", { body: grossEvent, headers: callbackHeaders(grossEvent), status: 409 });
    assert.equal(network.reads, readCalls);
    assert.deepEqual(ledgerFor(discountedId), []);
    const netEvent = callbackBody(data);
    assert.equal((await call(callback, "/api/webhooks/papi", { body: netEvent, headers: callbackHeaders(netEvent) })).status, "paid");
    const discounted = sql.prepare("SELECT gross_amount_mga,discount_amount_mga,net_paid_mga,provider_fee_mga,status FROM purchases WHERE id=?").get(discountedId);
    assert.deepEqual({ ...discounted }, { gross_amount_mga:12001,discount_amount_mga:2002,net_paid_mga:9999,provider_fee_mga:137,status:"paid" });
    assert.deepEqual(ledgerFor(discountedId), [
      {role:"admin",amount:5000,status:"available"},
      {role:"affiliate",amount:4999,status:"available"}
    ]);
    assert.equal(await balance(actor.admin),5000);
    assert.equal(await balance(actor.affiliate),4999);
    checkLedger();
    await reversal({ purchaseId:discountedId, who:actor.seller, data, checkoutBody:discountedBody, headers:discountedHeaders,
      params:{id:discountedId,mediaId:video.id},mediaPath:"/api/purchases/"+discountedId+"/media/"+video.id }, "refund", "discounted");
    assert.equal(await balance(actor.admin),0);
    assert.equal(await balance(actor.affiliate),0);
    console.log("PASS discounted fixture: net 9999 MGA, fee 137 separate, gross callback and client discount rejected, reversal balanced");
    assert.equal((await profile(actor.seller)).user.canSubmitFormation, false);
    assert.ok((await deposits(actor.seller)).items.some(x=>x.id===thirdParty.id));
    await call(sellerDeposits,"/api/me/seller-deposits?id="+thirdParty.id,{who:actor.admin,status:404});
    await makeProduct(actor.seller, "New course after reversal", 12003, 403);
    // Negative paths exercise actual scanner queue/trigger behavior without a real scan.
    for (const scenario of [
      {label:"after-claim",consentMode:"revoked-after-claim"},
      {label:"before-write",consentMode:"revoked-before-write"},
      {label:"changed-owner",consentMode:"changed-owner"},
      {label:"revoked",consentMode:"revoked"},
      {label:"stale",consentMode:"stale"},
      {label:"infected",result:"infected"},
      {label:"failed",result:"failed"}
    ]) {
      const product=(await makeProduct(actor.admin,"Scanner fixture "+scenario.label,5000)).product;
      const media=attachFixture(product.id,"pdf");
      await attestSyntheticFixture(media,scenario);
      await approve(actor.admin,product.id,409);
      assert.ok(!(await call(catalogue,"/api/products")).items.some(x=>x.id===product.id));
    }
    // Simulate a lost response after an actual SQLite transaction commits.
    const proposalId=randomUUID(),proposal={title:"Tentative idempotente",description:"Proposition de test pour réponse HTTP perdue.",category:"Numérique",priceMga:10000};
    const originalBatch=adapter.batch.bind(adapter);
    let loseResponse=true;
    adapter.batch=async statements=>{
      const result=await originalBatch(statements);
      if(loseResponse){loseResponse=false;throw new Error("Synthetic lost D1 acknowledgment");}
      return result;
    };
    try{
      const recovered=await call(submit,"/api/products",{who:actor.admin,action:"seller_submission",body:proposal,headers:{"Idempotency-Key":proposalId},status:200});
      assert.equal(recovered.product.id,proposalId);assert.equal(recovered.reused,true);
    }finally{adapter.batch=originalBatch;}
    const replayed=await call(submit,"/api/products",{who:actor.admin,action:"seller_submission",body:proposal,headers:{"Idempotency-Key":proposalId},status:200});
    assert.equal(replayed.product.id,proposalId);
    await call(submit,"/api/products",{who:actor.admin,action:"seller_submission",body:{...proposal,priceMga:12000},headers:{"Idempotency-Key":proposalId},status:409});
    await call(submit,"/api/products",{who:actor.admin,action:"seller_submission",body:proposal,headers:{"Idempotency-Key":"invalid"},status:400});
    await call(submit,"/api/products",{who:actor.seller,action:"seller_submission",body:proposal,headers:{"Idempotency-Key":proposalId},status:403});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM products WHERE id=?").get(proposalId).n,1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE resource_id=? AND action='admin_bootstrap_product_created'").get(proposalId).n,1);
    const ownedReceipt=(await deposits(actor.admin,"?id="+proposalId)).items[0];
    assert.equal(ownedReceipt.canCompleteEmpty,true);
    assert.equal(ownedReceipt.title,proposal.title);
    await call(sellerDeposits,"/api/me/seller-deposits?id="+proposalId,{who:actor.affiliate,status:404});
    attachFixture(proposalId,"pdf");
    await call(submit,"/api/products",{who:actor.admin,action:"seller_submission",body:proposal,headers:{"Idempotency-Key":proposalId},status:409});
    console.log("PASS seller creation idempotency: lost D1 response, exact replay, single audit, conflict and eligibility denial");
    const refused=(await makeProduct(actor.admin,"Refus synthétique de dépôt",5000)).product;
    await call(review,"/api/admin/moderation",{who:actor.admin,body:{productId:refused.id,decision:"rejected",reason:"Motif synthétique pour le vendeur"}});
    const refusedItem=(await deposits(actor.admin,"?id="+refused.id)).items[0];
    assert.equal(refusedItem.rejectionReason,"Motif synthétique pour le vendeur");
    assert.equal(refusedItem.canCompleteEmpty,false);
    const firstPage=await deposits(actor.admin,"?limit=1");
    assert.equal(firstPage.items.length,1);assert.equal(firstPage.nextOffset,1);
    const secondPage=await deposits(actor.admin,"?limit=1&offset=1");
    assert.notEqual(firstPage.items[0].id,secondPage.items[0].id);
    console.log("PASS seller deposits: owner isolation, empty recovery, unfinished transfer gate, moderation status/reason, pagination");
    assert.equal(network.creates, 3);
    assert.equal(network.unexpected, 0);
    checkLedger();
    // Exercise recovery using synthetic purchases only. Never connect to D1.
    const directory = mkdtempSync(join(tmpdir(), "academie-recovery-"));
    try {
      const file = join(directory, "snapshot.sqlite");
      sql.prepare("VACUUM INTO ?").run(file);
      const recovered = new DatabaseSync(file, { readOnly:true });
      try {
        assert.equal(recovered.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
        checkLedger(recovered);
        for (const table of ["purchases","purchase_reversals","commission_ledger",
          "wallet_accounts","wallet_transactions","wallet_ledger_entries","payment_events"]) {
          const query = "SELECT * FROM " + table + " ORDER BY 1, 2";
          assert.deepEqual(recovered.prepare(query).all(), sql.prepare(query).all(), table);
        }
      } finally { recovered.close(); }
    } finally { rmSync(directory, {recursive:true,force:true}); }
    // End of disposable SQLite run only. Exercise the proposed schema with the
    // actual claim, callback and moderation handlers, without a remote runner.
    sql.exec(readFileSync(new URL("../docs/proposals/consent-renewal.sql",import.meta.url),"utf8"));
    const pending=(await makeProduct(actor.admin,"Synthetic withdrawal after claim",5000)).product;
    await attestSyntheticFixture(attachFixture(pending.id,"pdf"),{consentMode:"withdraw-running"});
    await approve(actor.admin,pending.id,409);
    assert.equal(sql.prepare("PRAGMA foreign_key_check").all().length,0);
    console.log("PASS lifecycle: all 3 allocations, 3 provider fixtures, 3 refunds + 1 chargeback (one seeded discount), entitlement revoked; no real provider or storage");
  } finally {
    globalThis.fetch = originalFetch;
    sql.close();
  }
});
