import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {approvedEvent,denyHttp,runManagedVerification,purpose} from "../workers/anqa-verifier/workflow-check.js";

const event = {instanceId:"anqa-verify-20261214",timestamp:new Date("2026-12-14T23:59:59Z"),payload:{purpose}};
const bad = {ok:false,signingSecretVerified:false,checkoutPerformed:false,eventAccepted:false,stepCompleted:false};
const badAfterStep={...bad,eventAccepted:true,stepCompleted:true,diagnostic:"verification_internal_error"};
const badStepError={...bad,eventAccepted:true};
const good = {ok:true,shopVerified:true,sandboxVerified:true,referenceVerified:true,
 signingSecretFormatVerified:true,signingSecretVerified:false,checkoutPerformed:false};
function setup({providerStatus=200,wrongReceipt=false,failSecrets=false}={}) {
 let reads=0,requests=0,steps=0;
 const api="synthetic-fixture-api-0000000", signing="pwhsec_"+"a".repeat(64);
 const env={ANQA_API_KEY:{async get(){reads++;if(failSecrets)throw Error(api);return api}},
  ANQA_SIGNING_SECRET:{async get(){reads++;return signing}}};
 const fetchImpl=async(url,options)=>{
  requests++;
  assert.equal(url,"https://app.papi.mg/engine/api/payment-links/ANQA-20261213-01");
  assert.equal(options.method,"GET");
  assert.equal(options.redirect,"manual");
  assert.equal(options.body,undefined);
  assert.equal(options.headers.Token,api);
  return new Response(JSON.stringify({data:{merchantPaymentReference:"ANQA-20261213-01",
   isTestMode:!wrongReceipt,amount:10000,currency:"MGA",paymentMethod:"MVOLA",
   paymentStatus:"SUCCESS",linkStatus:"PAID",paymentLink:"https://payment-form.papi.mg/ANQA/payments/c/11111111-1111-4111-8111-111111111111",
   ignored:signing}}),{status:providerStatus,headers:{"content-type":"application/json"}});
 };
 const step={async do(name,config,fn){steps++;
  assert.equal(name,"read-only-anqa-sandbox-receipt");
  assert.equal(config.retries.limit,0);
  assert.equal(config.timeout,"20 seconds");
  return fn();
 }};
 return {env,fetchImpl,step,get reads(){return reads},get requests(){return requests},get steps(){return steps}};
}

test("authenticated management trigger contract accepts only canonical daily instance and purpose",()=>{
 assert.equal(approvedEvent(event),true);
 assert.equal(approvedEvent({...event,payload:JSON.stringify({purpose})}),true);
 for(const e of [null,{}, {...event,instanceId:"other"}, {...event,instanceId:"anqa-verify-20261215"},
  {...event,timestamp:new Date("invalid")},{...event,timestamp:"2026-12-14"},
  {...event,payload:{purpose,reference:"other"}},{...event,payload:{purpose:"checkout"}},
  {...event,payload:[purpose]},{...event,payload:JSON.stringify({purpose,reference:"other"})},
  {...event,payload:"verify-anqa-sandbox"},{...event,payload:JSON.stringify(JSON.stringify({purpose}))},
  {...event,schedule:{cron:"* * * * *"}}])
  assert.equal(approvedEvent(e),false);
});

test("one bounded read-only step, no automatic retry or secret/result leakage",async()=>{
 const s=setup();
 assert.deepEqual(await runManagedVerification(event,s.step,s.env,s.fetchImpl),good);
 assert.equal(s.steps,1);assert.equal(s.reads,2);assert.equal(s.requests,1);
});

test("canonical REST string payload reaches exactly one synthetic verification step",async()=>{
 const s=setup(), restEvent={...event,payload:JSON.stringify({purpose})};
 assert.deepEqual(await runManagedVerification(restEvent,s.step,s.env,s.fetchImpl),good);
 assert.equal(s.steps,1);assert.equal(s.reads,2);assert.equal(s.requests,1);
});

test("unapproved trigger or schedule refuses before step, secret read or provider call",async()=>{
 const s=setup();
 for(const e of [null,{...event,payload:{purpose,method:"POST"}},{...event,instanceId:"duplicate"},
  {...event,schedule:{cron:"0 * * * *"}}])
  assert.deepEqual(await runManagedVerification(e,s.step,s.env,s.fetchImpl),bad);
 assert.equal(s.steps,0);assert.equal(s.reads,0);assert.equal(s.requests,0);
});

test("provider denial, wrong mode, secret read failure or step exception fail closed",async()=>{
 for(const cfg of [{providerStatus:401},{wrongReceipt:true},{failSecrets:true}]){
  const s=setup(cfg);
  assert.deepEqual(await runManagedVerification(event,s.step,s.env,s.fetchImpl),{...badAfterStep,diagnostic:cfg.failSecrets?"api_key_read_failed":cfg.wrongReceipt?"receipt_mismatch":"provider_http_unauthorized"});
  assert.equal(s.steps,1);assert.equal(s.requests,cfg.failSecrets?0:1);
 }
 const s=setup();
 assert.deepEqual(await runManagedVerification(event,{async do(){throw Error("synthetic error")}},s.env,s.fetchImpl),badStepError);
 assert.equal(s.reads,0);assert.equal(s.requests,0);
});

test("cached step output is projected onto explicit safe booleans",async()=>{
 const s=setup();
 assert.deepEqual(await runManagedVerification(event,{async do(){return {...good,unexpected:"synthetic-private-output"}}},s.env,s.fetchImpl),good);
 assert.deepEqual(await runManagedVerification(event,{async do(){return {...good,signingSecretVerified:true}}},s.env,s.fetchImpl),badAfterStep);
 assert.equal(s.reads,0);assert.equal(s.requests,0);
});

test("all HTTP entrypoints refuse without any credentials",async()=>{
 for(const method of ["GET","POST","DELETE","PUT","HEAD"]){
  const r=denyHttp(new Request("https://anqa-verifier.internal/verify",{method}));
  assert.equal(r.status,404);assert.equal(await r.text(),"");
 }
 const runtime=await readFile(new URL("../workers/anqa-verifier/workflow.js",import.meta.url),"utf8");
 assert.match(runtime,/export default \{ fetch: denyHttp \};/);
 assert.match(runtime,/class ANQAVerificationWorkflow extends WorkflowEntrypoint/);
});

test("private workflow review descriptor has exact store bindings and no HTTP, schedule or data writes",async()=>{
 const t=await readFile(new URL("../workers/anqa-verifier/wrangler.workflow.review.toml",import.meta.url),"utf8");
 assert.match(t,/^workers_dev = false$/m);assert.match(t,/^preview_urls = false$/m);
 assert.match(t,/^main = "workflow.js"$/m);
 assert.equal((t.match(/^\[\[workflows\]\]$/gm)||[]).length,1);
 assert.equal((t.match(/^\[\[secrets_store_secrets\]\]$/gm)||[]).length,2);
 assert.deepEqual(Array.from(t.matchAll(/^secret_name = "([^"]+)"$/gm),m=>m[1]),["ANQA_API_KEY","ANQA_SIGNING_SECRET"]);
 assert.doesNotMatch(t,/^\s*(?:\[\[?(?:triggers|routes|services|d1_databases|kv_namespaces|r2_buckets|queues)|(?:schedules|crons|route|routes|services|d1_databases|kv_namespaces|r2_buckets)\s*=)/m);
});
