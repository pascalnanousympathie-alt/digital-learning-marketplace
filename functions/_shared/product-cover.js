import { verifiedResumeEnabled } from "./verified-multipart.js";

export const MAX_COVER_BYTES = 5 * 1024 * 1024;
export const isCoverMime = mime => ["image/jpeg","image/png","image/webp"].includes(mime);
export function coverUploadEnabled(env) {
  return env?.PRODUCT_COVERS_ENABLED === "true" && verifiedResumeEnabled(env);
}

// Probe only for the optional creation feature; public reads and content
// accounting require the additive migration before deploying this version.
export async function coverUploadReady(env) {
  if (!coverUploadEnabled(env) || !env?.DB) return false;
  try {
    await env.DB.prepare("SELECT is_cover FROM media_assets LIMIT 0").all();
    await env.DB.prepare("SELECT is_cover, resume_manifest_json FROM media_multipart_uploads LIMIT 0").all();
    return true;
  } catch { return false; }
}
export const coverResult = row => row?.is_cover === 1 ? { cover: true } : {};

// Before migration 0022 there cannot be a cover row. Only the precise
// missing-column error permits the old query; operational errors fail closed.
export function missingCoverColumn(error) {
  return /no such column:\s*(?:[a-z_][a-z0-9_]*\.)?is_cover\b/i.test(String(error?.message||error));
}
export async function withCoverSchema(query) {
  try { return await query(true); }
  catch(error) {
    if (!missingCoverColumn(error)) throw error;
    return query(false);
  }
}
