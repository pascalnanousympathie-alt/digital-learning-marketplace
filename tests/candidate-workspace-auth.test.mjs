import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {generateKeyPairSync,sign,randomUUID} from "node:crypto";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {onRequest as middleware} from "../functions/api/_middleware.js";
import {onRequestGet as me} from "../functions/api/me.js";
import {onRequestGet as config} from "../functions/api/config.js";
import {onRequestGet as getDraft,onRequestPost as saveDraft} from "../functions/api/me/seller-draft.js";
import {onRequestGet as notes} from "../functions/api/me/seller-notifications.js";
import {
  CANDIDATE_AUTH_MODE,CANDIDATE_STORAGE_MODE,CANDIDATE_ORIGIN,CANDIDATE_FLAGS,CANDIDATE_TURNSTILE_SITE_KEY,CANDIDATE_GOOGLE_CLIENT_ID,
  candidateConfigSafe
} from "../functions/_shared/candidate-workspace-mode.js";
import {CANDIDATE_BUCKET,CANDIDATE_ENDPOINT} from "../functions/_shared/candidate-storage-scope.js";
import {onRequestGet as health} from "../functions/api/health.js";

const clientId=CANDIDATE_GOOGLE_CLIENT_ID;
const compiledPath=process.env.CANDIDATE_AUTH_COMPILED_WORKER;
let compiled;
if(compiledPath){
  assert.equal(process.env.CI,"true","Compiled integration is CI-only");
  compiled=(await import(pathToFileURL(resolve(compiledPath)).href)).default;
  assert.equal(typeof compiled?.fetch,"function");
}
const legacyId="831223867098-a8u2143uop23711vvjlegh364570imvj.apps.googleusercontent.com";
const hostname=new URL(CANDIDATE_ORIGIN).hostname;
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"candidate-fixture",alg:"RS256",use:"sig"};
const flags={...CANDIDATE_FLAGS,SELLER_WORKSPACE_ENABLED:"true"};
function settings(DB) {
  return {DB,...flags,ACADEMIE_RUNTIME_MODE:CANDIDATE_AUTH_MODE,
    GOOGLE_CLIENT_ID:clientId,TURNSTILE_SITE_KEY:CANDIDATE_TURNSTILE_SITE_KEY,
    TURNSTILE_SECRET_KEY:"synthetic-secret-not-real",TURNSTILE_ALLOWED_HOSTNAME:hostname};
}
function token(sub="fixture-member",aud=clientId){
  const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url"),now=Math.floor(Date.now()/1000);
  const input=enc({alg:"RS256",kid:jwk.kid})+"."+enc({iss:"https://accounts.google.com",aud,sub,
    email_verified:true,name:"Synthetic member",iat:now,exp:now+300,role:"admin"});
  return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
}
test("authenticated mode needs a dedicated audience and exact dedicated widget, no legacy provider",()=>{
  const env=settings({prepare(){}});
  assert.equal(candidateConfigSafe(env),true);
  for(const wrong of [
    {GOOGLE_CLIENT_ID:legacyId},{GOOGLE_CLIENT_ID:"123456789012-unrelatedfixture.apps.googleusercontent.com"},{GOOGLE_CLIENT_ID:""},{GOOGLE_CLIENT_ID:"not-an-oauth-id"},
    {TURNSTILE_SITE_KEY:"legacy-key"},{TURNSTILE_SECRET_KEY:""},{GOOGLE_CLIENT_SECRET:"not-needed"},
    {SELLER_WORKSPACE_ENABLED:"false"},{VERIFIED_MULTIPART_RESUME_ENABLED:"true"},
    {B2_BUCKET:"legacy-bucket"},{MEDIA_SCAN_RUNNER_SECRET:"legacy"},
    {PAPI_SANDBOX_API_KEY:"legacy"}
  ])assert.equal(candidateConfigSafe({...env,...wrong}),false,JSON.stringify(Object.keys(wrong)));
});

