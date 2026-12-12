import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { onRequestGet, onRequestPost, onRequestPut } from "../functions/api/products/[id]/media.js";
import { canonicalManifest, VERIFIED_PART_SIZE, sha256Bytes } from "../functions/_shared/verified-multipart.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";
import { onRequestGet as getCover } from "../functions/api/products/[id]/cover.js";
import { onRequestGet as getCatalogue, onRequestPost as createProduct } from "../functions/api/products.js";
import { onRequestGet as getPlan } from "../functions/api/products/[id]/plan.js";
import { onRequestGet as getDetail } from "../functions/api/products/[id].js";
import { onRequestGet as getDeposits } from "../functions/api/me/seller-deposits.js";
import { onRequestGet as getLibrary } from "../functions/api/me/purchases.js";
import { onRequestGet as downloadMedia } from "../functions/api/purchases/[id]/media/[mediaId].js";
import { onRequestPost as moderate } from "../functions/api/admin/moderation.js";

const clientId = "synthetic-verified-resume.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "verified-resume-fixture", alg: "RS256", use: "sig" };
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const first = Buffer.alloc(VERIFIED_PART_SIZE, 65);
first.write("%PDF-1.7");
const last = Buffer.from("tail-data");
const hashes = [hash(first), hash(last)];
const size = first.length + last.length;

