// Same-origin decorative artwork only. No account access or external requests.
export const WALLPAPERS=Object.freeze([
  "/assets/launcher/01-mentorat.webp",
  "/assets/launcher/02-formation.webp",
  "/assets/launcher/03-collaboration.webp",
  "/assets/launcher/04-bibliotheque.webp",
  "/assets/launcher/05-entrepreneuriat.webp",
  "/assets/launcher/06-antananarivo.webp"
]);
export const WALLPAPER_ROTATION_MS=8000;

export function createLauncherWallpapers({dialog,image,counter,previous,next,pause,doc,view}){
  const motion=view.matchMedia?.("(prefers-reduced-motion: reduce)");
  let paused=Boolean(motion?.matches||view.navigator?.connection?.saveData);
  let timer=null, generation=0, displayed=-1, requested=0, loading=false;
  const active=()=>dialog.open&&!doc.hidden;
  function stopTimer(){if(timer!==null){view.clearTimeout(timer);timer=null;}}
  function schedule(){
    stopTimer();
    if(active()&&!paused&&!loading)timer=view.setTimeout(()=>show(requested+1),WALLPAPER_ROTATION_MS);
  }
  function show(index){
    if(!active())return;
    stopTimer();
    requested=(index%WALLPAPERS.length+WALLPAPERS.length)%WALLPAPERS.length;
    const ticket=++generation, target=requested, source=WALLPAPERS[target];
    const candidate=new view.Image();
    loading=true;
    candidate.onload=()=>{
      if(ticket!==generation||!active())return;
      loading=false;displayed=target;
      image.src=source;image.hidden=false;
      counter.textContent="Fond "+(displayed+1)+" / "+WALLPAPERS.length;
      schedule();
    };
    candidate.onerror=()=>{
      if(ticket!==generation||!active())return;
      loading=false;
      if(displayed<0){image.hidden=true;counter.textContent="Image indisponible";}
      schedule();
    };
    candidate.src=source;
  }
  function updatePause(){
    pause.textContent=paused?"Reprendre":"Pause";
    pause.setAttribute("aria-pressed",String(paused));
    pause.setAttribute("aria-label",paused?"Reprendre le défilement automatique":"Mettre en pause le défilement automatique");
  }
  function sync(){
    if(!active()){stopTimer();++generation;loading=false;return;}
    if(loading)return;
    if(displayed<0)show(requested);else schedule();
  }
  function onMotionChange(){if(motion?.matches){paused=true;updatePause();stopTimer();}}
  previous.addEventListener("click",()=>show(requested-1));
  next.addEventListener("click",()=>show(requested+1));
  pause.addEventListener("click",()=>{paused=!paused;updatePause();schedule();});
  doc.addEventListener("visibilitychange",sync);
  if(motion?.addEventListener)motion.addEventListener("change",onMotionChange);
  else motion?.addListener?.(onMotionChange);
  dialog.addEventListener("close",sync);
  updatePause();
  return {sync};
}
if(typeof document!=="undefined"){
  const dialog=document.querySelector("#quick-launcher");
  const image=document.querySelector("#launcher-wallpaper-image");
  const counter=document.querySelector("#launcher-wallpaper-count");
  const previous=document.querySelector("#launcher-wallpaper-prev");
  const next=document.querySelector("#launcher-wallpaper-next");
  const pause=document.querySelector("#launcher-wallpaper-pause");
  const controls=document.querySelector("#launcher-wallpaper-controls");
  if(dialog&&image&&counter&&previous&&next&&pause&&controls){
    const controller=createLauncherWallpapers({dialog,image,counter,previous,next,pause,doc:document,view:window});
    const observer=new MutationObserver(()=>controller.sync());
    observer.observe(dialog,{attributes:true,attributeFilter:["open"]});
    controls.hidden=false;
    controller.sync();
  }
}
