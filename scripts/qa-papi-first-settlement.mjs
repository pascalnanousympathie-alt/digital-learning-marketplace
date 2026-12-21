// Local workerd + ephemeral D1. No checkout, no remote D1, no provider traffic.
// Run from repository root with the same dependencies as qa-papi-webhook-workerd.
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions, Response } from "miniflare";

// Let SQLite determine statement boundaries, including multi-statement triggers.
function migrations() {
  const parser = new DatabaseSync(":memory:");
  const statements = [];
  try {
    for (const file of readdirSync("migrations").filter(n => /^\d+.*\.sql$/.test(n)).sort()) {
      let sql = readFileSync("migrations/" + file, "utf8").trim();
      while (sql) {
        const statement = parser.prepare(sql);
        const text = statement.sourceSQL;
        assert.ok(text && sql.startsWith(text), file);
        statement.run();
        if (!/^PRAGMA foreign_keys/i.test(text)) statements.push(text);
        sql = sql.slice(text.length).trim();
      }
    }
    return statements;
  } finally { parser.close(); }
}
const schema = migrations();
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import {onRequestPost} from "./functions/api/webhooks/papi.js";
    export default {fetch(request,env){return onRequestPost({request,env})}};
  ` },
  bundle: true, format: "esm", write: false
});

async function exercise(owner) {
  const buyer = randomUUID(), product = randomUUID(), purchase = randomUUID();
  const secret = "pwhsec_" + randomBytes(32).toString("hex");
  const event = {
    merchantPaymentReference: "AN-" + purchase, notificationToken: randomUUID(),
    paymentReference: randomUUID(), paymentMethod: "MVOLA", paymentStatus: "SUCCESS",
    amount: 10000, fee: 400, currency: "MGA"
  };
  const link = "https://payment-form.papi.mg/ANQA/payments/fixture";
  const provider = { ...event, paymentLink: link, papiPaymentReference: event.paymentReference,
    linkStatus: "PAID", isTestMode: true };
  const outbound = [];
  // Hold the second read-back until the other request has committed.
  const started = Promise.withResolvers(), release = Promise.withResolvers();
  const mf = new Miniflare(convertV4MiniflareOptions({host: "127.0.0.1", workers: [{
    modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-12-02",
    d1Databases: { DB: randomUUID() },
    bindings: { ACADEMIE_RUNTIME_MODE: "candidate-papi-sandbox-v4", PAPI_SANDBOX_ONLY: "true",
      PAPI_SANDBOX_SHOP_CODE: "ANQA", PAPI_SANDBOX_API_KEY: "synthetic-fixture-only",
      PAPI_SANDBOX_SIGNING_SECRET: secret, CANDIDATE_QA_USER_ID: buyer, CANDIDATE_QA_PRODUCT_ID: product },
    async outboundService(req) {
      outbound.push([req.method, req.url]);
      if (outbound.length === 2) {
        started.resolve();
        await release.promise;
      }
      return new Response(JSON.stringify({data:provider}), {headers:{"content-type":"application/json"}});
    }
  }]}));
  try {
    const db = await mf.getD1Database("DB");
    await db.batch(schema.map(s => db.prepare(s)));
    const stmt = (s,...v) => db.prepare(s).bind(...v);
    await db.batch([
      ...[[buyer,"member"],["admin","admin"],["seller","seller"],["affiliate","member"]].map(
        ([id,role])=>stmt("INSERT INTO users(id,auth_subject,display_name,role) VALUES (?,?,?,?)",id,id,id,role)),
      stmt("INSERT INTO products(id,owner_user_id,title,category,price_mga) VALUES (?,?,'Fixture','Business',10000)",product,owner),
      stmt("INSERT INTO purchases(id,buyer_user_id,product_id,gross_amount_mga,net_paid_mga,status) VALUES (?,?,?,10000,10000,'pending')",purchase,buyer,product),
      stmt("INSERT INTO referral_attributions(id,purchase_id,buyer_user_id,referrer_user_id,referral_code) VALUES (?,?,?,'affiliate','FIXTURE')",randomUUID(),purchase,buyer),
      stmt(`INSERT INTO papi_payment_attempts(id,purchase_id,buyer_user_id,merchant_reference,idempotency_key,
        provider,amount_mga,payment_link,notification_token,status,is_test_mode)
        VALUES (?,?,?,?,'fixture','MVOLA',10000,?,?,'pending',1)`,
        randomUUID(),purchase,buyer,event.merchantPaymentReference,link,event.notificationToken)
    ]);
    const notify = async (changes={}) => {
      const body = JSON.stringify({...event,...changes});
      const time = Math.floor(Date.now()/1000);
      const mac = createHmac("sha256",secret).update(time+"."+body).digest("hex");
      return mf.dispatchFetch("https://fixture.invalid/api/webhooks/papi",{method:"POST",body,
        headers:{"content-type":"application/json","x-papi-signature":"t="+time+",v1="+mac}});
    };
    const snapshot = () => Promise.all(["purchases","papi_payment_attempts","payment_events","commission_ledger",
      "wallet_transactions","wallet_accounts","wallet_ledger_entries","audit_log"].map(async table =>
        (await db.prepare("SELECT * FROM "+table+" ORDER BY id").all()).results));
    const initial = await snapshot();
    assert.equal((await notify({fee:401})).status,409);
    assert.deepEqual(await snapshot(),initial);
    const inFlight = notify();
    await Promise.race([started.promise, inFlight.then(()=>assert.fail("read-back was not reached"))]);
    const first = await notify().finally(()=>release.resolve());
    assert.equal(first.status,200);
    assert.deepEqual(await first.json(),{received:true,status:"paid",paymentStatus:"SUCCESS",test:true,idempotent:false});
    const concurrent = await inFlight;
    assert.equal(concurrent.status,200);
    assert.equal((await concurrent.json()).idempotent,true);
    const settled = await snapshot();
    const [orders,attempts,events,commissions,tx,,entries] = settled;
    for (const r of [orders[0], attempts[0]]) {
      assert.equal(r.status,"paid");
      assert.equal(r.provider_fee_mga,400);
    }
    assert.equal(events.length,1);
    const expected = owner==="admin" ? {admin:5000,affiliate:5000} : {admin:2500,affiliate:2500,seller:5000};
    assert.equal(commissions.length,Object.keys(expected).length);
    assert.deepEqual(Object.fromEntries(commissions.map(r=>[r.beneficiary_user_id,r.amount_mga])),expected);
    assert.equal(tx.length,commissions.length);
    assert.equal(entries.length,2*tx.length);
    for (const t of tx) {
      assert.equal(t.status,"posted");
      const pair = entries.filter(e=>e.transaction_id===t.id);
      assert.deepEqual(pair.map(e=>e.direction).sort(),["credit","debit"]);
      assert.equal(pair[0].amount_minor,pair[1].amount_minor);
    }
    const duplicate = await notify();
    assert.equal(duplicate.status,200);
    assert.equal((await duplicate.json()).duplicate,true);
    assert.equal((await notify({fee:401})).status,409);
    assert.deepEqual(await snapshot(),settled);
    assert.deepEqual(outbound,Array(3).fill(["GET","https://app.papi.mg/engine/api/payment-links/"+event.merchantPaymentReference]));
    console.log("PASS initial and concurrent settlement, fee mismatch, balanced ledger, duplicate and conflict",owner,expected);
  } finally { await mf.dispose(); }
}
for (const owner of ["admin","seller"]) await exercise(owner);
