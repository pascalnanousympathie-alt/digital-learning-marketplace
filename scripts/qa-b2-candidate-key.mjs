// Standalone operator CLI with a read-only B2 authorization GET. Never use as runtime configuration.
import {pathToFileURL} from 'node:url';
import {CANDIDATE_BUCKET, CANDIDATE_ENDPOINT, verifyCandidateB2Scope} from './verify-b2-candidate-scope.mjs';

export async function checkDedicatedKey(env, transport) {
  // The operator file can contain only credentials. Never replace a partially specified target.
  const implicit = env.B2_BUCKET === undefined && env.B2_S3_ENDPOINT === undefined;
  const target = implicit ? {B2_BUCKET:CANDIDATE_BUCKET, B2_S3_ENDPOINT:CANDIDATE_ENDPOINT} : {};
  const result = await verifyCandidateB2Scope({...env, ...target}, transport);
  return {scopeVerified:result.scopeVerified, objectAccessPerformed:result.objectAccessPerformed,
    targetSource:implicit ? 'contract' : 'environment', remoteBindingVerified:false};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await checkDedicatedKey(process.env)));
  } catch (error) {
    const known = ['B2_CREDENTIALS_UNAVAILABLE','B2_TARGET_MISMATCH','B2_AUTH_UNAVAILABLE',
      'B2_AUTH_REJECTED','B2_AUTH_INVALID','B2_SCOPE_MISMATCH','B2_CAPABILITIES_MISMATCH','B2_ENDPOINT_MISMATCH'];
    console.error(known.includes(error?.code) ? error.code : 'B2_SCOPE_UNVERIFIED');
    process.exitCode = 1;
  }
}
