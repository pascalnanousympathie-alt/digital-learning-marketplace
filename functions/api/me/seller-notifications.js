import { workspaceJson as json,workspaceUser,workspaceBody,isWorkspaceId } from "../../_shared/seller-workspace.js";

export async function onRequestGet({request,env}) {
  const context=await workspaceUser(request,env);
  if(context.response)return context.response;
  try{
    const db=env.DB,owner=context.user.id;
    const result=await db.prepare("SELECT e.id,e.product_id AS productId,p.title,e.action,"+
      "CASE WHEN e.action IN ('rejected','requested_changes') THEN e.reason ELSE NULL END AS reason,"+
      "e.created_at AS createdAt,r.read_at AS readAt FROM moderation_events e JOIN products p ON p.id=e.product_id "+
      "LEFT JOIN seller_notification_reads r ON r.event_id=e.id AND r.owner_user_id=p.owner_user_id "+
      "WHERE p.owner_user_id=? ORDER BY (r.read_at IS NOT NULL),e.created_at DESC,e.id DESC LIMIT 20").bind(owner).all();
    const count=await db.prepare("SELECT COUNT(*) AS unread FROM moderation_events e JOIN products p ON p.id=e.product_id "+
      "WHERE p.owner_user_id=? AND NOT EXISTS(SELECT 1 FROM seller_notification_reads r WHERE r.event_id=e.id AND r.owner_user_id=p.owner_user_id)").bind(owner).first();
    return json({items:result.results||[],unreadCount:Number(count?.unread||0)});
  }catch{return json({error:"Notifications indisponibles."},503);}
}
export async function onRequestPost({request,env}) {
  const context=await workspaceUser(request,env);
  if(context.response)return context.response;
  const parsed=await workspaceBody(request,1024);
  if(parsed.response)return parsed.response;
  if(Object.keys(parsed.body).some(key=>key!=="eventId")||!isWorkspaceId(parsed.body.eventId))return json({error:"Notification invalide."},400);
  const eventId=parsed.body.eventId,owner=context.user.id,db=env.DB;
  try{
    await db.prepare("INSERT INTO seller_notification_reads(event_id,owner_user_id) SELECT e.id,p.owner_user_id "+
      "FROM moderation_events e JOIN products p ON p.id=e.product_id WHERE e.id=? AND p.owner_user_id=? ON CONFLICT(event_id) DO NOTHING").bind(eventId,owner).run();
    const receipt=await db.prepare("SELECT r.read_at AS readAt FROM seller_notification_reads r JOIN moderation_events e ON e.id=r.event_id "+
      "JOIN products p ON p.id=e.product_id WHERE r.event_id=? AND r.owner_user_id=? AND p.owner_user_id=r.owner_user_id").bind(eventId,owner).first();
    if(!receipt)return json({error:"Notification introuvable."},404);
    return json({eventId,readAt:receipt.readAt});
  }catch{return json({error:"Confirmation de lecture indisponible."},503);}
}
