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
const diagnosticCodes = Object.freeze([
  "missing_binding", "api_key_read_failed", "signing_secret_read_failed",
  "api_key_format_invalid", "signing_secret_format_invalid", "config_invalid",
  "provider_http_unauthorized", "provider_http_not_found",
  "provider_http_rate_limited", "provider_http_other", "provider_transport_failed",
  "provider_timeout", "provider_aborted",
  "provider_response_invalid", "receipt_mismatch", "verification_internal_error"
]);
export function safeAnqaDiagnostic(value) {
  return diagnosticCodes.includes(value) ? value : "verification_internal_error";
}
function providerDiagnostic(status) {
  if (status === 401 || status === 403) return "provider_http_unauthorized";
  if (status === 404) return "provider_http_not_found";
  if (status === 429) return "provider_http_rate_limited";
  return "provider_http_other";
}

export function createVerifier(fetchImpl=fetch, {diagnostics=false}={}){
  const refusal=(status,code)=>json({ok:false,signingSecretVerified:false,checkoutPerformed:false,
    ...(diagnostics===true && status===503 ? {diagnostic:safeAnqaDiagnostic(code)} : {})
  },status);
  return {async fetch(request,env){
    // Do not trust a hostname as authorization. Deployment must disable all
    // public ingress and permit only a separately approved service-binding caller.
    if(request.url!==INTERNAL_URL||request.method!=="GET"||request.body!==null)
      return refusal(404);
    try{
      if(typeof env?.ANQA_API_KEY?.get!=="function"||
         typeof env?.ANQA_SIGNING_SECRET?.get!=="function")return refusal(503,"missing_binding");
      const [api,signing]=await Promise.allSettled([
        Promise.resolve().then(()=>env.ANQA_API_KEY.get()),
        Promise.resolve().then(()=>env.ANQA_SIGNING_SECRET.get())
      ]);
      if(api.status!=="fulfilled")return refusal(503,"api_key_read_failed");
      if(signing.status!=="fulfilled")return refusal(503,"signing_secret_read_failed");
      const config={ACADEMIE_RUNTIME_MODE:ANQA_MODE,PAPI_SANDBOX_ONLY:"true",
        PAPI_SANDBOX_SHOP_CODE:"ANQA",PAPI_SANDBOX_API_KEY:api.value,
        PAPI_SANDBOX_SIGNING_SECRET:signing.value};
      // Attribute format rejection using the existing validator, never echo
      // either value and never send the synthetic counterpart to a provider.
      if(!anqaCredentialsValid(config)){
        if(!anqaCredentialsValid({...config,PAPI_SANDBOX_SIGNING_SECRET:"pwhsec_"+"a".repeat(64)}))
          return refusal(503,"api_key_format_invalid");
        if(!anqaCredentialsValid({...config,PAPI_SANDBOX_API_KEY:"synthetic-format-check"}))
          return refusal(503,"signing_secret_format_invalid");
        return refusal(503,"config_invalid");
      }
      let attempted=false, upstreamStatus=null, transportCode=null;
      const fixedGet=async(url,options)=>{
        if(String(url)!==APPROVED_PROVIDER_URL||options?.method!=="GET"||
            options.redirect!=="manual"||options.body!==undefined||attempted)
          throw Error("provider_operation_denied");
        attempted=true;
        try {
          const response=await fetchImpl(APPROVED_PROVIDER_URL,options);
          upstreamStatus=response.status;
          return response;
        } catch (error) {
          // Use only standard, closed categories. Never retain exception text.
          const reason = options.signal?.aborted ? options.signal.reason : error;
          transportCode = reason?.name === "TimeoutError" ? "provider_timeout" :
            reason?.name === "AbortError" ? "provider_aborted" : "provider_transport_failed";
          throw Error("provider_transport_failed");
        }
      };
      let r;
      try {
        r=await verifyAnqaShop(config,fixedGet);
      } catch(error) {
        if(transportCode)return refusal(503,transportCode);
        if(Number.isInteger(upstreamStatus)&&(upstreamStatus<200||upstreamStatus>=300))
          return refusal(503,providerDiagnostic(upstreamStatus));
        if(attempted && error?.message==="papi_anqa_shop_unverified")
          return refusal(503,"receipt_mismatch");
        return refusal(503,attempted?"provider_response_invalid":"verification_internal_error");
      }
      if(!(r.shopVerified&&r.sandboxVerified&&r.referenceVerified&&r.signingSecretFormatVerified))
        return refusal(503,"receipt_mismatch");
      return json({ok:true,shopVerified:true,sandboxVerified:true,referenceVerified:true,
        signingSecretFormatVerified:true,signingSecretVerified:false,checkoutPerformed:false},200);
    }catch{
      // No raw exception, provider payload, URL token or credential in responses/logs.
      return refusal(503,"verification_internal_error");
    }
  }};
}
export default createVerifier();
