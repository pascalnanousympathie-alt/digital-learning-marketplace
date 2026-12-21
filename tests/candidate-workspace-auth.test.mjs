import {PRIVATE_MEDIA_SCAN_POLICY} from "../config/private-media-scan-policy.js";
import {createHash,createHmac} from "node:crypto";
import {onRequestPost as checkout} from "../functions/api/papi/checkout.js";
import {onRequestGet as status} from "../functions/api/papi/status.js";
import {onRequestPost as webhook} from "../functions/api/webhooks/papi.js";
import {onRequestPost as upload,onRequestPut as putPart,onRequestGet as download,onRequestDelete as abortUpload} from "../functions/api/products/[id]/media.js";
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
  candidateConfigSafe,MEDIA_QA_FIXTURE_TITLE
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
  DB.batch=async statements=>{
    sql.exec("BEGIN IMMEDIATE");
    try {
      const results=[];
      for(const statement of statements) results.push(await statement.run());
      sql.exec("COMMIT");
      return results;
    } catch(error) { sql.exec("ROLLBACK"); throw error; }
  };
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
  const call=async(handler,path,status,{auth=token(),challenge,body,bytes,extra={},params={},origin=CANDIDATE_ORIGIN,binary=false,method}={})=>{
    const headers={...extra,...(auth?{Authorization:"Bearer "+auth}:{}),...(challenge?{"X-Turnstile-Token":challenge}:{}),
      ...(body!==undefined?{"Content-Type":"application/json"}:{})};
    const request=new Request(origin+path,{method:method||(bytes?"PUT":body===undefined?"GET":"POST"),headers,
      ...(bytes?{body:bytes}:body===undefined?{}:{body:JSON.stringify(body)})});
    const response=compiled
      ? await compiled.fetch(request,{...env,ASSETS:{fetch(){throw Error("Unexpected static asset fallback");}}},
          {waitUntil(){},passThroughOnException(){}})
      : await middleware({request,env,next:()=>handler({request,env,params})});
    if(binary){assert.equal(response.status,status,path);return response;}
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

const qaScope={CANDIDATE_QA_USER_ID:randomUUID(),CANDIDATE_QA_PRODUCT_ID:randomUUID(),
  B2_BUCKET:CANDIDATE_BUCKET,B2_S3_ENDPOINT:CANDIDATE_ENDPOINT,
  B2_KEY_ID:"synthetic-key-id",B2_APPLICATION_KEY:"synthetic-application-secret"};
function seedQA(f,media=false){
  const insert=f.sql.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,?)");
  const admin=randomUUID();
  insert.run(admin,"fixture-admin","Test admin","admin");
  insert.run(qaScope.CANDIDATE_QA_USER_ID,"fixture-member","Private buyer","member");
  insert.run(randomUUID(),"fixture-other","Other","member");
  f.sql.prepare("INSERT INTO products (id,owner_user_id,title,category,price_mga,status) VALUES (?,?,?,?,?,?)")
    .run(qaScope.CANDIDATE_QA_PRODUCT_ID,media?qaScope.CANDIDATE_QA_USER_ID:admin,
      media?MEDIA_QA_FIXTURE_TITLE:"Private title","Test",10000,media?"pending":"approved");
}
function mockMultipart(params){
  const authFetch=globalThis.fetch;
  const id=randomUUID(),uploadId="fixture-upload";
  let writes=0,providerCalls=0;
  globalThis.fetch=async(url,options)=>{
    if(!String(url).startsWith(CANDIDATE_ENDPOINT+"/"))return authFetch(url,options);
    providerCalls++;
    const target=new URL(url);
    assert.equal(target.pathname,"/"+CANDIDATE_BUCKET+"/products/"+params.id+"/"+id);
    assert.equal(options.redirect,"manual");
    assert.match(options.headers.get("authorization"),/^AWS4-HMAC-SHA256 /);
    if(target.searchParams.has("uploads"))return new Response("<UploadId>"+uploadId+"</UploadId>");
    assert.equal(target.searchParams.get("uploadId"),uploadId);
    if(options.method==="PUT"){
      writes++;
      return new Response(null,{headers:{etag:"part-"+writes}});
    }
    assert.equal(options.method,"POST");
    return new Response("<ETag>fixture-complete</ETag>");
  };
  return {id,uploadId,get writes(){return writes},get providerCalls(){return providerCalls}};
}
test("media QA refuses wrong fixture product and file metadata before any provider operation",()=>fixture(async f=>{
  seedQA(f,true);
  const params={id:qaScope.CANDIDATE_QA_PRODUCT_ID},path="/api/products/"+params.id+"/media";
  const protocol=path+"?protocol=verified-v1";
  const mediaId=randomUUID(),bytes=new TextEncoder().encode("%PDF-1.7\\n%%EOF");
  const records=PRIVATE_MEDIA_SCAN_POLICY.records;
  const body={action:"create",clientMediaId:mediaId,scanConsentAccepted:true,
    noticeVersion:records.privacyNotice.version,consentVersion:records.sellerConsent.version,
    partHashes:[createHash("sha256").update(bytes).digest("hex")],
    totalSize:bytes.length,filename:"qa.pdf",mimeType:"application/pdf"};
  const authFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async(url,options)=>{
    if(String(url).startsWith(CANDIDATE_ENDPOINT+"/")){calls++;throw Error("Forbidden provider operation");}
    return authFetch(url,options);
  };
  for(const [title,state] of [["Not a QA fixture","pending"],[MEDIA_QA_FIXTURE_TITLE,"draft"],[MEDIA_QA_FIXTURE_TITLE,"approved"]]){
    f.sql.prepare("UPDATE products SET title=?,status=? WHERE id=?").run(title,state,params.id);
    await f.call(upload,protocol,404,{params,body});
    await f.call(putPart,path+"?action=part&uploadId=untrusted&partNumber=1",404,{params,bytes});
    await f.call(download,path+"?transfers=1",404,{params});
    await f.call(abortUpload,path+"?uploadId=untrusted",404,{params,method:"DELETE"});
  }
  f.sql.prepare("UPDATE products SET title=?,status='pending' WHERE id=?").run(MEDIA_QA_FIXTURE_TITLE,params.id);
  for(const change of [{filename:"seller.pdf"},{filename:" qa.pdf"},{mimeType:"application/zip"},
    {filename:"qa.png",mimeType:"image/png"},{totalSize:16*1024*1024+1},
    {filename:"qa.jpg",mimeType:"image/jpeg",cover:true},{filename:"qa.pdf",cover:true}]){
    await f.call(upload,protocol,400,{params,body:{...body,...change}});
  }
  assert.equal(calls,0);
  assert.equal(f.count("media_multipart_uploads"),0);
  assert.equal(f.count("media_assets"),0);
  assert.equal(f.count("media_scan_consents"),0);
},{...qaScope,ACADEMIE_RUNTIME_MODE:"candidate-media-qa-v4",VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"}));

test("media QA checks ownership and verified protocol before storage",()=>fixture(async f=>{
  seedQA(f,true);
  const params={id:qaScope.CANDIDATE_QA_PRODUCT_ID},path="/api/products/"+params.id+"/media";
  const body={action:"create"};
  await f.call(upload,path,401,{auth:null,body,params});
  await f.call(upload,path,404,{auth:token("fixture-other"),body,params});
  await f.call(upload,path,409,{body,params});
  await f.call(upload,path+"?protocol=verified-v1",400,{body,params});
  assert.equal(f.count("media_multipart_uploads"),0);
  const storage=mockMultipart(params);
  const {id,uploadId}=storage;
  const first=new Uint8Array(8*1024*1024);
  first.set(new TextEncoder().encode("%PDF-1.7"));
  const last=new TextEncoder().encode("%%EOF");
  const partHashes=[first,last].map(bytes=>createHash("sha256").update(bytes).digest("hex"));
  const protocol=path+"?protocol=verified-v1";
  const records=PRIVATE_MEDIA_SCAN_POLICY.records;
  const opened=await f.call(upload,protocol,200,{params,body:{action:"create",clientMediaId:id,
    scanConsentAccepted:true,noticeVersion:records.privacyNotice.version,consentVersion:records.sellerConsent.version,
    partHashes,totalSize:first.length+last.length,filename:"qa.pdf",mimeType:"application/pdf"}});
  assert.equal(opened.partCount,2);
  const part=path+"?action=part&uploadId="+uploadId+"&partNumber=";
  await f.call(putPart,part+2,415,{bytes:last,params});
  await f.call(putPart,part+1,415,{bytes:new Uint8Array(first.length),params});
  assert.equal(storage.writes,0);
  // The real migration must continue to reject changes to a verified identity.
  assert.throws(()=>f.sql.prepare("UPDATE media_multipart_uploads SET object_key=? WHERE upload_id=?")
    .run("products/"+params.id+"/"+randomUUID(),uploadId), /Verified multipart identity is immutable/);
  // Seed separate historical transfers through INSERT, without weakening a
  // trigger or changing the valid transfer. These rows have valid manifests
  // and consent, but do not meet the narrower Candidate QA fixture contract.
  const beforeProviderCalls=storage.providerCalls;
  for (const mismatch of ["filename","objectKey"]) {
    const badId=randomUUID(),badUpload="legacy-"+randomUUID();
    const key="products/"+params.id+"/"+(mismatch==="objectKey"?randomUUID():badId);
    f.sql.prepare(`INSERT INTO media_multipart_uploads
      (id, product_id, owner_user_id, media_id, object_key, upload_id, original_filename,
       mime_type, total_size, part_size, uploaded_parts_json, status, cleanup_state,
       scan_consent_accepted, scan_consent_notice_version, scan_consent_version,
       scan_consent_notice_sha256, scan_consent_text_sha256, scan_consent_accepted_at,
       resume_manifest_json, is_cover)
      SELECT ?,product_id,owner_user_id,?,?,?, ?,mime_type,total_size,part_size,'[]','uploading','active',
       scan_consent_accepted,scan_consent_notice_version,scan_consent_version,scan_consent_notice_sha256,
       scan_consent_text_sha256,scan_consent_accepted_at,resume_manifest_json,is_cover
      FROM media_multipart_uploads WHERE upload_id=?`)
      .run(randomUUID(),badId,key,badUpload,mismatch==="filename"?"legacy.pdf":"qa.pdf",uploadId);
    await f.call(upload,protocol,404,{params,body:{action:"resume",mediaId:badId,partHashes}});
    await f.call(putPart,path+"?action=part&uploadId="+badUpload+"&partNumber=1",404,{bytes:first,params});
    await f.call(download,path+"?uploadId="+badUpload,404,{params});
    assert.deepEqual((await f.call(download,path+"?transfers=1",200,{params})).items.map(x=>x.mediaId),[id]);
    await f.call(upload,path,404,{params,body:{action:"complete",uploadId:badUpload}});
    await f.call(abortUpload,path+"?uploadId="+badUpload,404,{params,method:"DELETE"});
    assert.equal(storage.providerCalls,beforeProviderCalls);
    assert.equal(f.sql.prepare("SELECT count(*) AS n FROM media_multipart_uploads WHERE upload_id=?").get(badUpload).n,1);
    // Test-only cleanup in this in-memory SQLite database.
    f.sql.prepare("DELETE FROM media_multipart_uploads WHERE upload_id=?").run(badUpload);
  }
  await f.call(putPart,part+1,200,{bytes:first,params});
  const resumed=await f.call(upload,protocol,200,{params,body:{action:"resume",mediaId:id,partHashes}});
  assert.deepEqual(resumed.uploadedParts,[1]);
  await f.call(putPart,part+2,409,{bytes:new Uint8Array(last.length),params});
  assert.equal(storage.writes,1);
  await f.call(putPart,part+2,200,{bytes:last,params});
  assert.equal((await f.call(putPart,part+2,200,{bytes:last,params})).reused,true);
  assert.equal(storage.writes,2);
  const done=await f.call(upload,path,201,{params,body:{action:"complete",uploadId}});
  assert.equal(done.media.reviewStatus,"pending");
  assert.equal(f.count("media_scan_consents"),1);
  assert.equal(f.count("media_scan_jobs"),0);
  assert.equal(f.count("media_multipart_uploads"),0);
  const fixtureBytes=Buffer.concat([first,last]);
  const authFetch=globalThis.fetch;
  let gets=0, wrongLength=false, shortBody=false;
  globalThis.fetch=async(url,options)=>{
    if (!String(url).startsWith(CANDIDATE_ENDPOINT+"/"))return authFetch(url,options);
    gets++;
    assert.equal(options.method,"GET");
    assert.equal(new URL(url).pathname,"/"+CANDIDATE_BUCKET+"/products/"+params.id+"/"+id);
    return new Response(shortBody?fixtureBytes.subarray(0,8):fixtureBytes,
      {headers:{"content-length":String(fixtureBytes.length+(wrongLength?1:0))}});
  };
  const readPath=path+"?downloadMediaId="+id;
  await f.call(download,readPath,401,{params,auth:null});
  await f.call(download,readPath,404,{params,auth:token("fixture-other")});
  await f.call(download,readPath+"&transfers=1",400,{params});
  assert.equal(gets,0);
  const response=await f.call(download,readPath,200,{params,binary:true});
  assert.equal(response.headers.get("cache-control"),"private, no-store");
  assert.equal(response.headers.get("content-type"),"application/octet-stream");
  assert.match(response.headers.get("content-disposition"),/^attachment;/);
  assert.equal(createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex"),
    createHash("sha256").update(fixtureBytes).digest("hex"));
  wrongLength=true;
  await f.call(download,readPath,409,{params});
  wrongLength=false;shortBody=true;
  await f.call(download,readPath,409,{params});
  shortBody=false;
  assert.equal(gets,3);
  f.sql.prepare("UPDATE products SET title=? WHERE id=?").run("Not a QA fixture",params.id);
  await f.call(download,readPath,404,{params});
  f.sql.prepare("UPDATE products SET title=? WHERE id=?").run(MEDIA_QA_FIXTURE_TITLE,params.id);
  f.sql.prepare("UPDATE media_scan_consents SET revoked_at=accepted_at WHERE media_id=?").run(id);
  await f.call(download,readPath,404,{params});
  assert.equal(gets,3);
  assert.equal(f.count("media_scan_jobs"),0);
  assert.equal(f.sql.prepare("SELECT review_status FROM media_assets WHERE id=?").get(id).review_status,"pending");
},{...qaScope,ACADEMIE_RUNTIME_MODE:"candidate-media-qa-v4",VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"}));

test("Candidate cover requires consent, valid type, verified resume and a single private slot",()=>fixture(async f=>{
  seedQA(f,true);
  const params={id:qaScope.CANDIDATE_QA_PRODUCT_ID},path="/api/products/"+params.id+"/media";
  const storage=mockMultipart(params);
  const {id,uploadId}=storage;
  const bytes=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64");
  const protocol=path+"?protocol=verified-v1";
  const records=PRIVATE_MEDIA_SCAN_POLICY.records;
  const body={action:"create",clientMediaId:id,cover:true,filename:"qa.png",mimeType:"image/png",
    scanConsentAccepted:true,noticeVersion:records.privacyNotice.version,consentVersion:records.sellerConsent.version,
    totalSize:bytes.length,partHashes:[createHash("sha256").update(bytes).digest("hex")]};
  for(const invalid of [{scanConsentAccepted:false},{mimeType:"application/pdf"},{totalSize:5*1024*1024+1}]){
    await f.call(upload,protocol,400,{params,body:{...body,...invalid}});
  }
  assert.equal(f.count("media_multipart_uploads"),0);
  assert.equal((await f.call(upload,protocol,200,{params,body})).cover,true);
  await f.call(putPart,path+"?action=part&uploadId="+uploadId+"&partNumber=1",200,{params,bytes});
  const resume=await f.call(upload,protocol,200,{params,body:{action:"resume",mediaId:id,partHashes:body.partHashes}});
  assert.equal(resume.cover,true);
  assert.deepEqual(resume.uploadedParts,[1]);
  const done=await f.call(upload,path,201,{params,body:{action:"complete",uploadId}});
  assert.equal(done.media.cover,true);
  assert.equal(done.media.reviewStatus,"pending");
  await f.call(upload,protocol,409,{params,body:{...body,clientMediaId:randomUUID()}});
  assert.equal(storage.writes,1);
  assert.equal(f.count("media_assets"),1);
  assert.equal(f.count("media_scan_consents"),1);
  assert.equal(f.count("media_scan_jobs"),0);
},{...qaScope,ACADEMIE_RUNTIME_MODE:"candidate-media-qa-v4",VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"}));

test("Candidate ANQA verifies scope, checkout, signed callback, duplicate and status on SQLite",()=>fixture(async f=>{
  seedQA(f);
  f.sql.prepare("UPDATE products SET price_mga=1000 WHERE id=?").run(qaScope.CANDIDATE_QA_PRODUCT_ID);
  const extra={"Idempotency-Key":"candidate-sandbox-test-001"};
  const path="/api/papi/checkout";
  const body={productId:qaScope.CANDIDATE_QA_PRODUCT_ID,provider:"MVOLA"};
  await f.call(checkout,path,401,{auth:null,body,extra});
  await f.call(checkout,path,403,{auth:token("fixture-other"),body,extra});
  await f.call(checkout,path,403,{body:{...body,provider:"BRED"},extra});
  await f.call(checkout,path,403,{body:{...body,productId:randomUUID()},extra});
  assert.equal(f.count("purchases"),0);
  const authFetch=globalThis.fetch;
  const paymentLink="https://payment-form.papi.mg/ANQA/payments/test";
  const data={amount:1000,currency:"MGA",notificationToken:"synthetic-notification-token",paymentLink,
    isTestMode:true,linkStatus:"ACTIVE",paymentStatus:null,paymentMethod:"MVOLA",linkExpirationDateTime:Date.now()+3600000};
  let created=0;
  globalThis.fetch=async(url,options)=>{
    if(!String(url).startsWith("https://app.papi.mg/engine/api/payment-links"))return authFetch(url,options);
    if(String(url).endsWith("/ANQA-20261213-01")){
      assert.equal(options.method,"GET");
      return Response.json({data:{merchantPaymentReference:"ANQA-20261213-01",isTestMode:true,
        paymentLink:"https://payment-form.papi.mg/ANQA/payments/canary",amount:10000,currency:"MGA",
        linkStatus:"PAID",paymentStatus:"SUCCESS",paymentMethod:"MVOLA"}});
    }
    if(options.method==="POST"){
      const payload=JSON.parse(options.body);
      assert.equal(payload.notificationUrl,CANDIDATE_ORIGIN+"/api/webhooks/papi");
      assert.equal(payload.amount,1000);
      assert.equal(payload.clientName,"Test ANQA");
      assert.equal(payload.description,"Simulation ANQA");
      created++;
      data.merchantPaymentReference=payload.reference;
      return Response.json({data:{...data,paymentReference:payload.reference}});
    }
    return Response.json({data});
  };
  for (const price of [300,10000]) {
    f.sql.prepare("UPDATE products SET price_mga=? WHERE id=?").run(price,body.productId);
    await f.call(checkout,path,409,{body,extra});
  }
  assert.equal(created,0);
  assert.equal(f.count("purchases"),0);
  f.sql.prepare("UPDATE products SET price_mga=1000 WHERE id=?").run(body.productId);
  const order=await f.call(checkout,path,201,{body,extra});
  assert.equal(order.paymentLink,paymentLink);
  assert.equal((await f.call(checkout,path,200,{body,extra})).reused,true);
  await f.call(checkout,path,409,{body,extra:{"Idempotency-Key":"different-anqa-key"}});
  assert.equal(f.count("purchases"),1);
  assert.equal(created,1);
  Object.assign(data,{paymentStatus:"SUCCESS",linkStatus:"PAID",papiPaymentReference:"anqa-fixture-001"});
  const event={paymentStatus:"SUCCESS",paymentMethod:"MVOLA",amount:1000,fee:38,currency:"MGA",
    merchantPaymentReference:data.merchantPaymentReference,paymentReference:data.papiPaymentReference,
    notificationToken:data.notificationToken};
  const timestamp=Math.floor(Date.now()/1000);
  const sig=createHmac("sha256",f.env.PAPI_SANDBOX_SIGNING_SECRET).update(timestamp+"."+JSON.stringify(event)).digest("hex");
  const args={auth:null,body:event,extra:{"x-papi-signature":"t="+timestamp+",v1="+sig}};
  await f.call(webhook,"/api/webhooks/papi",401,{auth:null,body:event});
  assert.equal((await f.call(webhook,"/api/webhooks/papi",200,args)).status,"paid");
  assert.equal((await f.call(webhook,"/api/webhooks/papi",200,args)).duplicate,true);
  const query="/api/papi/status?purchaseId="+order.purchaseId;
  assert.equal((await f.call(status,query,200)).status,"paid");
  await f.call(status,query,404,{auth:token("fixture-other")});
  assert.equal(f.count("purchases"),1);
  const receipt=f.sql.prepare("SELECT net_paid_mga, provider_fee_mga FROM purchases WHERE id=?").get(order.purchaseId);
  assert.equal(receipt.provider_fee_mga,38);
  assert.equal(receipt.net_paid_mga-receipt.provider_fee_mga,962);
  assert.equal(f.count("commission_ledger"),1);
  const entries=f.sql.prepare("SELECT direction, amount_minor FROM wallet_ledger_entries ORDER BY direction").all();
  assert.deepEqual(entries.map(row=>[row.direction,row.amount_minor]),[["credit",1000],["debit",1000]]);
},{...qaScope,ACADEMIE_RUNTIME_MODE:"candidate-papi-sandbox-v4",PAPI_SANDBOX_ONLY:"true",
  PAPI_SANDBOX_SHOP_CODE:"ANQA",PAPI_SANDBOX_API_KEY:"synthetic-sandbox-key",PAPI_SANDBOX_SIGNING_SECRET:"pwhsec_"+"a".repeat(64)}));

test("repeat Candidate login with provisioned referral uses only reads after Turnstile",()=>fixture(async f=>{
  const first=await f.call(me,"/api/me",200,{challenge:"good"});
  const prepare=f.env.DB.prepare;
  let mutations=0;
  f.env.DB.prepare=statement=>{
    if (!/^\s*SELECT\b/i.test(statement)) mutations++;
    return prepare(statement);
  };
  await f.call(me,"/api/me",403,{challenge:"bad"});
  const second=await f.call(me,"/api/me",200,{challenge:"good"});
  assert.deepEqual(second.user,first.user);
  assert.equal(f.challenges(),2);
  assert.equal(mutations,0);
}));

test("ANQA never repeats a provider POST after lost response, even under a new key",()=>fixture(async f=>{
  seedQA(f);
  f.sql.prepare("UPDATE products SET price_mga=1000 WHERE id=?").run(qaScope.CANDIDATE_QA_PRODUCT_ID);
  const path="/api/papi/checkout";
  const body={productId:qaScope.CANDIDATE_QA_PRODUCT_ID,provider:"MVOLA"};
  const extra={"Idempotency-Key":"anqa-once-01"};
  const authFetch=globalThis.fetch;
  let sent=0;
  globalThis.fetch=async(url,options)=>{
    if(!String(url).startsWith("https://app.papi.mg/engine/api/payment-links"))return authFetch(url,options);
    if(options.method==="GET")return Response.json({data:{merchantPaymentReference:"ANQA-20261213-01",
      isTestMode:true,paymentLink:"https://payment-form.papi.mg/ANQA/payments/canary",amount:10000,
      currency:"MGA",linkStatus:"PAID",paymentStatus:"SUCCESS",paymentMethod:"MVOLA"}});
    sent++;
    throw Error("simulated lost response");
  };
  await f.call(checkout,path,503,{body,extra});
  assert.equal(sent,1);
  await f.call(checkout,path,409,{body,extra});
  await f.call(checkout,path,409,{body,extra:{"Idempotency-Key":"anqa-once-02"}});
  const {id}=f.sql.prepare("SELECT id FROM purchases").get();
  await f.call(checkout,path,409,{body:{purchaseId:id},extra});
  assert.equal(sent,1);
  assert.equal(f.count("purchases"),1);
  assert.equal(f.count("papi_payment_attempts"),1);
},{...qaScope,ACADEMIE_RUNTIME_MODE:"candidate-papi-sandbox-v4",PAPI_SANDBOX_ONLY:"true",
  PAPI_SANDBOX_SHOP_CODE:"ANQA",PAPI_SANDBOX_API_KEY:"synthetic-sandbox-key",PAPI_SANDBOX_SIGNING_SECRET:"pwhsec_"+"a".repeat(64)}));
