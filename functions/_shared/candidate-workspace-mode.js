import { CANDIDATE_B2_BINDINGS,candidateB2CredentialsPresent,candidateB2TargetMatches } from "./candidate-storage-scope.js";
// The first isolated candidate phase exposes anonymous read-only metadata.
// A distinct, explicitly reviewed contract is needed for media/payment activation.
export const CANDIDATE_MODE = "candidate-workspace-v1";
// Authenticated metadata-only phase; never enables paid content or providers.
export const CANDIDATE_AUTH_MODE = "candidate-workspace-v2";
// Storage configuration qualification only. Same metadata route allowlist;
// no provider object operations, media routes, scanning or payment.
export const CANDIDATE_STORAGE_MODE = "candidate-storage-v3";
// Inactive unless a dedicated QA profile, account and product are provided.
export const ANQA_MODE = "candidate-papi-sandbox-v4";
export const MEDIA_QA_MODE = "candidate-media-qa-v4";
export const MEDIA_QA_FIXTURE_TITLE = "Candidate media QA fixture (synthetic only)";
const fixtureId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const sandboxBindings = new Set(["PAPI_SANDBOX_SHOP_CODE","PAPI_SANDBOX_API_KEY","PAPI_SANDBOX_SIGNING_SECRET"]);
export function anqaCredentialsValid(env) {
  return env.PAPI_SANDBOX_SHOP_CODE === "ANQA" &&
    typeof env.PAPI_SANDBOX_API_KEY === "string" && /^[!-~]{16,1024}$/.test(env.PAPI_SANDBOX_API_KEY) &&
    typeof env.PAPI_SANDBOX_SIGNING_SECRET === "string" && /^pwhsec_[a-f0-9]{64}$/.test(env.PAPI_SANDBOX_SIGNING_SECRET);
}
export const CANDIDATE_TURNSTILE_SITE_KEY = "0x4AAAAAAGsKBuJFlV-hr3Fb";
export const CANDIDATE_GOOGLE_CLIENT_ID = "831223867098-u9m69cvhr3cuc3ecpie6o53n034ks5qm.apps.googleusercontent.com";
export function candidateFixtureMode(env) {
  return env?.ACADEMIE_RUNTIME_MODE === ANQA_MODE || env?.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE;
}
export function candidateAuthMode(env) {
  return env?.ACADEMIE_RUNTIME_MODE === ANQA_MODE || env?.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE ||
    env?.ACADEMIE_RUNTIME_MODE === CANDIDATE_AUTH_MODE ||
    env?.ACADEMIE_RUNTIME_MODE === CANDIDATE_STORAGE_MODE;
}

export const CANDIDATE_HOST = "academie-numerique-candidate.pages.dev";
export const CANDIDATE_ORIGIN = "https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev";
export function isCandidateHost(request) {
  const host=new URL(request.url).hostname;
  return host===CANDIDATE_HOST || host.endsWith("."+CANDIDATE_HOST);
}
export const CANDIDATE_DB_ID = "d2f844d4-d5dd-46d0-a985-d0d31efeeb13";
export const CANDIDATE_LAST_MIGRATION = "0024_seller_workspace.sql";

export const CANDIDATE_FLAGS = Object.freeze({
  SELLER_WORKSPACE_ENABLED: "false",
  VERIFIED_MULTIPART_RESUME_ENABLED: "false",
  PRODUCT_COVERS_ENABLED: "false",
  SELLER_SUBMISSION_PLAN_ENABLED: "false",
  PRIVATE_MEDIA_SCAN_ENABLED: "false",
  PAPI_SANDBOX_ONLY: "false",
  BSC_CHECKOUT_ENABLED: "false",
  BSC_LIVE_PAYMENTS_APPROVED: "false"
});

const forbiddenBindings = new Set([
  "OPERATIONS_AGENT", "AI", "AI_GATEWAY_ID", "MEDIA_BUCKET",
  "MEDIA_SCANNER", "MEDIA_SCAN_DISPATCH"
]);
export function candidateForbiddenBinding(name) {
  if (forbiddenBindings.has(name)) return true;
  if (Object.hasOwn(CANDIDATE_FLAGS,name)) return false;
  return /^(?:B2_|MEDIA_SCAN_|PRIVATE_MEDIA_SCAN_|PAPI_|BSC_)/.test(name);
}