function token(sub) {
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const now = Math.floor(Date.now()/1000);
  const input = encode({ alg:"RS256",kid:jwk.kid })+"."+encode({
    iss:"https://accounts.google.com",aud:clientId,sub,email:sub+"@example.test",
    email_verified:true,iat:now,exp:now+600
  });
  return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
}
function fixture({ migrate = true, initialProduct = true } = {}) {
  const sql = new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../migrations/",import.meta.url);
  for (const name of readdirSync(dir).filter(n => /^\d+.*\.sql$/.test(n)).sort()) {
    if (!migrate && name >= "0021_") continue;
    sql.exec(readFileSync(new URL(name,dir),"utf8"));
  }
  const productId=randomUUID(),owner=randomUUID(),other=randomUUID();
  sql.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,'admin')").run(owner,"owner-fixture","Owner");
  sql.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,'admin')").run(other,"other-fixture","Other");
  if(initialProduct)sql.prepare("INSERT INTO products(id,owner_user_id,title,description,category,price_mga,status) VALUES(?,?,?,?,?,?,'pending')").run(productId,owner,"Verified fixture","Synthetic file only","Numérique",5000);
  const adapter={
    prepare(statement) {
      let args=[];
      const run=()=>({meta:{changes:Number(sql.prepare(statement).run(...args).changes)}});
      return {bind(...values){args=values;return this;},async first(){return sql.prepare(statement).get(...args)??null;},async all(){return{results:sql.prepare(statement).all(...args)};},async run(){return run();},_run:run};
    },
    async batch(statements) {
      sql.exec("BEGIN IMMEDIATE");
      try { const rows=statements.map(s=>s._run());sql.exec("COMMIT");return rows; }
      catch(e){sql.exec("ROLLBACK");throw e;}
    }
  };
  const state={allocations:0,puts:0,completions:0,uploads:new Map(),objects:new Map(),barrier:null,arrivals:0};
  const MEDIA_BUCKET={
    async createMultipartUpload(key){
      const uploadId="fixture-provider-"+(++state.allocations);
      state.uploads.set(uploadId,{key,parts:new Map()});
      return {uploadId,abort:async()=>state.uploads.delete(uploadId)};
    },
    resumeMultipartUpload(key,uploadId){
      const u=state.uploads.get(uploadId);
      assert.equal(u?.key,key);
      return {
        async uploadPart(partNumber,bytes){
          state.puts++;
          const copy=Buffer.from(bytes),etag=hash(copy);
          u.parts.set(partNumber,{copy,etag});
          if(state.barrier){state.arrivals++;if(state.arrivals===2)state.release();await state.barrier;}
          return {partNumber,etag};
        },
        async complete(parts){
          assert.ok(parts.length>0);assert.equal(parts.length,u.parts.size);
          for(const part of parts){assert.deepEqual(Object.keys(part).sort(),["etag","partNumber"]);assert.equal(part.etag,u.parts.get(part.partNumber).etag);}
          state.completions++;
          state.objects.set(key,Buffer.concat(parts.map(part=>u.parts.get(part.partNumber).copy)));
          state.uploads.delete(uploadId);
        },
        async abort(){state.uploads.delete(uploadId);}
      };
    },
    async get(key){state.reads=(state.reads||0)+1;const bytes=state.objects.get(key);return bytes?{size:bytes.length,body:new Response(bytes).body}:null;},
    async delete(key){state.objects.delete(key);}
  };
  const env={DB:adapter,GOOGLE_CLIENT_ID:clientId,MEDIA_BUCKET,VERIFIED_MULTIPART_RESUME_ENABLED:"true"};
  const path="/api/products/"+productId+"/media";
  async function call(method,query="",body,who="owner-fixture",expected=200) {
    const headers=new Headers();
    if(who)headers.set("Authorization","Bearer "+token(who));
    if(method==="POST")headers.set("Content-Type","application/json");
    const request=new Request("https://marketplace.test"+path+query,{method,headers,...(body===undefined?{}:{body:method==="POST"?JSON.stringify(body):body})});
    const handler={GET:onRequestGet,POST:onRequestPost,PUT:onRequestPut}[method];
    const response=await handler({request,env,params:{id:productId}});
    assert.equal(response.status,expected,method+" "+query+" "+await response.clone().text());
    return response.json();
  }
  function createBody(mediaId=randomUUID(),partHashes=hashes){
    return {action:"create",clientMediaId:mediaId,filename:"fixture.pdf",mimeType:"application/pdf",totalSize:size,partHashes,
      scanConsentAccepted:true,noticeVersion:PRIVATE_MEDIA_SCAN_POLICY.records.privacyNotice.version,consentVersion:PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent.version};
  }
  return {sql,env,state,call,createBody,productId,owner};
}
async function withFixture(fn,options){
  const f=fixture(options),original=globalThis.fetch;
  globalThis.fetch=async (url,options)=>{
    if(url==="https://challenges.cloudflare.com/turnstile/v0/siteverify"){
      assert.equal(new URLSearchParams(options.body).get("response"),"plan-fixture");
      return Response.json({success:true,hostname:"marketplace.test",action:"seller_submission"});
    }
    assert.equal(url,"https://www.googleapis.com/oauth2/v3/certs");
    return Response.json({keys:[jwk]},{headers:{"cache-control":"max-age=300"}});
  };
  try{return await fn(f);}finally{globalThis.fetch=original;f.sql.close();}
}
const protocol="?protocol=verified-v1";
const partQuery=(uploadId,n)=>"?action=part&uploadId="+encodeURIComponent(uploadId)+"&partNumber="+n;
const stateQuery=uploadId=>"?uploadId="+encodeURIComponent(uploadId);

