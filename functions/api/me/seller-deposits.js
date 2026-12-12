import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";

function json(body, status=200) {
  return Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}

export async function onRequestGet({request,env}) {
  let user;
  try { user=await authenticateRequest(request,env); }
  catch(error) { return authErrorResponse(error); }
  const params=new URL(request.url).searchParams;
  const id=params.get("id"), limit=Number(params.get("limit")??10), offset=Number(params.get("offset")??0);
  if((id!==null&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))||
    !Number.isSafeInteger(limit)||limit<1||limit>30||!Number.isSafeInteger(offset)||offset<0||offset>10000) {
    return json({error:"Paramètres de suivi invalides."},400);
  }
  try {
    // Always owner-scoped, even for administrators. Never select storage keys,
    // multipart upload IDs, secrets, scanner logs or another seller's metadata.
    const result=await env.DB.prepare(
      "SELECT p.id,p.title,p.description,p.category,p.price_mga AS priceMga,p.status,p.created_at AS createdAt,p.reviewed_at AS reviewedAt, CASE WHEN p.status='rejected' THEN p.rejection_reason ELSE NULL END AS rejectionReason, "+
      "(SELECT COUNT(*) FROM media_assets m WHERE m.product_id=p.id) AS fileCount, "+
      "(SELECT COALESCE(SUM(m.byte_size),0) FROM media_assets m WHERE m.product_id=p.id) AS byteSize, "+
      "(SELECT COUNT(*) FROM media_assets m WHERE m.product_id=p.id AND EXISTS (SELECT 1 FROM media_inspections i WHERE i.media_id=m.id AND i.status='clean')) AS cleanCount, "+
      "(SELECT COUNT(*) FROM media_assets m WHERE m.product_id=p.id AND EXISTS (SELECT 1 FROM media_inspections i WHERE i.media_id=m.id AND i.status IN ('infected','error'))) AS issueCount, "+
      "(SELECT COUNT(*) FROM media_multipart_uploads u WHERE u.product_id=p.id AND u.owner_user_id=p.owner_user_id) AS unfinishedTransfers "+
      "FROM products p WHERE p.owner_user_id=? "+(id===null?"":"AND p.id=? ")+"ORDER BY p.created_at DESC,p.id DESC LIMIT ? OFFSET ?"
    ).bind(user.id,...(id===null?[]:[id]),limit+1,offset).all();
    const rows=result.results||[];
    if(id!==null&&!rows.length)return json({error:"Dépôt introuvable."},404);
    const items=rows.slice(0,limit).map(row=>({
      ...row,
      canCompleteEmpty:row.status==="pending"&&Number(row.fileCount)===0&&Number(row.unfinishedTransfers)===0
    }));
    return json({items,nextOffset:id===null&&rows.length>limit&&offset+limit<=10000?offset+limit:null});
  }catch{
    return json({error:"Le suivi de vos dépôts est momentanément indisponible."},503);
  }
}
