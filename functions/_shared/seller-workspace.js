import { authenticateRequest, authErrorResponse } from "./rbac.js";
import { readBoundedJson } from "./http.js";

export const workspaceJson=(body,status=200)=>Response.json(body,{status,headers:{
  "Cache-Control":"no-store","X-Content-Type-Options":"nosniff"
}});
export const isWorkspaceId=value=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);

export async function sellerWorkspaceReady(env) {
  if(env?.SELLER_WORKSPACE_ENABLED!=="true"||!env.DB)return false;
  try {
    await env.DB.prepare("SELECT revision,submitted_at FROM seller_drafts LIMIT 0").all();
    await env.DB.prepare("SELECT event_id,read_at FROM seller_notification_reads LIMIT 0").all();
    return true;
  }catch{return false;}
}
export async function workspaceUser(request,env) {
  let user;
  try{user=await authenticateRequest(request,env);}
  catch(error){return {response:authErrorResponse(error)};}
  if(!await sellerWorkspaceReady(env))return {response:workspaceJson({error:"Espace vendeur indisponible."},503)};
  return {user};
}
export async function workspaceBody(request,maxBytes) {
  if(request.headers.get("content-type")?.split(";",1)[0].trim().toLowerCase()!=="application/json")
    return {response:workspaceJson({error:"Content-Type application/json requis."},415)};
  const parsed=await readBoundedJson(request,maxBytes);
  if(!parsed.ok)return {response:workspaceJson({error:parsed.error},parsed.status)};
  if(!parsed.value||typeof parsed.value!=="object"||Array.isArray(parsed.value))
    return {response:workspaceJson({error:"Objet JSON requis."},400)};
  return {body:parsed.value};
}
export function normalizeSellerDraft(body) {
  if(Object.keys(body).some(key=>!["id","revision","title","description","category","priceMga"].includes(key))||
    !isWorkspaceId(body.id)||!Number.isSafeInteger(body.revision)||body.revision<0||
    typeof body.title!=="string"||typeof body.description!=="string"||
    !["Business","Numérique","Design","Développement"].includes(body.category)||
    (body.priceMga!==null&&(!Number.isSafeInteger(body.priceMga)||body.priceMga<1000||body.priceMga>100000000)))
    throw new Error("Brouillon invalide.");
  const title=body.title.trim(),description=body.description.trim();
  if(title.length>120||description.length>5000||body.revision>=Number.MAX_SAFE_INTEGER)
    throw new Error("Brouillon invalide.");
  return {id:body.id,revision:body.revision,title,description,category:body.category,priceMga:body.priceMga};
}
export function sameDraftMetadata(a,b) {
  return a?.title===b.title&&a.description===b.description&&a.category===b.category&&a.priceMga===b.priceMga;
}
export async function sellerCanSaveDraft(db,user) {
  if(user.role==="admin")return true;
  const row=await db.prepare("SELECT COUNT(DISTINCT p.id) AS completed_count FROM purchases p "+
    "JOIN products pr ON pr.id=p.product_id AND pr.status='approved' "+
    "JOIN media_assets m ON m.product_id=pr.id AND m.review_status='approved' AND m.media_type='video' "+
    "WHERE p.buyer_user_id=? AND p.status='paid'").bind(user.id).first();
  return Number(row?.completed_count||0)>0;
}
const draftColumns="id,revision,title,description,category,price_mga AS priceMga,updated_at AS updatedAt";
export async function getActiveSellerDraft(db,owner) {
  return db.prepare("SELECT "+draftColumns+" FROM seller_drafts WHERE owner_user_id=? AND submitted_at IS NULL LIMIT 1").bind(owner).first();
}
export async function getSellerDraft(db,owner,id) {
  return db.prepare("SELECT "+draftColumns+" FROM seller_drafts WHERE owner_user_id=? AND id=? AND submitted_at IS NULL LIMIT 1").bind(owner,id).first();
}
