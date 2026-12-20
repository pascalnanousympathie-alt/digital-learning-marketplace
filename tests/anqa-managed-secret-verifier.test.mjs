import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createVerifier} from "../workers/anqa-verifier/index.js";
const endpoint="https://anqa-verifier.internal/verify";
const provider="https://app.papi.mg/engine/api/payment-links/ANQA-20261213-01";
const syntheticApi="synthetic-fixture-key-000000";
const syntheticSigning="pwhsec_"+"a".repeat(64);
const receipt={merchantPaymentReference:"ANQA-20261213-01",isTestMode:true,
 paymentLink:"https://payment-form.papi.mg/ANQA/payments/c/11111111-1111-4111-8111-111111111111",
 amount:10000,currency:"MGA",linkStatus:"PAID",paymentStatus:"SUCCESS",paymentMethod:"MVOLA"};
const expected={ok:true,shopVerified:true,sandboxVerified:true,referenceVerified:true,
 signingSecretFormatVerified:true,signingSecretVerified:false,checkoutPerformed:false};
function setup({api=syntheticApi,signing=syntheticSigning,change={},rejectRead=false,providerStatus=200}={}){
 let gets=0,calls=0;
 const env={ANQA_API_KEY:{async get(){gets++;if(rejectRead)throw Error(syntheticApi);return api}},
 ANQA_SIGNING_SECRET:{async get(){gets++;return signing}}};
 const worker=createVerifier(async(url,options)=>{
  calls++;
  assert.equal(url,provider);
  assert.equal(options.method,"GET");
  assert.equal(options.redirect,"manual");
  assert.equal(options.body,undefined);
  assert.equal(options.headers.Token,syntheticApi);
  return new Response(JSON.stringify({data:{...receipt,...change,unexpected:syntheticSigning}}),{
    status:providerStatus,headers:{"Content-Type":"application/json"}
  });
 });
 return {env,worker,get gets(){return gets},get calls(){return calls}};
}
test("managed secrets are used only inside a fixed read-only Sandbox verification",async()=>{
 const s=setup(),r=await s.worker.fetch(new Request(endpoint),s.env);
 assert.equal(r.status,200);
 assert.equal(r.headers.get("cache-control"),"private, no-store");
 assert.deepEqual(await r.json(),expected);
 assert.equal(s.gets,2);assert.equal(s.calls,1);
});
test("wrong host/path/query and all mutation methods refuse before reading any secret",async()=>{
 const s=setup();
 for(const [url,method] of [[endpoint,"POST"],[endpoint,"PUT"],[endpoint,"DELETE"],
 [endpoint,"HEAD"],[endpoint+"?reference=other","GET"],[endpoint+"/checkout","GET"],
 ["https://public.example/verify","GET"]]){
  assert.equal((await s.worker.fetch(new Request(url,{method}),s.env)).status,404);
 }
 assert.equal(s.gets,0);assert.equal(s.calls,0);
});
test("missing binding, plain-text fallback, malformed credentials and read error fail closed",async()=>{
 for(const options of [{api:"short"},{signing:"invalid"},{rejectRead:true}]){
  const s=setup(options),r=await s.worker.fetch(new Request(endpoint),s.env);
  assert.equal(r.status,503);
  assert.deepEqual(await r.json(),{ok:false,signingSecretVerified:false,checkoutPerformed:false});
  assert.equal(s.calls,0);
 }
 const s=setup();
 for(const env of [{},{ANQA_API_KEY:syntheticApi,ANQA_SIGNING_SECRET:syntheticSigning}]){
  assert.equal((await s.worker.fetch(new Request(endpoint),env)).status,503);
 }
 assert.equal(s.gets,0);assert.equal(s.calls,0);
});
test("wrong shop, reference, test mode, amount and provider refusal cannot verify",async()=>{
 for(const options of [{change:{isTestMode:false}},{change:{amount:10001}},
 {change:{merchantPaymentReference:"OTHER"}},{change:{paymentLink:"https://payment-form.papi.mg/OTHER/payments/c/11111111-1111-4111-8111-111111111111"}},
 {change:{paymentStatus:"FAILED"}},{providerStatus:401}]){
  const s=setup(options),r=await s.worker.fetch(new Request(endpoint),s.env);
  assert.equal(r.status,503);
  const raw=await r.text();
  assert.equal(raw.includes(syntheticApi),false);
  assert.equal(raw.includes(syntheticSigning),false);
  assert.deepEqual(JSON.parse(raw),{ok:false,signingSecretVerified:false,checkoutPerformed:false});
  assert.equal(s.calls,1);
 }
});
test("review deployment descriptor excludes public ingress, cron and data or payment bindings",async()=>{
 const text=await readFile(new URL("../workers/anqa-verifier/wrangler.review.toml",import.meta.url),"utf8");
 assert.match(text,/^workers_dev = false$/m);assert.match(text,/^preview_urls = false$/m);
 assert.equal((text.match(/^\[\[secrets_store_secrets\]\]$/gm)||[]).length,2);
 assert.doesNotMatch(text,/^\s*(?:routes|route|crons|d1_databases|kv_namespaces|r2_buckets|services)\s*=/m);
 assert.doesNotMatch(text,/^secret_name = "(?!ANQA_(?:API_KEY|SIGNING_SECRET)")/m);
});