test("verified multipart manifest commits to every ordered chunk including final bytes",async()=>{
  assert.equal(await sha256Bytes(last),hashes[1]);
  assert.equal(canonicalManifest(hashes,size,VERIFIED_PART_SIZE),JSON.stringify(hashes));
  assert.throws(()=>canonicalManifest(hashes.slice(0,1),size,VERIFIED_PART_SIZE));
  assert.throws(()=>canonicalManifest(["a".repeat(64)],2*1024*1024*1024+1,VERIFIED_PART_SIZE));
  assert.throws(()=>canonicalManifest(["G".repeat(64),hashes[1]],size,VERIFIED_PART_SIZE));
  assert.throws(()=>canonicalManifest(hashes,size,VERIFIED_PART_SIZE/2));
});
test("verified resume gate and missing migration allocate nothing; legacy create still works",async()=>withFixture(async f=>{
  f.env.VERIFIED_MULTIPART_RESUME_ENABLED="false";
  await f.call("POST",protocol,f.createBody(),"owner-fixture",503);
  f.env.VERIFIED_MULTIPART_RESUME_ENABLED="true";
  await f.call("POST",protocol,f.createBody(),"owner-fixture",503);
  assert.equal(f.state.allocations,0);
  const legacy=f.createBody();delete legacy.partHashes;
  await f.call("POST","",legacy);
  assert.equal(f.state.allocations,1);
},{migrate:false}));
test("verified resume uses owner-scoped immutable manifest, rejects altered bytes, and completes exact file",async()=>withFixture(async f=>{
  const body=f.createBody();
  await f.call("POST",protocol,{...body,partHashes:[hashes[0]]},"owner-fixture",400);
  await f.call("POST",protocol,{...body,scanConsentAccepted:false},"owner-fixture",400);
  assert.equal(f.state.allocations,0);
  const created=await f.call("POST",protocol,body);
  assert.equal(created.verifiedResume,true);
  const {uploadId,mediaId}=created;
  assert.equal(f.state.allocations,1);
  assert.equal((await f.call("POST",protocol,body)).uploadId,uploadId);
  await f.call("POST",protocol,{...body,partHashes:[hashes[0],"a".repeat(64)]},"owner-fixture",409);
  const downgrade={...body};delete downgrade.partHashes;
  await f.call("POST","",downgrade,"owner-fixture",409);
  assert.equal(f.state.allocations,1);
  assert.throws(()=>f.sql.prepare("UPDATE media_multipart_uploads SET resume_manifest_json=NULL WHERE media_id=?").run(mediaId));
  assert.throws(()=>f.sql.prepare("UPDATE media_multipart_uploads SET uploaded_parts_json=? WHERE media_id=?").run(JSON.stringify([{partNumber:1,etag:"forged"}]),mediaId));
  const wrong=Buffer.from(first);wrong[10]^=1;
  await f.call("PUT",partQuery(uploadId,1),wrong,"owner-fixture",409);
  await f.call("PUT",partQuery(uploadId,1),first,"other-fixture",404);
  assert.equal(f.state.puts,0);
  await f.call("PUT",partQuery(uploadId,1),first);
  assert.equal(f.state.puts,1);
  assert.throws(()=>f.sql.prepare("UPDATE media_multipart_uploads SET uploaded_parts_json=? WHERE media_id=?").run("[]",mediaId));
  assert.equal((await f.call("PUT",partQuery(uploadId,1),first)).reused,true);
  assert.equal(f.state.puts,1);
  const list=await f.call("GET","?transfers=1");
  assert.deepEqual(list.items,[{mediaId,filename:"fixture.pdf",totalSize:size,partSize:VERIFIED_PART_SIZE,partCount:2,uploadedCount:1}]);
  assert.doesNotMatch(JSON.stringify(list),/fixture-provider|resume_manifest_json|object_key|sha256/);
  await f.call("GET","?transfers=1",undefined,"other-fixture",404);
  await f.call("GET","?transfers=1",undefined,null,401);
  const resume={action:"resume",mediaId,partHashes:hashes};
  await f.call("POST",protocol,resume,"other-fixture",404);
  await f.call("POST",protocol,{...resume,partHashes:[hashes[0],"b".repeat(64)]},"owner-fixture",409);
  const resumed=await f.call("POST",protocol,resume);
  assert.equal(resumed.uploadId,uploadId);assert.deepEqual(resumed.uploadedParts,[1]);
  await f.call("POST","",{action:"complete",uploadId},"owner-fixture",409);
  await f.call("PUT",partQuery(uploadId,2),Buffer.alloc(last.length,1),"owner-fixture",409);
  assert.equal(f.state.puts,1);
  f.env.VERIFIED_MULTIPART_RESUME_ENABLED="false";
  await f.call("PUT",partQuery(uploadId,2),last,"owner-fixture",409);
  f.env.VERIFIED_MULTIPART_RESUME_ENABLED="true";
  await f.call("PUT",partQuery(uploadId,2),last);
  const completed=await f.call("POST","",{action:"complete",uploadId},"owner-fixture",201);
  assert.equal(completed.media.id,mediaId);assert.equal(completed.media.reviewStatus,"pending");
  assert.equal(f.state.completions,1);assert.equal(f.state.puts,2);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM media_multipart_uploads").get().n,0);
  const object=[...f.state.objects.values()][0];
  assert.equal(object.length,size);assert.equal(hash(object),hash(Buffer.concat([first,last])));
  assert.equal(f.sql.prepare("SELECT status FROM media_inspections WHERE media_id=?").get(mediaId).status,"pending");
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM media_scan_consents WHERE media_id=?").get(mediaId).n,1);
  assert.equal(f.sql.prepare("PRAGMA foreign_key_check").all().length,0);
}));
test("parallel verified chunks retain both receipts and stale consent refuses resume",async()=>withFixture(async f=>{
  const {uploadId,mediaId}=await f.call("POST",protocol,f.createBody());
  f.state.barrier=new Promise(resolve=>{f.state.release=resolve;});
  await Promise.all([f.call("PUT",partQuery(uploadId,1),first),f.call("PUT",partQuery(uploadId,2),last)]);
  f.state.barrier=null;
  const row=f.sql.prepare("SELECT uploaded_parts_json,mime_type FROM media_multipart_uploads WHERE media_id=?").get(mediaId);
  assert.deepEqual(JSON.parse(row.uploaded_parts_json).map(x=>x.partNumber),[1,2]);
  assert.equal(row.mime_type,"application/pdf");
  const resume={action:"resume",mediaId,partHashes:hashes};
  assert.deepEqual((await f.call("POST",protocol,resume)).uploadedParts,[1,2]);
  f.sql.prepare("UPDATE media_multipart_uploads SET scan_consent_notice_version='old' WHERE media_id=?").run(mediaId);
  assert.deepEqual((await f.call("GET","?transfers=1")).items,[]);
  await f.call("POST",protocol,resume,"owner-fixture",409);
  await f.call("GET",stateQuery(uploadId),undefined,"owner-fixture",409);
  await f.call("POST","",{action:"complete",uploadId},"owner-fixture",409);
  assert.equal(f.state.completions,0);
}));

