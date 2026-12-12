// Read-only authorization check for the isolated candidate runtime.
// No key creation, listing/reading objects, upload or configuration mutation.
import {pathToFileURL} from "node:url";

import { CANDIDATE_BUCKET,CANDIDATE_BUCKET_ID,CANDIDATE_PREFIX,CANDIDATE_ENDPOINT,
  CANDIDATE_CAPABILITIES,candidateB2CredentialsPresent,candidateB2TargetMatches
} from "../functions/_shared/candidate-storage-scope.js";
export { CANDIDATE_BUCKET,CANDIDATE_BUCKET_ID,CANDIDATE_PREFIX,CANDIDATE_ENDPOINT,CANDIDATE_CAPABILITIES };
const AUTH_URL = "https://api.backblazeb2.com/b2api/v4/b2_authorize_account";
const MAX_AUTH_BYTES = 32768;

function blocked(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

export function assertCandidateB2Authorization(auth) {
  const storage = auth?.apiInfo?.storageApi;
  const allowed = storage?.allowed;
  if (!Array.isArray(allowed?.buckets) || allowed.buckets.length !== 1 ||
      allowed.buckets[0]?.name !== CANDIDATE_BUCKET ||
      allowed.buckets[0]?.id !== CANDIDATE_BUCKET_ID ||
      allowed.namePrefix !== CANDIDATE_PREFIX) throw blocked("B2_SCOPE_MISMATCH");
  if (!Array.isArray(allowed.capabilities) ||
      allowed.capabilities.length !== CANDIDATE_CAPABILITIES.length ||
      !CANDIDATE_CAPABILITIES.every(cap => allowed.capabilities.includes(cap)))
    throw blocked("B2_CAPABILITIES_MISMATCH");
  if (storage.s3ApiUrl !== CANDIDATE_ENDPOINT)
    throw blocked("B2_ENDPOINT_MISMATCH");
  if (typeof auth.authorizationToken !== "string" || !auth.authorizationToken)
    throw blocked("B2_AUTH_INVALID");
  return {
    bucket: CANDIDATE_BUCKET, bucketId: CANDIDATE_BUCKET_ID,
    prefix: CANDIDATE_PREFIX, endpoint: CANDIDATE_ENDPOINT,
    capabilities: [...CANDIDATE_CAPABILITIES],
    scopeVerified: true, objectAccessPerformed: false,
    storageActivationPerformed: false
  };
}

async function boundedJson(response) {
  const length=response.headers.get("content-length");
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_AUTH_BYTES)) {
    try {await response.body?.cancel();} catch {}
    throw blocked("B2_AUTH_INVALID");
  }
  if(!response.body)throw blocked("B2_AUTH_INVALID");
  const reader=response.body.getReader();
  const chunks=[];let bytes=0;
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>MAX_AUTH_BYTES){
        try{await reader.cancel();}catch{}
        throw blocked("B2_AUTH_INVALID");
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  }catch{throw blocked("B2_AUTH_INVALID");}
  finally{reader.releaseLock();}
}

export async function verifyCandidateB2Scope(env,fetchImpl=fetch){
  const id=env?.B2_KEY_ID, secret=env?.B2_APPLICATION_KEY;
  if(!candidateB2CredentialsPresent(env))throw blocked("B2_CREDENTIALS_UNAVAILABLE");
  if(!candidateB2TargetMatches(env))throw blocked("B2_TARGET_MISMATCH");
  let response;
  try{
    response=await fetchImpl(AUTH_URL,{
      method:"GET",redirect:"error",signal:AbortSignal.timeout(15000),
      headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64"),
        Accept:"application/json"}
    });
  }catch{throw blocked("B2_AUTH_UNAVAILABLE");}
  if(!response?.ok||response.redirected){
    try{await response?.body?.cancel();}catch{}
    throw blocked("B2_AUTH_REJECTED");
  }
  return assertCandidateB2Authorization(await boundedJson(response));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try {
    console.log(JSON.stringify(await verifyCandidateB2Scope(process.env)));
  } catch(error) {
    const safeCodes=new Set(["B2_CREDENTIALS_UNAVAILABLE","B2_TARGET_MISMATCH",
      "B2_AUTH_UNAVAILABLE","B2_AUTH_REJECTED","B2_AUTH_INVALID",
      "B2_SCOPE_MISMATCH","B2_CAPABILITIES_MISMATCH","B2_ENDPOINT_MISMATCH"]);
    console.error("BLOCKED: "+(safeCodes.has(error?.code)?error.code:"B2_SCOPE_UNVERIFIED"));
    process.exitCode=1;
  }
}
