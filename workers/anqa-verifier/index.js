// Isolated service-binding entry point. No public route, checkout or secret export.
import {verifyAnqaShop} from "../../functions/_shared/papi.js";
import {ANQA_MODE,anqaCredentialsValid} from "../../functions/_shared/candidate-workspace-mode.js";

const INTERNAL_URL="https://anqa-verifier.internal/verify";
const APPROVED_PROVIDER_URL="https://app.papi.mg/engine/api/payment-links/ANQA-20261213-01";
function json(data,status){
  return new Response(JSON.stringify(data),{status,headers:{
    "Content-Type":"application/json; charset=utf-8",
    "Cache-Control":"private, no-store",
    "X-Content-Type-Options":"nosniff"
  }});
}
const refusal=(status)=>json({ok:false,signingSecretVerified:false,checkoutPerformed:false},status);

export function createVerifier(fetchImpl=fetch){
  return {async fetch(request,env){
    // Do not trust a hostname as authorization. Deployment must disable all
    // public ingress and permit only a separately approved service-binding caller.
    if(request.url!==INTERNAL_URL||request.method!=="GET"||request.body!==null)
      return refusal(404);
    try{
      if(typeof env?.ANQA_API_KEY?.get!=="function"||
         typeof env?.ANQA_SIGNING_SECRET?.get!=="function")return refusal(503);
      const [apiKey,signingSecret]=await Promise.all([
        env.ANQA_API_KEY.get(),env.ANQA_SIGNING_SECRET.get()
      ]);
      const config={ACADEMIE_RUNTIME_MODE:ANQA_MODE,PAPI_SANDBOX_ONLY:"true",
        PAPI_SANDBOX_SHOP_CODE:"ANQA",PAPI_SANDBOX_API_KEY:apiKey,
        PAPI_SANDBOX_SIGNING_SECRET:signingSecret};
      if(!anqaCredentialsValid(config))return refusal(503);
      const fixedGet=async(url,options)=>{
        if(String(url)!==APPROVED_PROVIDER_URL||options?.method!=="GET"||
            options.redirect!=="error"||options.body!==undefined)
          throw Error("provider_operation_denied");
        return fetchImpl(APPROVED_PROVIDER_URL,options);
      };
      const r=await verifyAnqaShop(config,fixedGet);
      if(!(r.shopVerified&&r.sandboxVerified&&r.referenceVerified&&r.signingSecretFormatVerified))
        return refusal(503);
      return json({ok:true,shopVerified:true,sandboxVerified:true,referenceVerified:true,
        signingSecretFormatVerified:true,signingSecretVerified:false,checkoutPerformed:false},200);
    }catch{
      // No raw exception, provider payload, URL token or credential in responses/logs.
      return refusal(503);
    }
  }};
}
export default createVerifier();