const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAJCAIAAAC0SDtlAAABAUlEQVR4nA3LobJGERSA0fs4f5Z3MyNINKMoRvMlQZZlWZZlz3bP6uvvJyhBBCM4IQpZQOjCEKawhC0c4QpP+PtplEY0RuM0UZM1aLpmaKZmabbmaK7m6S9YlEUsxuIs0ZItWLplWKZlWbblWK7l2S94lEc8xuM80ZM9eLpneKZnebbneK7n+S8EVEACJuACMZADBHpgBGZgBXbgBG7ghS8kVEISJuESMZETJHpiJGZiJXbiJG7ipS8UVEEKpuAKsZALFHphFGZhFXbhFG7hlS9UVEUqpuIqsZIrVHplVGZlVXblVG7l1S80VEMapuEasZEbNHpjNGZjNXbjNG7jNf4BRfiwEQSfP3AAAAAASUVORK5CYII=","base64");
const pdf=Buffer.from("%PDF-1.7 synthetic fixture");
const imageBody=f=>({...f.createBody(randomUUID(),[hash(png)]),cover:true,filename:"fixture.png",mimeType:"image/png",totalSize:png.length});
const authRequest=(path,who,body)=>new Request("https://marketplace.test"+path,{
  method:body===undefined?"GET":"POST",headers:{...(who?{Authorization:"Bearer "+token(who)}:{}),...(body===undefined?{}:{"Content-Type":"application/json"})},
  ...(body===undefined?{}:{body:JSON.stringify(body)})
});
const run=async(f,handler,path,expected,who,body,params={id:f.productId})=>{
  const response=await handler({request:authRequest(path,who,body),env:f.env,params});
  assert.equal(response.status,expected,path+" "+await response.clone().text());
  return response;
};
function attestLocal(f,id,bytes) {
  // Local database fixture ONLY: existing scanner callback integration is
  // covered separately; never claim this is a real antivirus result.
  f.sql.prepare(`UPDATE media_inspections SET status='clean',scanner_name='fixture',
    scanner_version='fixture',signature_database_version='fixture',sha256=?,
    scanned_at='2026-12-12T08:00:00Z',bytes_scanned=?,scan_complete=1,limits_exceeded=0
    WHERE media_id=?`).run(hash(bytes),bytes.length,id);
}
test("optional cover upload requires explicit gate, exact image bytes and immutable single cover role",()=>withFixture(async f=>{
  const body=imageBody(f);
  await f.call("POST",protocol,body,"owner-fixture",503);
  f.env.PRODUCT_COVERS_ENABLED="true";
  await f.call("POST",protocol,{...body,mimeType:"image/svg+xml"},"owner-fixture",400);
  await f.call("POST",protocol,{...body,totalSize:5*1024*1024+1},"owner-fixture",400);
  await f.call("POST",protocol,{...body,scanConsentAccepted:false},"owner-fixture",400);
  await f.call("POST",protocol,body,"other-fixture",404);
  assert.equal(f.state.allocations,0);
  const created=await f.call("POST",protocol,body);
  assert.equal(created.cover,true);assert.equal(created.verifiedResume,true);
  assert.equal((await f.call("POST",protocol,body)).uploadId,created.uploadId);
  await f.call("POST",protocol,{...body,cover:false},"owner-fixture",409);
  await f.call("POST",protocol,imageBody(f),"owner-fixture",409);
  const wrong=Buffer.from(png);wrong[wrong.length-1]^=1;
  await f.call("PUT",partQuery(created.uploadId,1),wrong,"owner-fixture",409);
  assert.equal(f.state.puts,0);
  await f.call("PUT",partQuery(created.uploadId,1),png);
  const listed=await f.call("GET","?transfers=1");
  assert.equal(listed.items[0].cover,true);
  const resumed=await f.call("POST",protocol,{action:"resume",mediaId:created.mediaId,partHashes:[hash(png)]});
  assert.equal(resumed.cover,true);assert.deepEqual(resumed.uploadedParts,[1]);
  await run(f,getCover,"/api/products/"+f.productId+"/cover",404);
  assert.equal(f.state.reads||0,0);
  const completed=await f.call("POST","",{action:"complete",uploadId:created.uploadId},"owner-fixture",201);
  assert.equal(completed.media.cover,true);assert.equal(completed.media.reviewStatus,"pending");
  const row=f.sql.prepare("SELECT is_cover,mime_type,media_type FROM media_assets WHERE id=?").get(created.mediaId);
  assert.deepEqual({...row},{is_cover:1,mime_type:"image/png",media_type:"document"});
  assert.throws(()=>f.sql.prepare("UPDATE media_assets SET is_cover=0 WHERE id=?").run(created.mediaId));
  await f.call("POST",protocol,imageBody(f),"owner-fixture",409);
  attestLocal(f,created.mediaId,png);
  await run(f,moderate,"/api/admin/moderation",409,"owner-fixture",{productId:f.productId,decision:"approved"});
  assert.throws(()=>f.sql.prepare("UPDATE products SET status='approved' WHERE id=?").run(f.productId),/needs content/);
  const deposits=await (await run(f,getDeposits,"/api/me/seller-deposits",200,"owner-fixture")).json();
  assert.equal(deposits.items[0].fileCount,0);assert.equal(deposits.items[0].byteSize,0);assert.equal(deposits.items[0].canCompleteEmpty,true);
  assert.equal(deposits.items[0].hasCover,1);
}));
test("a cover declared as raster but containing nonimage bytes cannot reach storage",()=>withFixture(async f=>{
  f.env.PRODUCT_COVERS_ENABLED="true";
  const fake={...imageBody(f),partHashes:[hash(pdf)],totalSize:pdf.length};
  const {uploadId}=await f.call("POST",protocol,fake);
  await f.call("PUT",partQuery(uploadId,1),pdf,"owner-fixture",415);
  assert.equal(f.state.puts,0);
  await f.call("POST","",{action:"complete",uploadId},"owner-fixture",409);
  assert.equal(f.state.completions,0);
}));
test("published cover is separate from sold content and requires exact approved clean bytes",()=>withFixture(async f=>{
  f.env.PRODUCT_COVERS_ENABLED="true";
  const cover=await f.call("POST",protocol,imageBody(f));
  await f.call("PUT",partQuery(cover.uploadId,1),png);
  await f.call("POST","",{action:"complete",uploadId:cover.uploadId},"owner-fixture",201);
  const content=await f.call("POST",protocol,{...f.createBody(randomUUID(),[hash(pdf)]),totalSize:pdf.length});
  await f.call("PUT",partQuery(content.uploadId,1),pdf);
  await f.call("POST","",{action:"complete",uploadId:content.uploadId},"owner-fixture",201);
  attestLocal(f,content.mediaId,pdf);
  const productPath="/api/products/"+f.productId;
  await run(f,moderate,"/api/admin/moderation",409,"owner-fixture",{productId:f.productId,decision:"approved"});
  await run(f,getCover,productPath+"/cover",404);
  attestLocal(f,cover.mediaId,png);
  await run(f,moderate,"/api/admin/moderation",200,"owner-fixture",{productId:f.productId,decision:"approved"});
  // Disabling new creation must not reclassify published covers as paid files.
  f.env.PRODUCT_COVERS_ENABLED="false";
  const catalogue=await (await run(f,getCatalogue,"/api/products",200)).json();
  assert.equal(catalogue.items[0].has_cover,1);assert.equal(catalogue.items[0].document_count,1);
  assert.equal(catalogue.items[0].byte_size,pdf.length);
  const detail=(await (await run(f,getDetail,productPath,200)).json()).product;
  assert.equal(detail.hasCover,1);assert.deepEqual(detail.media.map(m=>m.id),[content.mediaId]);
  const image=await getCover({env:f.env,params:{id:f.productId}});
  assert.equal(image.status,200);assert.equal(image.headers.get("content-type"),"image/png");
  assert.equal(image.headers.get("cache-control"),"no-store");
  assert.equal(hash(Buffer.from(await image.arrayBuffer())),hash(png));
  const buyer=f.sql.prepare("SELECT id FROM users WHERE auth_subject='other-fixture'").get().id;
  const purchase=randomUUID();
  f.sql.prepare("INSERT INTO purchases(id,buyer_user_id,product_id,gross_amount_mga,net_paid_mga,status) VALUES(?,?,?,?,?,'paid')").run(purchase,buyer,f.productId,5000,5000);
  const library=await (await run(f,getLibrary,"/api/me/purchases",200,"other-fixture")).json();
  assert.deepEqual(library.items[0].media.map(m=>m.id),[content.mediaId]);
  await run(f,downloadMedia,"/api/purchases/"+purchase+"/media/"+cover.mediaId,404,"other-fixture",undefined,{id:purchase,mediaId:cover.mediaId});
  const key="products/"+f.productId+"/"+cover.mediaId;
  const modified=Buffer.from(png);modified[modified.length-1]^=1;
  f.state.objects.set(key,modified);
  await run(f,getCover,productPath+"/cover",409);
  f.state.objects.set(key,png);
  f.sql.prepare("UPDATE media_scan_consents SET revoked_at=accepted_at WHERE media_id=?").run(cover.mediaId);
  await run(f,getCover,productPath+"/cover",404);
  assert.equal(f.sql.prepare("PRAGMA foreign_key_check").all().length,0);
}));
test("EPUB and MOBI magic bytes survive real SQLite multipart CHECK and become ebook metadata",()=>withFixture(async f=>{
  const epub=Buffer.alloc(58);
  epub.set([0x50,0x4b,0x03,0x04]);epub[26]=8;epub.write("mimetype",30);epub.write("application/epub+zip",38);
  const mobi=Buffer.alloc(80);mobi.write("BOOKMOBI",60);
  for(const [bytes,mime] of [[epub,"application/epub+zip"],[mobi,"application/x-mobipocket-ebook"]]){
    for(const verified of [false,true]){
      const body={...f.createBody(randomUUID(),[hash(bytes)]),totalSize:bytes.length,mimeType:mime};
      if(!verified)delete body.partHashes;
      const {uploadId,mediaId}=await f.call("POST",verified?protocol:"",body);
      await f.call("PUT",partQuery(uploadId,1),bytes);
      const result=await f.call("POST","",{action:"complete",uploadId},"owner-fixture",201);
      assert.equal(result.media.mediaType,"ebook");
      const row=f.sql.prepare("SELECT mime_type,media_type,is_cover FROM media_assets WHERE id=?").get(mediaId);
      assert.deepEqual({...row},{mime_type:mime,media_type:"ebook",is_cover:0});
    }
  }
}));

