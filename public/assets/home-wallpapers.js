// Reuse same-origin, integrity-checked artwork. Persist only visual preferences.
import { WALLPAPERS, WALLPAPER_ROTATION_MS } from "./launcher-wallpapers.js?v=20261212-wallpaper-v2";
const PREF="an-home-wallpaper-v1";
const validIndex=value=>Number.isInteger(value)&&value>=0&&value<WALLPAPERS.length;
export function createHomeWallpapers({layers,counter,previous,next,pause,choice,doc,view,isActive,isOnscreen=()=>true}){
  let saved={};
  try {const value=JSON.parse(view.localStorage?.getItem(PREF)||"{}");if(value&&typeof value==="object")saved=value;}catch{}
  const motion=view.matchMedia?.("(prefers-reduced-motion: reduce)");
  const connection=view.navigator?.connection;
  let paused=Boolean(motion?.matches||connection?.saveData||saved.paused===true);
  let displayed=0,requested=0,front=0,timer=null,generation=0,loading=false;
  let pending=paused&&validIndex(saved.index)&&saved.index!==0?saved.index:null;
  const active=()=>!doc.hidden&&isActive();
  function persist(){try{view.localStorage?.setItem(PREF,JSON.stringify({paused,index:displayed}));}catch{}}
  function stop(){if(timer!==null){view.clearTimeout(timer);timer=null;}}
  function schedule(){stop();if(active()&&isOnscreen()&&!paused&&!loading)timer=view.setTimeout(()=>show(requested+1),WALLPAPER_ROTATION_MS);}
  function status(){
    counter.textContent="Image "+(displayed+1)+" / "+WALLPAPERS.length;
    choice.value=String(displayed);
    pause.textContent=paused?"Reprendre":"Pause";
    pause.setAttribute("aria-pressed",String(paused));
    pause.setAttribute("aria-label",paused?"Reprendre le défilement automatique":"Mettre en pause le défilement automatique");
  }
  function show(index,remember=false){
    if(!active()||(!remember&&!isOnscreen()))return;
    stop();requested=(index%WALLPAPERS.length+WALLPAPERS.length)%WALLPAPERS.length;
    const ticket=++generation,target=requested,candidate=new view.Image();
    pending=remember?target:null;
    loading=true;
    candidate.onload=()=>{
      if(ticket!==generation||!active())return;
      loading=false;pending=null;
      if(!remember&&!isOnscreen()){schedule();return;}
      const back=1-front;
      layers[back].src=WALLPAPERS[target];
      layers[back].classList.add("is-current");
      layers[front].classList.remove("is-current");
      front=back;displayed=target;status();
      if(remember)persist();
      schedule();
    };
    candidate.onerror=()=>{
      if(ticket!==generation||!active())return;
      loading=false;pending=null;
      counter.textContent="Image indisponible · fond précédent conservé";
      choice.value=String(displayed);
      if(remember)persist();
      schedule();
    };
    candidate.src=WALLPAPERS[target];
  }
  function sync(){
    if(!active()){stop();++generation;loading=false;return;}
    if(!isOnscreen()){stop();return;}
    if(loading)return;
    if(pending!==null)show(pending,true);else schedule();
  }
  function constrain(){if(motion?.matches||connection?.saveData){paused=true;status();stop();}}
  previous.addEventListener("click",()=>show(requested-1,true));
  next.addEventListener("click",()=>show(requested+1,true));
  pause.addEventListener("click",()=>{paused=!paused;status();persist();schedule();});
  choice.addEventListener("change",()=>{const n=Number(choice.value);if(!validIndex(n))return;paused=true;status();show(n,true);});
  doc.addEventListener("visibilitychange",sync);
  if(motion?.addEventListener)motion.addEventListener("change",constrain);
  else motion?.addListener?.(constrain);
  connection?.addEventListener?.("change",constrain);
  status();return {sync};
}
export function connectHomeCategories(doc){
  doc.querySelectorAll("[data-home-category]").forEach(button=>button.addEventListener("click",()=>{
    const target=Array.from(doc.querySelectorAll("#filters [data-category]")).find(x=>x.dataset.category===button.dataset.homeCategory);
    if(!target)return;
    target.click();
    const catalogue=doc.querySelector("#catalogue-content");
    catalogue?.focus({preventScroll:true});
    catalogue?.scrollIntoView({block:"start",behavior:"auto"});
  }));
}
export function connectCatalogueLayout(doc,view){
  const grid=doc.querySelector("#product-grid"), controls=doc.querySelector("#catalogue-layout");
  if(!grid||!controls)return;
  const buttons=Array.from(controls.querySelectorAll("[data-catalogue-layout]"));
  const key="an-catalogue-layout-v1";
  function select(mode){if(mode!=="grid"&&mode!=="list")return;grid.dataset.layout=mode;
    buttons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.catalogueLayout===mode)));
    try{view.localStorage?.setItem(key,mode);}catch{}
  }
  let initial="grid";try{if(view.localStorage?.getItem(key)==="list")initial="list";}catch{}
  buttons.forEach(button=>button.addEventListener("click",()=>select(button.dataset.catalogueLayout)));
  select(initial);controls.hidden=false;
}
if(typeof document!=="undefined"){
  const root=document.querySelector("#accueil"),controls=document.querySelector("#home-wallpaper-controls"),catalogue=document.querySelector("#view-catalogue"),launcher=document.querySelector("#quick-launcher");
  const layers=root?.querySelectorAll(".home-wallpaper-image");
  if(root&&controls&&catalogue&&layers?.length===2){
    // Geometry is checked synchronously; IntersectionObserver delivery can lag a user click after scrolling.
    const isOnscreen=()=>{const r=root.getBoundingClientRect();return r.bottom>0&&r.top<window.innerHeight&&r.right>0&&r.left<window.innerWidth;};
    const controller=createHomeWallpapers({layers,counter:document.querySelector("#home-wallpaper-count"),previous:document.querySelector("#home-wallpaper-prev"),next:document.querySelector("#home-wallpaper-next"),pause:document.querySelector("#home-wallpaper-pause"),choice:document.querySelector("#home-wallpaper-choice"),doc:document,view:window,isActive:()=>catalogue.classList.contains("active")&&!launcher?.open,isOnscreen});
    const observer=new MutationObserver(()=>controller.sync());
    observer.observe(catalogue,{attributes:true,attributeFilter:["class"]});
    if(launcher)observer.observe(launcher,{attributes:true,attributeFilter:["open"]});
    if(typeof IntersectionObserver==="function"){
      const intersection=new IntersectionObserver(()=>controller.sync());
      intersection.observe(root);
    }else window.addEventListener("scroll",()=>controller.sync(),{passive:true});
    controls.hidden=false;controller.sync();
  }
  connectHomeCategories(document);
  connectCatalogueLayout(document,window);
}
