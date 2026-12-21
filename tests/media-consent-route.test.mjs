import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {readFileSync} from "node:fs";
import {generateKeyPairSync,sign,randomUUID} from "node:crypto";
import {createConsentLab,offer} from "./fixtures/consent-renewal-lab.mjs";
import {PRIVATE_MEDIA_SCAN_POLICY} from "../config/private-media-scan-policy.js";
import * as draft from "../functions/api/me/media-consent.js";

const sql=readFileSync(new URL("../docs/proposals/consent-renewal.sql",import.meta.url),"utf8");
const media=randomUUID(),product=randomUUID();
const policy=structuredClone(PRIVATE_MEDIA_SCAN_POLICY);
policy.status="approved";
for(const r of Object.values(policy.records))r.status="approved";
Object.assign(policy.records.privacyNotice,{version:offer.noticeVersion,draftFr:"Synthetic disclosure for local QA only"});
Object.assign(policy.records.sellerConsent,{version:offer.consentVersion,draftFr:"Synthetic opt-in for local QA only"});
const moduleUrl=new URL("../functions/api/me/media-consent.js?fixture",import.meta.url);
const hooks=registerHooks({resolve(name,ctx,next){
  if(ctx.parentURL===moduleUrl.href && name==="../../../config/private-media-scan-policy.js")
    return {shortCircuit:true,url:"data:text/javascript;base64,"+Buffer.from(
      "export const PRIVATE_MEDIA_SCAN_POLICY="+JSON.stringify(policy)).toString("base64")};
  return next(name,ctx);
}});
let approved;
try {approved=await import(moduleUrl.href);} finally {hooks.deregister();}

const client="123456789012-synthetic.apps.googleusercontent.com";
const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"decision",alg:"RS256",use:"sig"};
function token(sub){
  const enc=data=>Buffer.from(JSON.stringify(data)).toString("base64url"), now=Math.floor(Date.now()/1000);
  const input=enc({alg:"RS256",kid:jwk.kid})+"."+enc({iss:"https://accounts.google.com",aud:client,
    sub,email_verified:true,name:"QA",iat:now,exp:now+300});
  return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
}
function setup(t){
  t.mock.method(globalThis,"fetch",async()=>Response.json({keys:[jwk]}));
  const {db,rollback}=createConsentLab();
  t.after(()=>db.close());
  rollback();
  db.exec(sql);
  db.prepare("INSERT INTO products(id,owner_user_id,title,category,price_mga) VALUES (?,'owner','Fixture','QA',1000)").run(product);
  db.prepare(`INSERT INTO media_assets(id,product_id,media_type,private_object_key,original_filename,mime_type,byte_size)
    VALUES (?,?,'pdf','qa/file','file.pdf','application/pdf',100)`).run(media,product);
  db.prepare(`INSERT INTO media_scan_consents(id,media_id,seller_user_id,notice_version,consent_version,
    notice_text_sha256,consent_text_sha256,accepted_at) SELECT 'prior',?,seller_user_id,notice_version,consent_version,
    notice_text_sha256,consent_text_sha256,accepted_at FROM media_scan_consents WHERE id='draft-a'`).run(media);
  const statement=(sql,args=[])=>({
    bind:(...params)=>statement(sql,params),
    first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),
    run:()=>db.prepare(sql).run(...args)
  });
  const DB={prepare:statement,async batch(statements){
    db.exec("SAVEPOINT batch");
    try {const result=statements.map(s=>s.all());db.exec("RELEASE batch");return result;}
    catch(e){db.exec("ROLLBACK TO batch; RELEASE batch");throw e;}
  }};
  const env={DB,GOOGLE_CLIENT_ID:client,SELLER_WORKSPACE_ENABLED:"true",MEDIA_CONSENT_DECISIONS_ENABLED:"true",
    ...Object.fromEntries(policy.approvals.map(k=>[k,"true"])),PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION:offer.noticeVersion,
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION:offer.consentVersion,PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF:"fixture",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID:"fixture",PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID:"fixture"};
  function call({body,query="media="+media,user="owner",route=approved,origin="https://example.invalid"}={}){
    const request=new Request("https://example.invalid/api/me/media-consent?"+query,{method:body?"POST":"GET",
      headers:{origin,"content-type":"application/json",...(user?{authorization:"Bearer "+token(user)}:{})},
      body:JSON.stringify(body)});
    return route[body?"onRequestPost":"onRequestGet"]({request,env});
  }
  const install=()=>db.prepare("INSERT INTO media_consent_policy VALUES(1,?,?,?,?)")
    .run(offer.noticeVersion,offer.consentVersion,offer.noticeHash,offer.consentHash);
  const withdraw={media,priorId:"prior",priorRevokedAt:null,requestId:randomUUID(),decision:"withdraw"};
  const renew={...withdraw,requestId:randomUUID(),decision:"renew",accepted:true,...offer};
  return {db,env,call,install,withdraw,renew};
}