const plannedMetadata={title:"Lot persistant",description:"Formation synthétique de plusieurs fichiers numériques.",category:"Numérique",priceMga:5000};
const planItem=(filename,bytes,cover=false)=>({mediaId:randomUUID(),filename,byteSize:bytes.length,cover});
async function submitPlan(f,items,expected,protocolName="?protocol=planned-v1"){
  const request=new Request("https://marketplace.test/api/products"+protocolName,{
    method:"POST",headers:{Authorization:"Bearer "+token("owner-fixture"),"Content-Type":"application/json","X-Turnstile-Token":"plan-fixture","Idempotency-Key":f.productId},
    body:JSON.stringify({...plannedMetadata,plan:items})});
  f.env.TURNSTILE_SECRET_KEY="fixture-secret";
  f.env.TURNSTILE_ALLOWED_HOSTNAME="marketplace.test";
  const response=await createProduct({request,env:f.env});
  assert.equal(response.status,expected,await response.clone().text());
  return response.json();
}
const bodyForPlan=(f,item,bytes)=>({...f.createBody(item.mediaId,[hash(bytes)]),filename:item.filename,totalSize:item.byteSize,
  mimeType:item.cover?"image/png":"application/pdf",...(item.cover?{cover:true}:{})});

test("planned submission persists every item atomically before storage, supports owner-only recovery and prevents partial publication",()=>withFixture(async f=>{
  const a=planItem("module 1.pdf",pdf),b=planItem("<img src=x onerror=alert(1)>.pdf",pdf),c=planItem("cover.png",png,true);
  const plan=[a,b,c],path="/api/products/"+f.productId+"/plan";
  await submitPlan(f,plan,503);
  f.env.SELLER_SUBMISSION_PLAN_ENABLED="true";
  await submitPlan(f,plan,503); // cover gate still closed
  f.env.PRODUCT_COVERS_ENABLED="true";
  await submitPlan(f,[a,a],400);
  await submitPlan(f,[c],400);
  await submitPlan(f,plan,400,"");
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM products").get().n,0);
  assert.equal(f.state.allocations,0);
  const created=await submitPlan(f,plan,201);
  assert.equal(created.planned,true);
  assert.equal(created.product.id,f.productId);
  assert.equal((await submitPlan(f,plan,200)).reused,true);
  await submitPlan(f,[a,b],409);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM seller_submission_items").get().n,3);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM audit_log WHERE action='admin_bootstrap_product_created'").get().n,1);
  const list=async()=>await (await run(f,getPlan,path,200,"owner-fixture")).json();
  await run(f,getPlan,path,401);
  await run(f,getPlan,path,404,"other-fixture");
  const initial=await list();
  assert.deepEqual(initial.items,plan.map(item=>({...item,state:"not_started"})));
  assert.doesNotMatch(JSON.stringify(initial),/manifest_json|object_key|upload_id|owner_user_id/);
  const deposits=await (await run(f,getDeposits,"/api/me/seller-deposits",200,"owner-fixture")).json();
  assert.equal(deposits.items[0].plannedCount,3);assert.equal(deposits.items[0].plannedRemaining,3);
  assert.equal(deposits.items[0].canCompleteEmpty,false);
  assert.throws(()=>f.sql.prepare("DELETE FROM seller_submission_items WHERE media_id=?").run(b.mediaId),/partially deleted/);
  assert.throws(()=>f.sql.prepare("UPDATE seller_submission_items SET filename='other.pdf' WHERE media_id=?").run(b.mediaId),/immutable/);
  assert.throws(()=>f.sql.prepare("UPDATE products SET status='approved' WHERE id=?").run(f.productId),/incomplete/);

  await f.call("POST",protocol,bodyForPlan(f,{...a,mediaId:randomUUID()},pdf),"owner-fixture",409);
  await f.call("POST",protocol,bodyForPlan(f,{...a,filename:"wrong.pdf"},pdf),"owner-fixture",409);
  await f.call("POST","",bodyForPlan(f,a,pdf),"owner-fixture",400);
  const legacy=bodyForPlan(f,a,pdf);delete legacy.partHashes;
  await f.call("POST","",legacy,"owner-fixture",409);
  assert.equal(f.state.allocations,0);
  const started=await f.call("POST",protocol,bodyForPlan(f,a,pdf));
  assert.deepEqual((await list()).items.map(x=>x.state),["transferring","not_started","not_started"]);
  assert.equal(f.sql.prepare("SELECT manifest_json FROM seller_submission_items WHERE media_id=?").get(a.mediaId).manifest_json,JSON.stringify([hash(pdf)]));
  assert.equal((await f.call("POST",protocol,bodyForPlan(f,a,pdf))).uploadId,started.uploadId);
  await f.call("PUT",partQuery(started.uploadId,1),pdf);
  await f.call("POST","",{action:"complete",uploadId:started.uploadId},"owner-fixture",201);
  attestLocal(f,a.mediaId,pdf);
  assert.deepEqual((await list()).items.map(x=>x.state),["recorded","not_started","not_started"]);
  await run(f,moderate,"/api/admin/moderation",409,"owner-fixture",{productId:f.productId,decision:"approved"});
  // Existing planned lots remain recoverable and enforced when new creation is disabled.
  f.env.SELLER_SUBMISSION_PLAN_ENABLED="false";
  for(const [item,bytes] of [[b,pdf],[c,png]]){
    const transfer=await f.call("POST",protocol,bodyForPlan(f,item,bytes));
    await f.call("PUT",partQuery(transfer.uploadId,1),bytes);
    await f.call("POST","",{action:"complete",uploadId:transfer.uploadId},"owner-fixture",201);
    attestLocal(f,item.mediaId,bytes);
  }
  assert.equal(f.state.allocations,3);
  assert.ok((await list()).items.every(x=>x.state==="recorded"));
  await run(f,moderate,"/api/admin/moderation",200,"owner-fixture",{productId:f.productId,decision:"approved"});
  const catalogue=await (await run(f,getCatalogue,"/api/products",200)).json();
  assert.equal(catalogue.items[0].document_count,2);
  assert.equal(catalogue.items[0].byte_size,pdf.length*2);
  assert.equal(catalogue.items[0].has_cover,1);
  assert.equal(f.sql.prepare("PRAGMA foreign_key_check").all().length,0);
},{initialProduct:false}));

