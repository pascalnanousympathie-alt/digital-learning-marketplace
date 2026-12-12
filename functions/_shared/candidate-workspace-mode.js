// The first isolated candidate phase exposes anonymous read-only metadata.
// A distinct, explicitly reviewed contract is needed for media/payment activation.
export const CANDIDATE_MODE = "candidate-workspace-v1";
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
  return env?.ACADEMIE_RUNTIME_MODE === CANDIDATE_MODE &&
    typeof env.DB?.prepare === "function" &&
    Object.entries(CANDIDATE_FLAGS).every(([name,value])=>env[name]===value) &&
    env.TURNSTILE_ALLOWED_HOSTNAME === new URL(CANDIDATE_ORIGIN).hostname &&
    !["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","TURNSTILE_SITE_KEY","TURNSTILE_SECRET_KEY"].some(name=>Object.hasOwn(env,name)) &&
    !Object.keys(env).some(candidateForbiddenBinding);
}

const getRoutes = new Set(["/api/health", "/api/config", "/api/products"]);
export function candidateRouteAllowed(request) {
  const url = new URL(request.url);
  if (url.origin !== CANDIDATE_ORIGIN) return false;
  if (request.method !== "GET") return false;
  return getRoutes.has(url.pathname) ||
    /^\/api\/products\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(url.pathname);
}

export async function candidateSchemaReady(db) {
  try {
    const row=await db.prepare("SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1").first();
    return row?.name === CANDIDATE_LAST_MIGRATION;
  } catch { return false; }
}
