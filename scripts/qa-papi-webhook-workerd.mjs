// Disposable local D1 and synthetic HMAC only. No real notification or checkout.
import assert from 'node:assert/strict';
import {createHmac, randomBytes} from 'node:crypto';
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
const secret='pwhsec_'+randomBytes(32).toString('hex');
const ref='AN-11111111-1111-4111-8111-111111111111';
const buyer='22222222-2222-4222-8222-222222222222';
const product='33333333-3333-4333-8333-333333333333';
const event={merchantPaymentReference:ref,notificationToken:'synthetic-notification',paymentReference:'synthetic-payment',
  paymentMethod:'MVOLA',paymentStatus:'SUCCESS',amount:10000,fee:400,currency:'MGA'};
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
 import {onRequestPost} from './functions/api/webhooks/papi.js';
 export default {fetch(request,env){return onRequestPost({request,env})}};
`},bundle:true,format:'esm',write:false});
let egress=0;
const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',workers:[{
 modules:true,script:code.outputFiles[0].text,compatibilityDate:'2026-12-02',
 d1Databases:{DB:'00000000-0000-4000-8000-000000000098'},
 bindings:{ACADEMIE_RUNTIME_MODE:'candidate-papi-sandbox-v4',PAPI_SANDBOX_ONLY:'true',
   PAPI_SANDBOX_SHOP_CODE:'ANQA',PAPI_SANDBOX_API_KEY:'synthetic-fixture-only',
   PAPI_SANDBOX_SIGNING_SECRET:secret,CANDIDATE_QA_USER_ID:buyer,CANDIDATE_QA_PRODUCT_ID:product},
 outboundService(){egress++;throw Error('unexpected outbound request')}
}]}));
try{
 const db=await mf.getD1Database('DB');
 await db.exec(`CREATE TABLE purchases(id TEXT,buyer_user_id TEXT,product_id TEXT);
CREATE TABLE papi_payment_attempts(purchase_id TEXT,buyer_user_id TEXT,merchant_reference TEXT,notification_token TEXT,is_test_mode INTEGER,payment_link TEXT,status TEXT,provider TEXT,amount_mga INTEGER,payment_status TEXT,payment_method TEXT,papi_payment_reference TEXT,provider_fee_mga INTEGER);`);
 await db.prepare('INSERT INTO purchases VALUES(?,?,?)').bind(ref.slice(3),buyer,product).run();
 await db.prepare('INSERT INTO papi_payment_attempts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(
  ref.slice(3),buyer,ref,event.notificationToken,1,'https://payment-form.papi.mg/ANQA/payments/fixture',
  'paid','MVOLA',10000,'SUCCESS','MVOLA',event.paymentReference,400).run();
 const snapshot=async()=>Promise.all(['purchases','papi_payment_attempts'].map(async t=>(await db.prepare('SELECT * FROM '+t).all()).results));
 const before=await snapshot();
 const body=JSON.stringify(event),now=Math.floor(Date.now()/1000);
 const sign=(s,t=now)=>'t='+t+',v1='+createHmac('sha256',secret).update(t+'.'+s).digest('hex');
 const sig=sign(body);
 for(const [label,data,signature,status] of [
   ['missing',body,'',401],['changed bytes',body+' ',sig,401],
   ['expired',body,sign(body,now-301),401],['future',body,sign(body,now+3600),401],
   ['malformed reference',JSON.stringify({...event,merchantPaymentReference:[ref]}),null,422],
   ['conflicting fee',JSON.stringify({...event,fee:401}),null,409],
   ['same paid event',body,sig,200],['identical replay',body,sig,200]
 ]){
   const response=await mf.dispatchFetch('https://fixture.invalid/api/webhooks/papi',{method:'POST',
     headers:{'content-type':'application/json','x-papi-signature':signature??sign(data)},body:data});
   assert.equal(response.status,status,label);
   if(status===200)assert.equal((await response.json()).duplicate,true);
   assert.deepEqual(await snapshot(),before);
   assert.equal(egress,0);
   console.log(label,status);
 }
}finally{await mf.dispose()}