test("a missing previously admitted transfer is not treated as an unstarted file",()=>withFixture(async f=>{
  f.env.SELLER_SUBMISSION_PLAN_ENABLED="true";
  const item=planItem("fixture.pdf",pdf);
  await submitPlan(f,[item],201);
  const started=await f.call("POST",protocol,bodyForPlan(f,item,pdf));
  // Synthetic lost provider reference: plan's immutable manifest survives.
  f.sql.prepare("DELETE FROM media_multipart_uploads WHERE media_id=?").run(item.mediaId);
  const list=await (await run(f,getPlan,"/api/products/"+f.productId+"/plan",200,"owner-fixture")).json();
  assert.equal(list.items[0].state,"reconcile");
  await f.call("POST",protocol,bodyForPlan(f,item,pdf),"owner-fixture",409);
  assert.equal(f.state.allocations,1);
  assert.ok(started.uploadId);
},{initialProduct:false}));

test("old schema does not advertise or allocate a planned lot",()=>withFixture(async f=>{
  f.env.SELLER_SUBMISSION_PLAN_ENABLED="true";
  await submitPlan(f,[planItem("fixture.pdf",pdf)],503);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM products").get().n,0);
  assert.equal(f.state.allocations,0);
},{migrate:false,initialProduct:false}));
