import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync,readdirSync } from "node:fs";
import { generateKeyPairSync,randomUUID,sign } from "node:crypto";
import {onRequestGet as getDraft,onRequestPost as saveDraft} from "../functions/api/me/seller-draft.js";
import {onRequestGet as getNotifications,onRequestPost as readNotification} from "../functions/api/me/seller-notifications.js";
import {onRequestPost as submitProduct,onRequestGet as getCatalogue} from "../functions/api/products.js";
import {onRequestPost as moderate} from "../functions/api/admin/moderation.js";
import {onRequestGet as getConfig} from "../functions/api/config.js";

const clientId="seller-workspace-fixture.apps.googleusercontent.com";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"workspace-fixture",alg:"RS256",use:"sig"};
function token(sub){
  const enc=obj=>Buffer.from(JSON.stringify(obj)).toString("base64url"),now=Math.floor(Date.now()/1000);
  const input=enc({alg:"RS256",kid:jwk.kid})+"."+enc({iss:"https://accounts.google.com",aud:clientId,sub,
    email:sub+"@example.test",email_verified:true,iat:now,exp:now+300});
  return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
}
async function fixture(fn,{migrate=true}={}){
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  const dir=new URL("../migrations/",import.meta.url);
  for(const name of readdirSync(dir).filter(n=>/^\d+.*\.sql$/.test(n)).sort()){
    if(!migrate&&name.startsWith("0024_"))continue;
    sql.exec(readFileSync(new URL(name,dir),"utf8"));
  }
  const owner=randomUUID(),other=randomUUID(),member=randomUUID();
  for(const [id,sub,role] of [[owner,"owner","admin"],[other,"other","admin"],[member,"member","member"]])
    sql.prepare("INSERT INTO users(id,auth_subject,display_name,role) VALUES(?,?,?,?)").run(id,sub,sub,role);
  const DB={
    prepare(statement){
      let args=[];
      const run=()=>({meta:{changes:Number(sql.prepare(statement).run(...args).changes)}});
      return{bind(...values){args=values;return this;},async first(){return sql.prepare(statement).get(...args)??null;},
        async all(){return{results:sql.prepare(statement).all(...args)};},async run(){return run();},_run:run};
    },
    async batch(statements){
      sql.exec("BEGIN IMMEDIATE");
      try{const result=statements.map(s=>s._run());if(DB.failBatch){DB.failBatch=false;throw Error("synthetic batch failure");}sql.exec("COMMIT");return result;}
      catch(error){sql.exec("ROLLBACK");throw error;}
    }
  };
  const env={DB,GOOGLE_CLIENT_ID:clientId,TURNSTILE_SECRET_KEY:"synthetic-key",TURNSTILE_ALLOWED_HOSTNAME:"marketplace.test",SELLER_WORKSPACE_ENABLED:"true"};
  const original=globalThis.fetch;
  // Only fake Google keys and Turnstile. No network, storage or real uploads.
  globalThis.fetch=async(url,options)=>{
    if(url==="https://www.googleapis.com/oauth2/v3/certs")return Response.json({keys:[jwk]},{headers:{"cache-control":"max-age=300"}});
    assert.equal(url,"https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.equal(new URLSearchParams(options.body).get("response"),"synthetic-challenge");
    return Response.json({success:true,hostname:"marketplace.test",action:"seller_submission"});
  };
  const call=async(handler,path,expected,{who="owner",body,headers={}}={})=>{
    const request=new Request("https://marketplace.test"+path,{method:body===undefined?"GET":"POST",
      headers:{...(who?{Authorization:"Bearer "+token(who)}:{}),...(body===undefined?{}:{"Content-Type":"application/json"}),...headers},
      ...(body===undefined?{}:{body:JSON.stringify(body)})});
    const response=await handler({request,env});
    const payload=await response.json();
    assert.equal(response.status,expected,JSON.stringify(payload));
    if(path.startsWith("/api/me/seller-"))assert.equal(response.headers.get("cache-control"),"no-store");
    return payload;
  };
  const create=async(draft,expected,who="owner")=>call(submitProduct,"/api/products",expected,{
    who,headers:{"Idempotency-Key":draft.id,"X-Turnstile-Token":"synthetic-challenge"},
    body:{title:draft.title,description:draft.description,category:draft.category,priceMga:draft.priceMga}});
  const insertProduct=(ownerId,title="Fixture privée")=>{
    const id=randomUUID();sql.prepare("INSERT INTO products(id,owner_user_id,title,description,category,price_mga,status) VALUES(?,?,?,?,?,?,'pending')").run(id,ownerId,title,"Description synthétique","Numérique",5000);return id;
  };
  try{await fn({sql,DB,env,owner,other,member,call,create,insertProduct});}
  finally{globalThis.fetch=original;sql.close();}
}
const draftPath="/api/me/seller-draft",notesPath="/api/me/seller-notifications";
const fields=(id=randomUUID(),overrides={})=>({id,revision:0,title:"",description:"",category:"Numérique",priceMga:null,...overrides});
const complete={title:"Formation synthétique",description:"Description suffisamment longue pour proposer un produit.",category:"Numérique",priceMga:5000};

test("draft saves incomplete metadata only, owner-scoped and gated, without products or files",()=>fixture(async f=>{
  const draft=fields();
  f.env.SELLER_WORKSPACE_ENABLED="false";
  assert.equal((await (await getConfig({env:f.env})).json()).sellerWorkspaceEnabled,false);
  await f.call(saveDraft,draftPath,503,{body:draft});
  f.env.SELLER_WORKSPACE_ENABLED="true";
  assert.equal((await (await getConfig({env:f.env})).json()).sellerWorkspaceEnabled,true);
  await f.call(getDraft,draftPath,401,{who:null});
  await f.call(saveDraft,draftPath,403,{who:"member",body:draft});
  await f.call(saveDraft,draftPath,400,{body:{...draft,file:"not accepted"}});
  await f.call(saveDraft,draftPath,415,{body:draft,headers:{"Content-Type":"application/json-invalid"}});

  await f.call(saveDraft,draftPath,400,{body:{...draft,priceMga:-1}});
  await f.call(saveDraft,draftPath,400,{body:{...draft,title:"a".repeat(121)}});
  const saved=(await f.call(saveDraft,draftPath,201,{body:draft})).draft;
  assert.equal(saved.revision,1);assert.equal(saved.priceMga,null);
  assert.equal((await f.call(getDraft,draftPath,200,{who:"other"})).draft,null);
  await f.call(saveDraft,draftPath,409,{who:"other",body:{...draft,revision:1,title:"Other edit"}});
  assert.equal((await f.call(getDraft,draftPath,200)).draft.id,draft.id);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM products").get().n,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM media_assets").get().n,0);
  assert.equal((await f.call(getCatalogue,"/api/products",200,{who:null})).items.length,0);
}));