export function candidateConfigSafe(env) {
  const authenticated=candidateAuthMode(env);
  const sandbox=env?.ACADEMIE_RUNTIME_MODE===ANQA_MODE;
  const media=env?.ACADEMIE_RUNTIME_MODE===MEDIA_QA_MODE;
  const storage=sandbox || media || env?.ACADEMIE_RUNTIME_MODE===CANDIDATE_STORAGE_MODE;
  if ((sandbox || media) && ![env.CANDIDATE_QA_USER_ID,env.CANDIDATE_QA_PRODUCT_ID]
      .every(id=>typeof id==="string" && fixtureId.test(id))) return false;
  if ((sandbox || media) && env.CANDIDATE_QA_USER_ID===env.CANDIDATE_QA_PRODUCT_ID) return false;
  if (sandbox && !anqaCredentialsValid(env)) return false;
  const enabled = new Set(authenticated ? ["SELLER_WORKSPACE_ENABLED"] : []);
  if (sandbox) enabled.add("PAPI_SANDBOX_ONLY");
  if (media) {
    enabled.add("VERIFIED_MULTIPART_RESUME_ENABLED");
    enabled.add("PRODUCT_COVERS_ENABLED");
  }
  if ((!authenticated && env?.ACADEMIE_RUNTIME_MODE !== CANDIDATE_MODE) ||
      typeof env.DB?.prepare !== "function" ||
      !Object.entries(CANDIDATE_FLAGS).every(([name,value])=>
        env[name]===(enabled.has(name)?"true":value)) ||
      env.TURNSTILE_ALLOWED_HOSTNAME !== new URL(CANDIDATE_ORIGIN).hostname ||
      Object.keys(env).some(name=>candidateForbiddenBinding(name)&&
        !(sandbox&&sandboxBindings.has(name))&&
        !(storage&&CANDIDATE_B2_BINDINGS.includes(name)))) return false;
  if(storage&&(!candidateB2TargetMatches(env)||!candidateB2CredentialsPresent(env))) return false;
  if (!authenticated) {
    return !["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","TURNSTILE_SITE_KEY","TURNSTILE_SECRET_KEY"].some(name=>Object.hasOwn(env,name));
  }
  // The actual OAuth registration must be verified by the operator before
  // activation. The candidate never accepts the historical Google audience.
  return env.GOOGLE_CLIENT_ID===CANDIDATE_GOOGLE_CLIENT_ID &&
    !Object.hasOwn(env,"GOOGLE_CLIENT_SECRET") &&
    env.TURNSTILE_SITE_KEY===CANDIDATE_TURNSTILE_SITE_KEY &&
    typeof env.TURNSTILE_SECRET_KEY==="string" && !!env.TURNSTILE_SECRET_KEY.trim();
}

const getRoutes = new Set(["/api/health", "/api/config", "/api/products"]);
const authenticatedGetRoutes = new Set([
  "/api/me","/api/me/seller-deposits","/api/me/seller-draft",
  "/api/me/seller-notifications","/api/me/purchases"
]);
const authenticatedPostRoutes = new Set(["/api/me/seller-draft","/api/me/seller-notifications"]);
export function candidateRouteAllowed(request,env) {
  const url = new URL(request.url);
  if (url.origin !== CANDIDATE_ORIGIN) return false;
  const authenticated=candidateAuthMode(env);
  if (env?.ACADEMIE_RUNTIME_MODE === ANQA_MODE) {
    if (request.method === "GET" && url.pathname === "/api/papi/status") return true;
    if (request.method === "POST" && ["/api/papi/checkout","/api/webhooks/papi"].includes(url.pathname)) return true;
  }
  if (env?.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE &&
      url.pathname === "/api/products/"+env.CANDIDATE_QA_PRODUCT_ID+"/media") {
    return ["GET","POST","PUT","DELETE"].includes(request.method);
  }
  // QA v4 is a provider-fixture-only window. Metadata writes remain enabled
  // in v2/v3, but are not needed for media or Papi qualification.
  if (request.method === "POST") return authenticated && !candidateFixtureMode(env) && authenticatedPostRoutes.has(url.pathname);
  if (request.method !== "GET") return false;
  return getRoutes.has(url.pathname) || (authenticated&&authenticatedGetRoutes.has(url.pathname)) ||
    /^\/api\/products\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(url.pathname);
}

export async function candidateSchemaReady(db) {
  try {
    const row=await db.prepare("SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1").first();
    return row?.name === CANDIDATE_LAST_MIGRATION;
  } catch { return false; }
}
