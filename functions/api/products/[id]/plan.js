import { authenticateRequest, authErrorResponse } from "../../../_shared/rbac.js";
import { readSellerPlan } from "../../../_shared/seller-plan.js";
const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function onRequestGet({request,env,params}) {
  let user;try{user=await authenticateRequest(request,env);}catch(error){return authErrorResponse(error);}
  const id=params?.id;
  if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Identifiant invalide."},400);
  try{
    const product=await env.DB.prepare("SELECT id,status FROM products WHERE id=? AND owner_user_id=? LIMIT 1").bind(id,user.id).first();
    if(!product)return json({error:"Dépôt introuvable."},404);
    const items=await readSellerPlan(env.DB,id);
    if(!items.length)return json({error:"Aucun lot planifié pour ce dépôt."},404);
    return json({productId:id,status:product.status,items});
  }catch{return json({error:"Lot indisponible. Réessayez sans créer de doublon."},503);}
}
