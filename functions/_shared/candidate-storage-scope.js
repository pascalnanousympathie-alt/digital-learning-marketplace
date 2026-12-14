// Non-secret target contract shared by the candidate runtime and offline
// authorization-scope preflight. Does not activate storage or media routes.
export const CANDIDATE_BUCKET = "academie-numerique-candidate-20261212";
export const CANDIDATE_BUCKET_ID = "48122637d0a36b9ead230917";
export const CANDIDATE_PREFIX = "products/";
export const CANDIDATE_ENDPOINT = "https://s3.us-east-005.backblazeb2.com";
export const CANDIDATE_CAPABILITIES = Object.freeze(["deleteFiles","readFiles","writeFiles"]);
export const CANDIDATE_B2_BINDINGS = Object.freeze([
  "B2_BUCKET","B2_S3_ENDPOINT","B2_KEY_ID","B2_APPLICATION_KEY"
]);

export function candidateB2CredentialsPresent(env) {
  const id=env?.B2_KEY_ID,secret=env?.B2_APPLICATION_KEY;
  return typeof id==="string"&&id.length>=10&&id.length<=256&&
    typeof secret==="string"&&secret.length>=20&&secret.length<=1024&&
    !/[\s:\0]/.test(id)&&!/[\s\0]/.test(secret);
}
export function candidateB2TargetMatches(env) {
  return env?.B2_BUCKET===CANDIDATE_BUCKET&&env?.B2_S3_ENDPOINT===CANDIDATE_ENDPOINT;
}
