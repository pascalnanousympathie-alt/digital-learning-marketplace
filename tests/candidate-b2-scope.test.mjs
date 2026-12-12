import test from "node:test";
import assert from "node:assert/strict";
import {assertCandidateB2Authorization,verifyCandidateB2Scope,
  CANDIDATE_BUCKET,CANDIDATE_BUCKET_ID,CANDIDATE_ENDPOINT,CANDIDATE_CAPABILITIES
} from "../scripts/verify-b2-candidate-scope.mjs";
const env={B2_BUCKET:CANDIDATE_BUCKET,B2_S3_ENDPOINT:CANDIDATE_ENDPOINT,
  B2_KEY_ID:"synthetic-key-id",B2_APPLICATION_KEY:"synthetic-application-secret"};
const fixture=()=>({authorizationToken:"synthetic-token",apiInfo:{storageApi:{
  s3ApiUrl:CANDIDATE_ENDPOINT,allowed:{buckets:[{id:CANDIDATE_BUCKET_ID,name:CANDIDATE_BUCKET}],
  namePrefix:"products/",capabilities:["writeFiles","readFiles","deleteFiles"]}}}});
const change=fn=>{const a=fixture();fn(a.apiInfo.storageApi,a);return a;};

test("candidate authorization confirms exact bucket ID/name, prefix, region and minimal capabilities",()=>{
  const result=assertCandidateB2Authorization(fixture());
  assert.deepEqual(result.capabilities,[...CANDIDATE_CAPABILITIES]);
  assert.equal(result.scopeVerified,true);
  assert.equal(result.objectAccessPerformed,false);
  assert.equal(result.storageActivationPerformed,false);
  assert.doesNotMatch(JSON.stringify(result),/synthetic-token|authorizationToken/);
});
test("reject master, historical or multi-bucket keys and wrong prefix or bucket ID",()=>{
  for(const a of [
    change(s=>s.allowed.buckets=null),
    change(s=>s.allowed.buckets.push({id:"other",name:"other"})),
    change(s=>s.allowed.buckets[0].name="academie-numerique-private"),
    change(s=>s.allowed.buckets[0].id="wrong"),
    change(s=>s.allowed.namePrefix=null),
    change(s=>s.allowed.namePrefix="products"),
    change(s=>s.allowed.namePrefix="products/other/")
  ])assert.throws(()=>assertCandidateB2Authorization(a),{code:"B2_SCOPE_MISMATCH"});
});
test("reject extra administration/listing privileges, missing and duplicate capabilities",()=>{
  for(const caps of [["readFiles"],["readFiles","writeFiles","writeFiles"],
    [...CANDIDATE_CAPABILITIES,"writeBuckets"],[...CANDIDATE_CAPABILITIES,"listAllBucketNames"],
    [...CANDIDATE_CAPABILITIES,"listFiles"]]){
    assert.throws(()=>assertCandidateB2Authorization(change(s=>s.allowed.capabilities=caps)),{code:"B2_CAPABILITIES_MISMATCH"});
  }
});
test("reject unexpected provider URL and incomplete response",()=>{
  for(const endpoint of ["http://s3.us-east-005.backblazeb2.com","https://s3.us-west-004.backblazeb2.com",
    CANDIDATE_ENDPOINT+"/other",CANDIDATE_ENDPOINT+".evil.test"])
    assert.throws(()=>assertCandidateB2Authorization(change(s=>s.s3ApiUrl=endpoint)),{code:"B2_ENDPOINT_MISMATCH"});
  assert.throws(()=>assertCandidateB2Authorization(change((s,a)=>delete a.authorizationToken)),{code:"B2_AUTH_INVALID"});
});
test("missing credentials and mismatched target never contact provider",async()=>{
  let calls=0;const fetchImpl=()=>{calls++;throw Error("unexpected");};
  await assert.rejects(verifyCandidateB2Scope({},fetchImpl),{code:"B2_CREDENTIALS_UNAVAILABLE"});
  await assert.rejects(verifyCandidateB2Scope({...env,B2_BUCKET:"legacy"},fetchImpl),{code:"B2_TARGET_MISMATCH"});
  assert.equal(calls,0);
});
test("only a bounded, nonredirecting authorization request; no follow-up object operation",async()=>{
  let calls=0;
  const result=await verifyCandidateB2Scope(env,async(url,init)=>{
    calls++;
    assert.equal(url,"https://api.backblazeb2.com/b2api/v4/b2_authorize_account");
    assert.equal(init.method,"GET");
    assert.equal(init.redirect,"error");
    assert.equal(init.headers.Authorization,"Basic "+Buffer.from(env.B2_KEY_ID+":"+env.B2_APPLICATION_KEY).toString("base64"));
    return Response.json(fixture());
  });
  assert.equal(calls,1);
  assert.equal(result.scopeVerified,true);
  assert.doesNotMatch(JSON.stringify(result),/synthetic/);
});
test("provider errors and malformed or oversized authorization responses cannot leak secrets",async()=>{
  await assert.rejects(verifyCandidateB2Scope(env,async()=>{throw Error(env.B2_APPLICATION_KEY)}),{code:"B2_AUTH_UNAVAILABLE"});
  await assert.rejects(verifyCandidateB2Scope(env,async()=>new Response(env.B2_APPLICATION_KEY,{status:403})),{code:"B2_AUTH_REJECTED"});
  await assert.rejects(verifyCandidateB2Scope(env,async()=>new Response(env.B2_APPLICATION_KEY)),{code:"B2_AUTH_INVALID"});
  await assert.rejects(verifyCandidateB2Scope(env,async()=>new Response("x".repeat(32769))),{code:"B2_AUTH_INVALID"});
});
