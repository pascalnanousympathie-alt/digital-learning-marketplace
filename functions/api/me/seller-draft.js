import { workspaceJson as json,workspaceUser,workspaceBody,normalizeSellerDraft,sameDraftMetadata,
  sellerCanSaveDraft,getActiveSellerDraft,getSellerDraft } from "../../_shared/seller-workspace.js";

export async function onRequestGet({request,env}) {
  const context=await workspaceUser(request,env);
  if(context.response)return context.response;
  try{return json({draft:await getActiveSellerDraft(env.DB,context.user.id)||null});}
  catch{return json({error:"Brouillon indisponible."},503);}
}
export async function onRequestPost({request,env}) {
  const context=await workspaceUser(request,env);
  if(context.response)return context.response;
  const parsed=await workspaceBody(request,32*1024);
  if(parsed.response)return parsed.response;
  let draft;
  try{draft=normalizeSellerDraft(parsed.body);}catch{return json({error:"Brouillon invalide."},400);}
  const owner=context.user.id,db=env.DB;
  const conflict=()=>json({error:"Le brouillon a changé ou a déjà été soumis. Actualisez puis reprenez le brouillon enregistré."},409);
  try {
    if(!await sellerCanSaveDraft(db,context.user))return json({error:"Une formation vidéo payée est requise pour préparer une proposition."},403);
    const prior=await getSellerDraft(db,owner,draft.id);
    // Lost HTTP response: only the exact next revision may be recognized.
    if(prior?.revision===draft.revision+1&&sameDraftMetadata(prior,draft))return json({draft:prior,reused:true});
    if(draft.revision===0){
      if(prior||await getActiveSellerDraft(db,owner))return conflict();
      await db.prepare("INSERT INTO seller_drafts(id,owner_user_id,title,description,category,price_mga) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING")
        .bind(draft.id,owner,draft.title,draft.description,draft.category,draft.priceMga).run();
    }else{
      if(!prior||prior.revision!==draft.revision)return conflict();
      if(sameDraftMetadata(prior,draft))return json({draft:prior,reused:true});
      await db.prepare("UPDATE seller_drafts SET title=?,description=?,category=?,price_mga=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND owner_user_id=? AND submitted_at IS NULL AND revision=?")
        .bind(draft.title,draft.description,draft.category,draft.priceMga,draft.id,owner,draft.revision).run();
    }
    const saved=await getSellerDraft(db,owner,draft.id);
    if(saved?.revision!==draft.revision+1||!sameDraftMetadata(saved,draft))return conflict();
    return json({draft:saved},draft.revision===0?201:200);
  }catch(error){
    if(/Invalid initial seller draft|Invalid seller draft revision/.test(String(error?.message||error)))return conflict();
    return json({error:"Enregistrement du brouillon indisponible. Réessayez sans créer de doublon."},503);
  }
}
