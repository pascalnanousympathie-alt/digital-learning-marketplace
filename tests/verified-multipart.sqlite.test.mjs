import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { onRequestGet, onRequestPost, onRequestPut } from "../functions/api/products/[id]/media.js";
import { canonicalManifest, VERIFIED_PART_SIZE, sha256Bytes } from "../functions/_shared/verified-multipart.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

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
function fixture({ migrate = true } = {}) {
  const sql = new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON");
  const dir = new URL("../migrations/",import.meta.url);
  for (const name of readdirSync(dir).filter(n => /^\d+.*\.sql$/.test(n)).sort()) {
    if (!migrate && name.startsWith("0021_")) continue;
    sql.exec(readFileSync(new URL(name,dir),"utf8"));
  }
  const productId=randomUUID(),owner=randomUUID(),other=randomUUID();
  sql.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,'admin')").run(owner,"owner-fixture","Owner");
  sql.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,'admin')").run(other,"other-fixture","Other");
  sql.prepare("INSERT INTO products(id,owner_user_id,title,description,category,price_mga,status) VALUES(?,?,?,?,?,?,'pending')").run(productId,owner,"Verified fixture","Synthetic file only","Numérique",5000);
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
          assert.equal(parts.length,2);
          for(const part of parts){assert.deepEqual(Object.keys(part).sort(),["etag","partNumber"]);assert.equal(part.etag,u.parts.get(part.partNumber).etag);}
          state.completions++;
          state.objects.set(key,Buffer.concat(parts.map(part=>u.parts.get(part.partNumber).copy)));
          state.uploads.delete(uploadId);
        },
        async abort(){state.uploads.delete(uploadId);}
      };
    },
    async get(key){return state.objects.get(key)||null;},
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
  globalThis.fetch=async url=>{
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
