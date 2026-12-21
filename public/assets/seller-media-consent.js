// No stored acceptance, automatic retry or user-supplied markup.
export function mountConsent(card,product,api,active) {
  const element=(tag,text="")=>{
    const el=document.createElement(tag);
    el.textContent=text;
    return el;
  };
  const action=(text,fn)=>{
    const button=element("button",text);
    button.type="button";
    button.className="btn-small";
    button.addEventListener("click",async()=>{
      if(button.disabled||!button.isConnected||!active())return;
      button.disabled=true;
      try { await fn(); }
      catch {
        if(active()&&card.isConnected){
          panel.replaceChildren();
          status.textContent="État non confirmé. Relisez les consentements avant toute nouvelle décision.";
        }
      } finally { button.disabled=false; }
    });
    return button;
  };
  const status=element("p"),panel=element("div");
  status.setAttribute("role","status");
  const path="/api/me/media-consent?";
  const load=action("Gérer les consentements par fichier",async()=>{
    panel.replaceChildren();
    status.textContent="Lecture des fichiers…";
    const {items}=await api(path+"product="+encodeURIComponent(product));
    if(!active()||!card.isConnected)return;
    status.textContent=items.length?"Sélectionnez un fichier pour lire sa décision.":"Aucune décision enregistrée.";
    for(const {media,filename} of items){
      const row=element("div"),detail=element("div");
      row.className="verified-transfer";
      const url=path+"media="+encodeURIComponent(media);
      const read=action("Voir la décision",async()=>{
        detail.replaceChildren();
        const current=await api(url);
        if(!active()||!row.isConnected)return;
        if(current.media!==media||!current.priorId)throw new Error();
        const {priorId,priorRevokedAt,offer}=current;
        async function submit(decision,terms={}){
          const requestId=crypto.randomUUID();
          panel.replaceChildren();
          load.disabled=true;
          status.textContent="Enregistrement…";
          try{
            const receipt=await api(url,{method:"POST",headers:{"Content-Type":"application/json"},
              body:JSON.stringify({media,priorId,priorRevokedAt,decision,requestId,...terms})});
            if(!active()||!card.isConnected)return;
            if(receipt.requestId!==requestId||receipt.decision!==decision)throw new Error();
            status.textContent="Décision enregistrée. Relisez le fichier pour vérifier son état actuel.";
          }finally{load.disabled=false;}
        }
        if(priorRevokedAt===null){
          detail.append(element("p","Accord non retiré. Le retrait annule les contrôles en attente."),
            action("Retirer mon accord",()=>submit("withdraw")));
        }else detail.append(element("p","Accord retiré."));
        if(!offer){
          detail.append(element("p","Renouvellement indisponible en l’absence de notice approuvée."));
          return;
        }
        const {noticeText,consentText,noticeVersion,consentVersion,noticeHash,consentHash}=offer;
        const label=element("label"),box=element("input");
        box.type="checkbox";
        box.checked=false;
        label.append(box,element("span",consentText));
        const renew=action("Renouveler pour ce fichier",()=>{
          if(box.checked)return submit("renew",{accepted:true,noticeVersion,consentVersion,noticeHash,consentHash});
        });
        renew.disabled=true;
        box.addEventListener("change",()=>{renew.disabled=!box.checked;});
        detail.append(element("strong","Notice "+noticeVersion),element("p",noticeText),label,renew);
      });
      row.append(element("strong",filename),read,detail);
      panel.append(row);
    }
  });
  card.append(load,status,panel);
}
