// Explicit, same-document route allowlist. Never uses URL text as a selector or API input.
const routes=new Map([
 ["accueil",{view:"catalogue",section:"accueil"}],
 ["catalogue-content",{view:"catalogue",section:"catalogue-content"}],
 ["catalogue-faq",{view:"catalogue",section:"catalogue-faq"}],
 ["view-espace",{view:"espace",section:""}],
 ["member-summary",{view:"espace",section:"member-summary"}],
 ["member-library",{view:"espace",section:"member-library"}],
 ["member-wallet",{view:"espace",section:"member-wallet"}],
 ["member-referral",{view:"espace",section:"member-referral"}],
 ["member-activity",{view:"espace",section:"member-activity"}],
 ["view-vendeur",{view:"vendeur",section:""}],
 ["seller-deposits",{view:"vendeur",section:"seller-deposits"}],
 ["seller-rules",{view:"vendeur",section:"seller-rules"}],
 ["seller-form",{view:"vendeur",section:"seller-form"}],
 ["view-moderation",{view:"moderation",section:"",role:"team"}],
 ["admin-content-queue",{view:"moderation",section:"admin-content-queue",role:"team"}],
 ["withdrawal-review-panel",{view:"moderation",section:"withdrawal-review-panel",role:"admin"}],
 ["operations-agent-panel",{view:"moderation",section:"operations-agent-panel",role:"admin"}],
 ["ai-router-panel",{view:"moderation",section:"ai-router-panel",role:"admin"}]
]);
const defaults={catalogue:"catalogue-content",espace:"view-espace",vendeur:"view-vendeur",moderation:"view-moderation"};
export function resolvePageRoute(hash,role){
 const id=hash===""||hash==="#"||hash==="#view-catalogue"?"accueil":typeof hash==="string"&&hash.startsWith("#")?hash.slice(1):"";
 const route=routes.get(id);
 if(!route)return null;
 const allowed=route.role==="admin"?role==="admin":route.role==="team"?["moderator","admin"].includes(role):true;
 return {...route,id,allowed};
}
function routeFromControl(control,role){
 if(control.id==="browse-button"||control.dataset?.homeCategory)return resolvePageRoute("#catalogue-content",role);
 if(control.id==="product-detail-library")return resolvePageRoute("#member-library",role);
 if(control.matches?.(".section-shortcuts a"))return resolvePageRoute(control.getAttribute("href"),role);
 const name=control.dataset?.go||control.dataset?.view;
 const section=routes.get(control.dataset?.section);
 if(section?.view===name)return resolvePageRoute("#"+control.dataset.section,role);
 if(!Object.prototype.hasOwnProperty.call(defaults,name))return null;
 return resolvePageRoute("#"+defaults[name],role);
}
export function bindPageNavigation({doc,view,getRole,openRoute}){
 let lastHash=null,initial=true;
 function mark(route){
  doc.documentElement?.setAttribute?.("data-page",route.id);
  const selected=route.view==="catalogue"?(route.id==="accueil"?"accueil":"catalogue-content"):null;
  doc.querySelectorAll("[data-route-tab]").forEach(node=>{
   const active=node.dataset.routeTab===selected;
   node.classList.toggle("active",active);
   if(active)node.setAttribute("aria-current","page");else node.removeAttribute("aria-current");
  });
  doc.querySelectorAll(".section-shortcuts a").forEach(node=>{
   if(node.getAttribute("href")==="#"+route.id)node.setAttribute("aria-current","location");else node.removeAttribute("aria-current");
  });
 }
 function record(route){
  if(!route?.allowed)return;
  const hash="#"+route.id;
  if(view.location.hash!==hash)view.history.pushState(null,"",hash);
  lastHash=view.location.hash;mark(route);
 }
 function restore(){
  const hash=view.location.hash||"";
  if(hash===lastHash)return;
  lastHash=hash;
  const first=initial;initial=false;
  const route=resolvePageRoute(hash,getRole());
  if(!route)return;
  if(!route.allowed){
   const home=resolvePageRoute("#accueil",getRole());
   view.history.replaceState(null,"","#accueil");lastHash=view.location.hash;
   mark(home);openRoute(home);return;
  }
  mark(route);
  if(hash||!first)openRoute(route);
 }
 doc.addEventListener("click",event=>{
  const control=event.target?.closest?.("[data-view],[data-go],[data-home-category],#browse-button,#product-detail-library,.section-shortcuts a");
  if(!control||control.hidden||control.closest?.("[hidden]"))return;
  const route=routeFromControl(control,getRole());
  if(!route?.allowed)return;
  if(control.matches?.(".section-shortcuts a")||control.id==="product-detail-library"){
   event.preventDefault();openRoute(route);
  }
  record(route);
 });
 view.addEventListener("popstate",restore);
 view.addEventListener("hashchange",restore);
 restore();
 return {restore};
}