test("draft compare-and-swap and exact lost-response retry prevent overwriting a newer draft",()=>fixture(async f=>{
  const initial=fields(randomUUID(),complete);
  await f.call(saveDraft,draftPath,201,{body:initial});
  const replay=await f.call(saveDraft,draftPath,200,{body:initial});
  assert.equal(replay.reused,true);assert.equal(replay.draft.revision,1);
  await f.call(saveDraft,draftPath,409,{body:fields()});
  const next={...initial,revision:1,title:"Nouveau titre"};
  const changed=await f.call(saveDraft,draftPath,200,{body:next});
  assert.equal(changed.draft.revision,2);
  await f.call(saveDraft,draftPath,409,{body:{...next,title:"Ancienne saisie"}});
  const recovered=await f.call(saveDraft,draftPath,200,{body:next});
  assert.equal(recovered.reused,true);assert.equal(recovered.draft.revision,2);
  const unchanged=await f.call(saveDraft,draftPath,200,{body:{...next,revision:2}});
  assert.equal(unchanged.draft.revision,2);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM seller_drafts").get().n,1);
}));

test("draft submission reuses identity, requires exact owner and metadata, and consumes only on committed product transaction",()=>fixture(async f=>{
  const draft=fields(randomUUID(),complete);
  await f.call(saveDraft,draftPath,201,{body:draft});
  await f.create(draft,409,"other");
  await f.create({...draft,title:"Titre concurrent"},409);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM products").get().n,0);
  f.DB.failBatch=true;
  await f.create(draft,503);
  assert.equal((await f.call(getDraft,draftPath,200)).draft.id,draft.id);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM products").get().n,0);
  const created=await f.create(draft,201);
  assert.equal(created.product.id,draft.id);assert.equal(created.product.status,"pending");
  assert.equal((await f.call(getDraft,draftPath,200)).draft,null);
  assert.equal((await f.create(draft,200)).reused,true);
  await f.call(saveDraft,draftPath,409,{body:{...draft,revision:1}});
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM audit_log WHERE resource_id=?").get(draft.id).n,1);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM seller_drafts WHERE submitted_at IS NOT NULL").get().n,1);
  await f.call(saveDraft,draftPath,201,{body:fields()});
  assert.equal(f.sql.prepare("PRAGMA foreign_key_check").all().length,0);
}));

test("actual moderation rejection is a private notification with idempotent durable read receipt",()=>fixture(async f=>{
  const productId=f.insertProduct(f.owner,"<img src=x onerror=alert(1)>");
  const otherProduct=f.insertProduct(f.other);
  const reason="Description à préciser <script>fixture</script>";
  await f.call(moderate,"/api/admin/moderation",200,{who:"other",body:{productId,decision:"rejected",reason}});
  await f.call(moderate,"/api/admin/moderation",200,{who:"owner",body:{productId:otherProduct,decision:"rejected",reason:"Autre contenu"}});
  const own=await f.call(getNotifications,notesPath,200);
  assert.equal(own.unreadCount,1);assert.equal(own.items.length,1);
  const event=own.items[0];assert.equal(event.productId,productId);assert.equal(event.action,"rejected");assert.equal(event.reason,reason);
  assert.equal(event.readAt,null);assert.doesNotMatch(JSON.stringify(event),/moderator_user_id|owner_user_id|private_object_key/);
  await f.call(readNotification,notesPath,404,{who:"other",body:{eventId:event.id}});
  await f.call(readNotification,notesPath,400,{body:{eventId:event.id,ownerUserId:f.other}});
  await f.call(readNotification,notesPath,401,{who:null,body:{eventId:event.id}});
  const receipt=await f.call(readNotification,notesPath,200,{body:{eventId:event.id}});
  assert.equal(receipt.eventId,event.id);assert.ok(receipt.readAt);
  assert.deepEqual(await f.call(readNotification,notesPath,200,{body:{eventId:event.id}}),receipt);
  const after=await f.call(getNotifications,notesPath,200);
  assert.equal(after.unreadCount,0);assert.equal(after.items[0].readAt,receipt.readAt);
  assert.equal((await f.call(getNotifications,notesPath,200,{who:"other"})).unreadCount,1);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM seller_notification_reads").get().n,1);
}));

test("old schema and disabled feature fail closed without affecting catalogue",()=>fixture(async f=>{
  assert.equal((await (await getConfig({env:f.env})).json()).sellerWorkspaceEnabled,false);
  await f.call(getDraft,draftPath,503);
  await f.call(getNotifications,notesPath,503);
  await f.call(saveDraft,draftPath,503,{body:fields()});
  await f.call(getCatalogue,"/api/products",200,{who:null});
},{migrate:false}));