async function fixture(fn,overrides={}){
  const sql=new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT UNIQUE)");
  const dir=new URL("../migrations/",import.meta.url);
  for(const [i,name] of readdirSync(dir).filter(n=>/^\d+.*\.sql$/.test(n)).sort().entries()){
    sql.exec(readFileSync(new URL(name,dir),"utf8"));
    sql.prepare("INSERT INTO d1_migrations VALUES(?,?)").run(i+1,name);
  }
  const DB={prepare(statement){let args=[];return{bind(...values){args=values;return this;},
    async first(){return sql.prepare(statement).get(...args)??null;},
    async all(){return{results:sql.prepare(statement).all(...args)};},
    async run(){return{meta:{changes:Number(sql.prepare(statement).run(...args).changes)}};}}}};
  const env={...settings(DB),...overrides};
  const original=globalThis.fetch;let verifiedChallenges=0;
  globalThis.fetch=async(url,options)=>{
    if(url==="https://www.googleapis.com/oauth2/v3/certs")return Response.json({keys:[jwk]});
    assert.equal(url,"https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const form=new URLSearchParams(options.body);
    assert.equal(form.get("secret"),env.TURNSTILE_SECRET_KEY);
    const challenge=form.get("response");
    if(challenge==="good")verifiedChallenges++;
    return Response.json({success:challenge==="good"||challenge==="subdomain",
      hostname:challenge==="subdomain"?"nested."+hostname:hostname,action:"login"});
  };
  const count=table=>sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n;
  const call=async(handler,path,status,{auth=token(),challenge,body,origin=CANDIDATE_ORIGIN}={})=>{
    const headers={...(auth?{Authorization:"Bearer "+auth}:{}),...(challenge?{"X-Turnstile-Token":challenge}:{}),
      ...(body!==undefined?{"Content-Type":"application/json"}:{})};
    const request=new Request(origin+path,{method:body===undefined?"GET":"POST",headers,
      ...(body===undefined?{}:{body:JSON.stringify(body)})});
    const response=compiled
      ? await compiled.fetch(request,{...env,ASSETS:{fetch(){throw Error("Unexpected static asset fallback");}}},
          {waitUntil(){},passThroughOnException(){}})
      : await middleware({request,env,next:()=>handler({request,env})});
    const data=await response.json();
    assert.equal(response.status,status,path+" "+JSON.stringify(data));
    assert.doesNotMatch(JSON.stringify(data),/synthetic-secret-not-real|auth_subject|private_object_key/);
    return data;
  };
  try{await fn({sql,env,call,count,challenges:()=>verifiedChallenges});}
  finally{globalThis.fetch=original;sql.close();}
}
test("real SQLite candidate login requires challenge before enrollment; signed token claims cannot grant roles",()=>fixture(async f=>{
  const before=f.count("users");
  const flags=await f.call(config,"/api/config",200,{auth:null});
  assert.equal(flags.candidateMetadataOnly,true);
  assert.equal(flags.sellerWorkspaceEnabled,true);
  assert.equal(flags.productCoversEnabled,false);
  assert.equal(flags.papiSandboxPaymentsEnabled,false);
  await f.call(getDraft,"/api/me/seller-draft",401,{auth:null});
  await f.call(getDraft,"/api/me/seller-draft",401);
  await f.call(notes,"/api/me/seller-notifications",401);
  await f.call(me,"/api/me",401,{auth:token("fixture-member",legacyId),challenge:"good"});
  await f.call(me,"/api/me",403);
  await f.call(me,"/api/me",403,{challenge:"bad"});
  await f.call(me,"/api/me",403,{challenge:"subdomain"});
  assert.equal(f.count("users"),before);
  assert.equal(f.count("referral_codes"),0);
  const logged=await f.call(me,"/api/me",200,{challenge:"good"});
  assert.equal(logged.user.role,"member");
  assert.equal(logged.user.canSubmitFormation,false);
  assert.equal(logged.user.paidCourseCount,0);
  assert.ok(logged.user.referralCode);
  assert.equal(f.count("users"),before+1);
  assert.equal(f.count("referral_codes"),1);
  assert.equal(f.challenges(),1);
  assert.equal((await f.call(getDraft,"/api/me/seller-draft",200)).draft,null);
  await f.call(saveDraft,"/api/me/seller-draft",403,{body:{id:randomUUID(),revision:0,
    title:"Fixture",description:"Text",category:"Numérique",priceMga:5000}});
  assert.equal(f.count("seller_drafts"),0);
  assert.equal(f.count("products"),0);
  assert.equal(f.count("media_assets"),0);
  assert.equal((await f.call(notes,"/api/me/seller-notifications",200)).unreadCount,0);
  const again=await f.call(me,"/api/me",200,{challenge:"good"});
  assert.equal(again.user.id,logged.user.id);
  assert.equal(again.user.referralCode,logged.user.referralCode);
  assert.equal(f.count("users"),before+1);
  assert.equal(f.count("referral_codes"),1);
}));
test("authenticated candidate permits only owner-scoped metadata and blocks every provider route",()=>fixture(async f=>{
  const unreachable=()=>{throw Error("Blocked handler was invoked");};
  for(const path of ["/api/products","/api/admin/moderation","/api/internal/media-scan-claim","/api/papi/checkout",
    "/api/me/withdrawals","/api/products/10000000-0000-4000-8000-000000000001/media"])
    await f.call(unreachable,path,503,{body:{}});
  await f.call(unreachable,"/api/me/wallet",503);
  await f.call(unreachable,"/api/me",503,{origin:"https://hash-fixture.academie-numerique-candidate.pages.dev"});
  await f.call(unreachable,"/api/me/seller-draft",503,{origin:"https://evil.example",body:{}});
  // Only a synthetic database-assigned admin is used to exercise draft
  // persistence; this does not grant any real account administrator rights.
  const owner=randomUUID();
  f.sql.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,?)").run(owner,"fixture-owner","Owner","admin");
  const body={id:randomUUID(),revision:0,title:"Private fixture",description:"Metadata only",category:"Numérique",priceMga:5000};
  const saved=await f.call(saveDraft,"/api/me/seller-draft",201,{auth:token("fixture-owner"),body});
  assert.equal(saved.draft.revision,1);
  assert.equal((await f.call(getDraft,"/api/me/seller-draft",200,{auth:token("fixture-owner")})).draft.id,body.id);
  await f.call(getDraft,"/api/me/seller-draft",401,{auth:token("another-fixture")});
  await f.call(me,"/api/me",200,{auth:token("another-fixture"),challenge:"good"});
  assert.equal((await f.call(getDraft,"/api/me/seller-draft",200,{auth:token("another-fixture")})).draft,null);
  assert.equal(f.count("seller_drafts"),1);
  assert.equal(f.count("media_assets"),0);
}));

