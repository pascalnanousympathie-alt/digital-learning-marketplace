import { MAX_SCANNABLE_MEDIA_BYTES } from "./media-limits.js";
import { MAX_COVER_BYTES, coverUploadReady } from "./product-cover.js";
import { verifiedResumeEnabled } from "./verified-multipart.js";

export const SELLER_PLAN_PROTOCOL="planned-v1";
export function safeSellerFilename(value) {
  const cleaned=String(value||"file").replace(/[\\/\x00-\x1f\x7f]/g,"_").replace(/^\.+/,"").trim().slice(0,180);
  return cleaned||"file";
}
export function normalizeSellerPlan(items) {
  if(!Array.isArray(items)||items.length<1||items.length>31)throw new Error("Lot de fichiers invalide.");
  const ids=new Set();let covers=0,contents=0;
  const plan=items.map(item=>{
    if(!item||typeof item!=="object"||Array.isArray(item)||Object.keys(item).some(k=>!["mediaId","filename","byteSize","cover"].includes(k))||
      typeof item.mediaId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(item.mediaId)||
      ids.has(item.mediaId)||typeof item.filename!=="string"||item.filename!==safeSellerFilename(item.filename)||
      typeof item.cover!=="boolean"||!Number.isSafeInteger(item.byteSize)||item.byteSize<1||item.byteSize>(item.cover?MAX_COVER_BYTES:MAX_SCANNABLE_MEDIA_BYTES)){
      throw new Error("Fichier du lot invalide.");
    }
    ids.add(item.mediaId);if(item.cover)covers++;else contents++;
    return {mediaId:item.mediaId,filename:item.filename,byteSize:item.byteSize,cover:item.cover};
  });
  if(covers>1||contents<1||contents>30)throw new Error("Le lot doit contenir 1 à 30 fichiers vendus et au plus une couverture.");
  return plan;
}
export function missingPlanTable(error) {
  return /no such table:\s*(?:main\.)?seller_submission_items\b/i.test(String(error?.message||error));
}
export async function withPlanSchema(query) {
  try{return await query(true);}catch(error){if(!missingPlanTable(error))throw error;return query(false);}
}
export async function sellerPlanReady(env) {
  if(env?.SELLER_SUBMISSION_PLAN_ENABLED!=="true"||!verifiedResumeEnabled(env)||!env?.DB)return false;
  try {
    await env.DB.prepare("SELECT media_id,manifest_json FROM seller_submission_items LIMIT 0").all();
    await env.DB.prepare("SELECT resume_manifest_json,is_cover FROM media_multipart_uploads LIMIT 0").all();
    return true;
  }catch{return false;}
}
export async function readSellerPlan(db,productId) {
  return withPlanSchema(async hasSchema=>{
    if(!hasSchema)return [];
    const result=await db.prepare(`SELECT s.media_id AS mediaId,s.filename,s.byte_size AS byteSize,s.is_cover AS cover,
      CASE WHEN m.id IS NOT NULL AND u.id IS NULL AND s.manifest_json IS NOT NULL
          AND m.original_filename=s.filename AND m.byte_size=s.byte_size AND m.is_cover=s.is_cover
          AND EXISTS(SELECT 1 FROM media_inspections i WHERE i.media_id=m.id)
          AND EXISTS(SELECT 1 FROM media_scan_consents c JOIN products p ON p.id=s.product_id
            WHERE c.media_id=m.id AND c.seller_user_id=p.owner_user_id)
        THEN 'recorded'
        WHEN u.id IS NOT NULL AND u.status='uploading' AND u.cleanup_state='active' AND u.completion_state='open'
          AND s.manifest_json IS NOT NULL AND u.resume_manifest_json=s.manifest_json AND m.id IS NULL
        THEN 'transferring'
        WHEN s.manifest_json IS NULL AND u.id IS NULL AND m.id IS NULL THEN 'not_started'
        ELSE 'reconcile' END AS state
      FROM seller_submission_items s
      LEFT JOIN media_assets m ON m.product_id=s.product_id AND m.id=s.media_id
      LEFT JOIN media_multipart_uploads u ON u.product_id=s.product_id AND u.media_id=s.media_id
      WHERE s.product_id=? ORDER BY s.position`).bind(productId).all();
    return (result.results||[]).map(row=>({...row,cover:row.cover===1}));
  });
}
export async function planAdmission(db,productId,mediaId) {
  return withPlanSchema(async hasSchema=>hasSchema?await db.prepare(`
    SELECT COUNT(*) AS count,
      MAX(CASE WHEN media_id=? THEN filename END) AS filename,
      MAX(CASE WHEN media_id=? THEN byte_size END) AS byteSize,
      MAX(CASE WHEN media_id=? THEN is_cover END) AS cover,
      MAX(CASE WHEN media_id=? THEN manifest_json END) AS manifest
    FROM seller_submission_items WHERE product_id=?`).bind(mediaId,mediaId,mediaId,mediaId,productId).first():null);
}
export async function validatePlanCreation(env,items) {
  const plan=normalizeSellerPlan(items);
  if(!await sellerPlanReady(env)||plan.some(item=>item.cover)&&!await coverUploadReady(env))return null;
  return plan;
}
