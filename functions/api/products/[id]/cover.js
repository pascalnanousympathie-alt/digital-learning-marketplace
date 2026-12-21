import { getMediaBucket } from "../../../_shared/b2-storage.js";
import { detectMediaMimeType, isSafeMediaObjectKey } from "../../../_shared/media-types.js";
import { readBoundedBytes } from "../../../_shared/http.js";
import { MAX_COVER_BYTES, isCoverMime, missingCoverColumn } from "../../../_shared/product-cover.js";
import { sha256Bytes } from "../../../_shared/verified-multipart.js";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(status)=>Response.json({error:"Couverture indisponible."},{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function onRequestGet({env,params}) {
  const productId=params?.id;
  if(typeof productId!=="string"||!UUID.test(productId))return fail(400);
  if(!env?.DB)return fail(503);
  try {
    // Only an explicitly designated, approved image is public; the product
    // itself must be published and the complete clean attestation current.
    const media=await env.DB.prepare(`
      SELECT m.id,m.product_id AS productId,m.private_object_key AS objectKey,
        m.mime_type AS mimeType,m.byte_size AS byteSize,i.sha256
      FROM media_assets m JOIN products p ON p.id=m.product_id
      JOIN media_inspections i ON i.media_id=m.id
      WHERE p.id=? AND p.status='approved' AND m.is_cover=1 AND m.review_status='approved'
        AND m.media_type='document' AND m.mime_type IN ('image/jpeg','image/png','image/webp')
        AND i.status='clean' AND i.scan_complete=1 AND i.limits_exceeded=0 AND i.bytes_scanned=m.byte_size
        AND EXISTS(SELECT 1 FROM media_scan_consents c WHERE c.media_id=m.id AND c.seller_user_id=p.owner_user_id AND c.revoked_at IS NULL)
      LIMIT 1`).bind(productId).first();
    if(!media)return fail(404);
    if(media.productId!==productId||!isCoverMime(media.mimeType)||!isSafeMediaObjectKey(productId,media.id,media.objectKey,media.mimeType)||
      !Number.isSafeInteger(media.byteSize)||media.byteSize<1||media.byteSize>MAX_COVER_BYTES||!(/^[a-f0-9]{64}$/.test(media.sha256||"")))return fail(409);
    const bucket=getMediaBucket(env);
    if(!bucket)return fail(503);
    const object=await bucket.get(media.objectKey);
    if(!object)return fail(404);
    if(object.size!==media.byteSize||!object.body){try{await object.body?.cancel();}catch{}return fail(409);}
    const parsed=await readBoundedBytes(new Response(object.body),media.byteSize);
    if(!parsed.ok||parsed.value.byteLength!==media.byteSize||detectMediaMimeType(parsed.value.subarray(0,80))!==media.mimeType||
      await sha256Bytes(parsed.value)!==media.sha256)return fail(409);
    return new Response(parsed.value,{headers:{"Content-Type":media.mimeType,"Content-Length":String(media.byteSize),
      "Cache-Control":"no-store","Content-Disposition":"inline","X-Content-Type-Options":"nosniff",
      "Content-Security-Policy":"default-src 'none'; sandbox","Referrer-Policy":"no-referrer"}});
  } catch(error){return fail(missingCoverColumn(error)?404:503);}
}
