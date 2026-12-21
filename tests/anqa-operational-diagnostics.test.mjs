import test from "node:test";
import assert from "node:assert/strict";
import {createVerifier} from "../workers/anqa-verifier/index.js";
import {runManagedVerification,purpose} from "../workers/anqa-verifier/workflow-check.js";
const api="synthetic-format-key-12345678", signing="pwhsec_"+"a".repeat(64);
const endpoint="https://anqa-verifier.internal/verify";
const event={instanceId:"anqa-verify-20261215",timestamp:new Date("2026-12-15T12:00:00Z"),payload:{purpose}};
const receipt={data:{merchantPaymentReference:"ANQA-20261213-01",isTestMode:true,
 paymentLink:"https://payment-form.papi.mg/ANQA/payments/c/11111111-1111-4111-8111-111111111111",
 amount:10000,currency:"MGA",linkStatus:"PAID",paymentStatus:"SUCCESS",paymentMethod:"MVOLA"}};
function setup({apiValue=api,signingValue=signing,apiError=false,signingError=false,status=200,transport=false,body=receipt}={}){
 let calls=0;
 const env={ANQA_API_KEY:{get(){if(apiError)throw Error(api);return apiValue;}},
  ANQA_SIGNING_SECRET:{get(){if(signingError)throw Error(signing);return signingValue;}}};
 const fetchImpl=async(url,options)=>{
  calls++;assert.equal(url,"https://app.papi.mg/engine/api/payment-links/ANQA-20261213-01");
  assert.equal(options.method,"GET");assert.equal(options.redirect,"manual");
  if(transport)throw Error(api+signing);
  return new Response(typeof body==="string"?body:JSON.stringify(body),{status});
 };
 return {env,fetchImpl,get calls(){return calls;}};
}
const step={async do(name,opts,fn){assert.equal(opts.retries.limit,0);return fn();}};
test("private diagnostics separate binding and credential failures without calling provider",async()=>{
 for(const [cfg,code] of [[{apiError:true},"api_key_read_failed"],[{signingError:true},"signing_secret_read_failed"],
  [{apiValue:"short"},"api_key_format_invalid"],[{signingValue:"bad"},"signing_secret_format_invalid"]]){
  const s=setup(cfg),out=await runManagedVerification(event,step,s.env,s.fetchImpl);
  assert.equal(out.ok,false);assert.equal(out.diagnostic,code);assert.equal(out.checkoutPerformed,false);
  assert.equal(out.eventAccepted,true);assert.equal(out.stepCompleted,true);assert.equal(s.calls,0);
  assert.equal(JSON.stringify(out).includes(api),false);assert.equal(JSON.stringify(out).includes(signing),false);
 }
 const s=setup();const out=await runManagedVerification(event,step,{},s.fetchImpl);
 assert.equal(out.diagnostic,"missing_binding");assert.equal(s.calls,0);
});
test("provider failures are categorized once, including non-JSON HTTP errors, with no raw data",async()=>{
 for(const [cfg,code] of [[{status:403,body:api},"provider_http_unauthorized"],
  [{status:404},"provider_http_not_found"],[{status:429},"provider_http_rate_limited"],
  [{status:503},"provider_http_other"],[{transport:true},"provider_transport_failed"],
  [{body:signing},"provider_response_invalid"],[{body:{data:{}}},"receipt_mismatch"]]){
  const s=setup(cfg);const out=await runManagedVerification(event,step,s.env,s.fetchImpl);
  assert.equal(out.ok,false);assert.equal(out.diagnostic,code);assert.equal(s.calls,1);
  assert.equal(out.signingSecretVerified,false);assert.equal(out.checkoutPerformed,false);
  assert.equal(JSON.stringify(out).includes(api),false);assert.equal(JSON.stringify(out).includes(signing),false);
 }
});
test("default service-binding refusal stays generic; cached arbitrary diagnostic is rejected",async()=>{
 const s=setup({apiError:true});const r=await createVerifier(s.fetchImpl).fetch(new Request(endpoint),s.env);
 assert.deepEqual(await r.json(),{ok:false,signingSecretVerified:false,checkoutPerformed:false});
 const out=await runManagedVerification(event,{async do(){return {ok:false,diagnostic:api,extra:signing};}},s.env,s.fetchImpl);
 assert.equal(out.diagnostic,"verification_internal_error");assert.equal(out.ok,false);
 assert.equal(JSON.stringify(out).includes(api),false);assert.equal(JSON.stringify(out).includes(signing),false);
 assert.equal(s.calls,0);
});

test("timeouts and aborts are distinct from a generic transport failure, without a retry", async () => {
  for (const [name, expected] of [["TimeoutError","provider_timeout"],["AbortError","provider_aborted"],["TypeError","provider_transport_failed"]]) {
    const {env}=setup();
    let calls=0;
    const result=await runManagedVerification(event,step,env,async()=>{
      calls++;
      throw new DOMException("sensitive synthetic message",name);
    });
    assert.equal(calls,1);
    assert.deepEqual(result,{ok:false,checkoutPerformed:false,signingSecretVerified:false,
      eventAccepted:true,stepCompleted:true,diagnostic:expected});
  }
});
