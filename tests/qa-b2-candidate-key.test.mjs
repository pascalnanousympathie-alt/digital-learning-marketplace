import test from 'node:test';
import assert from 'node:assert/strict';
import {checkDedicatedKey} from '../scripts/qa-b2-candidate-key.mjs';
import {verifyCandidateB2Scope,CANDIDATE_BUCKET as bucket,CANDIDATE_BUCKET_ID as id,CANDIDATE_ENDPOINT as endpoint,CANDIDATE_PREFIX as prefix,CANDIDATE_CAPABILITIES as caps} from '../scripts/verify-b2-candidate-scope.mjs';
const creds=Object.freeze({B2_KEY_ID:'x'.repeat(14),B2_APPLICATION_KEY:'y'.repeat(24)});
const target={B2_BUCKET:bucket,B2_S3_ENDPOINT:endpoint};
function reply(overrides={}) {
  return Response.json({authorizationToken:'synthetic',apiInfo:{storageApi:{s3ApiUrl:endpoint,
    allowed:{buckets:[{name:bucket,id}],namePrefix:prefix,capabilities:caps,...overrides}}}});
}
for(const [source,extra] of [['contract',{}],['environment',target]]) test(source,async()=>{
  let calls=0;
  const result=await checkDedicatedKey({...creds,...extra},async(url,opt)=>{
    calls++;
    assert.equal(url,'https://api.backblazeb2.com/b2api/v4/b2_authorize_account');
    assert.equal(opt.method,'GET');
    assert.equal(opt.redirect,'error');
    return reply();
  });
  assert.equal(calls,1);
  assert.deepEqual(result,{scopeVerified:true,objectAccessPerformed:false,targetSource:source,remoteBindingVerified:false});
});
for(const [label,extra] of [['partial',{B2_BUCKET:bucket}],['empty',{B2_BUCKET:'',B2_S3_ENDPOINT:''}],['wrong',{...target,B2_BUCKET:'other'}]]) test(label,async()=>{
  let calls=0;
  await assert.rejects(checkDedicatedKey({...creds,...extra},()=>calls++),{code:'B2_TARGET_MISMATCH'});
  assert.equal(calls,0);
});
test('strict verifier unchanged',()=>assert.rejects(verifyCandidateB2Scope(creds,()=>assert.fail()),{code:'B2_TARGET_MISMATCH'}));
test('broader permissions rejected',()=>assert.rejects(checkDedicatedKey(creds,()=>reply({capabilities:[...caps,'listFiles']})),{code:'B2_CAPABILITIES_MISMATCH'}));
test('other bucket rejected',()=>assert.rejects(checkDedicatedKey(creds,()=>reply({buckets:[{name:bucket,id:'other'}]})),{code:'B2_SCOPE_MISMATCH'}));
test('missing credentials',()=>assert.rejects(checkDedicatedKey({},()=>assert.fail()),{code:'B2_CREDENTIALS_UNAVAILABLE'}));