test("storage mode on real SQLite preserves login/metadata rights and makes no B2 object request",()=>fixture(async f=>{
  const result=await f.call(health,"/api/health",200,{auth:null});
  assert.equal(result.storage,"configured");
  assert.equal(result.storageProvider,"b2");
  const flags=await f.call(config,"/api/config",200,{auth:null});
  assert.equal(flags.candidateMetadataOnly,true);
  assert.equal(flags.sellerWorkspaceEnabled,true);
  const before=f.count("users");
  await f.call(me,"/api/me",403);
  assert.equal(f.count("users"),before);
  const logged=await f.call(me,"/api/me",200,{challenge:"good"});
  assert.equal(logged.user.role,"member");
  assert.equal(logged.user.canSubmitFormation,false);
  assert.equal(f.count("users"),before+1);
  assert.equal((await f.call(getDraft,"/api/me/seller-draft",200)).draft,null);
  await f.call(()=>{throw Error("Provider route reached");},"/api/products",503,{body:{}});
  await f.call(()=>{throw Error("Provider route reached");},"/api/products/10000000-0000-4000-8000-000000000001/media",503,{body:{}});
  assert.equal(f.count("products"),0);
  assert.equal(f.count("media_assets"),0);
},{
  ACADEMIE_RUNTIME_MODE:CANDIDATE_STORAGE_MODE,B2_BUCKET:CANDIDATE_BUCKET,B2_S3_ENDPOINT:CANDIDATE_ENDPOINT,
  B2_KEY_ID:"synthetic-key-id",B2_APPLICATION_KEY:"synthetic-application-secret"
}));
