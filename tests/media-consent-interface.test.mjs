import test from "node:test";
import assert from "node:assert/strict";
import {mountConsent} from "../public/assets/seller-media-consent.js";
import {onRequestGet} from "../functions/api/config.js";
class El{
  constructor(tag){this.tag=tag;this.children=[];this.isConnected=true;}
  append(...els){this.children.push(...els);}
  replaceChildren(){for(const c of this.children){c.isConnected=false;c.replaceChildren();}this.children=[];}
  setAttribute(){}
  addEventListener(k,fn){this[k]=fn;}
  all(){return [this,...this.children.flatMap(e=>e.all())];}
  find(key){return this.all().find(e=>e.textContent===key||e.tag===key);}
}
async function setup(t,offer,fail=false){
  const card=new El("article"),posts=[];
  t.mock.method(globalThis.crypto,"randomUUID",()=>"00000000-0000-4000-8000-000000000001");
  globalThis.document={createElement:tag=>new El(tag)};
  t.after(()=>delete globalThis.document);
  let active=true;
  mountConsent(card,"p",async(path,options)=>{
    if(path.endsWith("product=p"))return {items:[{media:"m",filename:"<svg>"}]};
    assert.ok(path.endsWith("media=m"));
    if(!options)return {media:"m",priorId:"c",priorRevokedAt:null,offer};
    posts.push(JSON.parse(options.body));
    if(fail)throw new Error();
    return posts[0];
  },()=>active);
  await card.find("button").click();
  assert.equal(card.find("<svg>").tag,"strong");
  await card.find("Voir la décision").click();
  return {card,posts,expire:()=>{active=false;}};
}
test("draft only permits withdrawal and a failed POST is not replayed",async t=>{
  const {card,posts}=await setup(t,null,true);
  assert.equal(card.find("input"),undefined);
  const button=card.find("Retirer mon accord");
  await Promise.all([button.click(),button.click()]);
  assert.equal(posts.length,1);
  assert.equal(posts[0].decision,"withdraw");
  assert.ok(card.all().some(e=>e.textContent?.includes("non confirmé")));
});
test("renewal requires manual acceptance scoped to one file and exact terms",async t=>{
  const {card,posts}=await setup(t,{noticeText:"n",consentText:"c",noticeVersion:"2",consentVersion:"3",noticeHash:"a",consentHash:"b"});
  const box=card.find("input"),button=card.find("Renouveler pour ce fichier");
  await button.click();assert.equal(posts.length,0);
  box.checked=true;box.change();await button.click();
  assert.deepEqual([posts.length,posts[0].media,posts[0].accepted,posts[0].noticeHash,posts[0].consentHash],[1,"m",true,"a","b"]);
  assert.equal(card.find("input"),undefined);
});
test("expired session cannot change consent",async t=>{
  const {card,posts,expire}=await setup(t,null);
  expire();await card.find("Retirer mon accord").click();assert.equal(posts.length,0);
});
test("advertise decisions only on configured non-Candidate workspace with schema",async()=>{
  const env={MEDIA_CONSENT_DECISIONS_ENABLED:"true",SELLER_WORKSPACE_ENABLED:"true",DB:{prepare:sql=>({all:async()=>{if(sql.includes("media_consent_decisions"))throw Error();}})}};
  const flag=async()=> (await (await onRequestGet({env})).json()).mediaConsentDecisionsEnabled;
  assert.equal(await flag(),undefined);
  env.DB.prepare=()=>({all:async()=>({})});assert.equal(await flag(),true);
  env.ACADEMIE_RUNTIME_MODE="candidate-storage-v3";assert.equal(await flag(),undefined);
});