test("authenticated owner scope, metadata minimization and schema gates",async t=>{
  const {db,env,call,withdraw}=setup(t);
  assert.equal((await call({user:null})).status,401);
  assert.equal((await call({user:null,body:withdraw})).status,401);
  assert.equal((await call({user:"other"})).status,404);
  assert.equal((await call({user:"other",body:withdraw})).status,404);
  const query="product="+product;
  assert.deepEqual(await (await call({query,user:"other"})).json(),{items:[]});
  const result=await call({query});
  assert.equal(result.headers.get("cache-control"),"no-store");
  assert.deepEqual(await result.json(),{items:[{media,filename:"file.pdf"}]});
  assert.equal((await call({body:withdraw,origin:"https://other.invalid"})).status,403);
  assert.equal((await call({body:{...withdraw,actor:"owner"}})).status,400);
  assert.equal((await call({body:{...withdraw,media:randomUUID()}})).status,400);
  env.MEDIA_CONSENT_DECISIONS_ENABLED="false";
  assert.equal((await call()).status,503);
  env.MEDIA_CONSENT_DECISIONS_ENABLED="true";
  db.exec("DROP TRIGGER consent_cancel_jobs");
  assert.equal((await call({body:withdraw})).status,503);
});

test("no renewal under absent, draft, revoked or text-mismatched policy",async t=>{
  const {db,call,install,renew,env}=setup(t);
  assert.equal((await call({body:renew})).status,409);
  install();
  assert.equal((await call({route:draft,body:renew})).status,409);
  env.PRIVATE_MEDIA_SCAN_OWNER_APPROVED="false";
  assert.equal((await call({body:renew})).status,409);
  env.PRIVATE_MEDIA_SCAN_OWNER_APPROVED="true";
  for(const field of ["notice_hash","consent_hash"]){
    db.exec("UPDATE media_consent_policy SET "+field+"='"+ "0".repeat(64)+"'");
    assert.equal((await (await call()).json()).offer,null);
    assert.equal((await call({body:renew})).status,409);
    db.exec("DELETE FROM media_consent_policy");install();
  }
  assert.equal((await call({body:{...renew,accepted:false}})).status,400);
  assert.equal((await call({body:{...renew,noticeHash:"0".repeat(64)}})).status,409);
  assert.equal(db.prepare("SELECT count(*) n FROM media_consent_decisions").get().n,0);
});

test("competing decisions, receipt replay, stale state and withdrawal with no policy",async t=>{
  const {db,call,install,renew,withdraw}=setup(t);
  install();
  const current=await (await call()).json();
  assert.equal(current.offer.noticeText,policy.records.privacyNotice.draftFr);
  const choices=[renew,{...renew,requestId:randomUUID()}];
  const responses=await Promise.all(choices.map(body=>call({body})));
  assert.deepEqual(responses.map(x=>x.status).sort(),[200,409]);
  const receipt=await responses.find(x=>x.ok).json();
  assert.deepEqual(await (await call({body:{...renew,requestId:receipt.requestId}})).json(),receipt);
  const priorId=receipt.requestId;
  assert.equal((await call({body:{...withdraw,requestId:priorId}})).status,409);
  assert.equal((await call({body:{...withdraw,priorId,requestId:receipt.requestId}})).status,400);
  assert.equal((await call({body:withdraw})).status,409);
  db.exec("DELETE FROM media_consent_policy");
  const body={...withdraw,priorId};
  const removed=await call({body,route:draft});
  assert.equal(removed.status,200);
  const proof=await removed.json();
  assert.deepEqual(await (await call({body})).json(),proof);
  assert.deepEqual(await (await call()).json(),{media,priorId,priorRevokedAt:proof.decidedAt,offer:null});
  install();
  assert.equal((await call({body:{...renew,priorId,requestId:randomUUID()}})).status,409);
  assert.equal((await call({body:{...renew,priorId,priorRevokedAt:proof.decidedAt,requestId:randomUUID()}})).status,200);
  assert.equal(db.prepare("SELECT count(*) n FROM media_scan_consents WHERE media_id=? AND revoked_at IS NULL").get(media).n,1);
});
