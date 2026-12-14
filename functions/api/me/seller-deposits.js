import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";
import { withCoverSchema, coverResult } from "../../_shared/product-cover.js";
import { withPlanSchema } from "../../_shared/seller-plan.js";

function json(body, status=200) {
  return Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}

export async function onRequestGet({request,env}) {
  let user;
  try { user=await authenticateRequest(request,env); }
  catch(error) { return authErrorResponse(error); }
  const params=new URL(request.url).searchParams;
  const id=params.get("id"), mediaId=params.get("mediaId"), limit=Number(params.get("limit")??10), offset=Number(params.get("offset")??0);
  const uuid=value=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  if((id!==null&&!uuid(id))||(mediaId!==null&&(!uuid(mediaId)||!uuid(id)))||
    !Number.isSafeInteger(limit)||limit<1||limit>30||!Number.isSafeInteger(offset)||offset<0||offset>10000) {
    return json({error:"Paramètres de suivi invalides."},400);
  }
  try {
    if(mediaId!==null){
      // A receipt means the server committed the media, inspection and consent.
      // It does not attest to a new object read, clean scan, or publication.
      const row=await withCoverSchema(hasSchema=>env.DB.prepare(
        "SELECT m.id,m.product_id AS productId,m.byte_size AS byteSize,m.review_status AS reviewStatus, "+(hasSchema?"m.is_cover, ":"")+
        "EXISTS (SELECT 1 FROM media_inspections i WHERE i.media_id=m.id) AS hasInspection, "+
        "EXISTS (SELECT 1 FROM media_scan_consents c WHERE c.media_id=m.id AND c.seller_user_id=p.owner_user_id) AS hasConsent, "+
        "EXISTS (SELECT 1 FROM media_multipart_uploads u WHERE u.media_id=m.id AND u.owner_user_id=p.owner_user_id AND u.product_id=p.id) AS unfinished "+
        "FROM media_assets m JOIN products p ON p.id=m.product_id WHERE p.owner_user_id=? AND p.id=? AND m.id=? LIMIT 1"
      ).bind(user.id,id,mediaId).first());
      if(!row)return json({error:"Confirmation de fichier introuvable."},404);
      if(!row.hasInspection||!row.hasConsent||row.unfinished||!Number.isSafeInteger(row.byteSize)||row.byteSize<=0)return json({error:"Enregistrement du fichier à réconcilier."},409);
      return json({recorded:true,media:{id:row.id,productId:row.productId,byteSize:row.byteSize,reviewStatus:row.reviewStatus,...coverResult(row)}});
    }
    // Always owner-scoped, even for administrators. Never select storage keys,
    // multipart upload IDs, secrets, scanner logs or another seller's metadata.
    const result=await withPlanSchema(hasPlanSchema=>withCoverSchema(hasSchema=>env.DB.prepare(
      "SELECT p.id,p.title,p.description,p.category,p.price_mga AS priceMga,p.status,p.created_at AS createdAt,p.reviewed_at AS reviewedAt, CASE WHEN p.status='rejected' THEN p.rejection_reason ELSE NULL END AS rejectionReason, "+
      (hasPlanSchema?"(SELECT COUNT(*) FROM seller_submission_items s WHERE s.product_id=p.id) AS plannedCount, "+
        "(SELECT COUNT(*) FROM seller_submission_items s WHERE s.product_id=p.id AND (s.manifest_json IS NULL OR NOT EXISTS(SELECT 1 FROM media_assets m WHERE m.id=s.media_id AND m.product_id=s.product_id))) AS plannedRemaining, ":"")+
      (hasSchema?"EXISTS(SELECT 1 FROM media_assets c WHERE c.product_id=p.id AND c.is_cover=1) AS hasCover, "+
        "EXISTS(SELECT 1 FROM media_assets c WHERE c.product_id=p.id AND c.is_cover=1 AND NOT EXISTS(SELECT 1 FROM media_inspections i WHERE i.media_id=c.id AND i.status='clean')) AS coverPending, ":"")+
      "(SELECT COUNT(*) FROM media_assets m WHERE m.product_id=p.id"+(hasSchema?" AND m.is_cover=0":"")+") AS fileCount, "+
      "(SELECT COALESCE(SUM(m.byte_size),0) FROM media_assets m WHERE m.product_id=p.id"+(hasSchema?" AND m.is_cover=0":"")+") AS byteSize, "+
      "(SELECT COUNT(*) FROM media_assets m WHERE m.product_id=p.id"+(hasSchema?" AND m.is_cover=0":"")+" AND EXISTS (SELECT 1 FROM media_inspections i WHERE i.media_id=m.id AND i.status='clean')) AS cleanCount, "+
      "(SELECT COUNT(*) FROM media_assets m WHERE m.product_id=p.id AND EXISTS (SELECT 1 FROM media_inspections i WHERE i.media_id=m.id AND i.status IN ('infected','error'))) AS issueCount, "+
      "(SELECT COUNT(*) FROM media_multipart_uploads u WHERE u.product_id=p.id AND u.owner_user_id=p.owner_user_id) AS unfinishedTransfers "+
      "FROM products p WHERE p.owner_user_id=? "+(id===null?"":"AND p.id=? ")+"ORDER BY p.created_at DESC,p.id DESC LIMIT ? OFFSET ?"
    ).bind(user.id,...(id===null?[]:[id]),limit+1,offset).all()));
    const rows=result.results||[];
    if(id!==null&&!rows.length)return json({error:"Dépôt introuvable."},404);
    const items=rows.slice(0,limit).map(row=>({
      ...row,
      canCompleteEmpty:row.status==="pending"&&Number(row.plannedCount||0)===0&&Number(row.fileCount)===0&&Number(row.unfinishedTransfers)===0
    }));
    return json({items,nextOffset:id===null&&rows.length>limit&&offset+limit<=10000?offset+limit:null});
  }catch{
    return json({error:"Le suivi de vos dépôts est momentanément indisponible."},503);
  }
}
