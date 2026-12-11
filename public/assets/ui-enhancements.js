const root=document.documentElement;
const themeButton=document.querySelector("#theme-toggle");
const menuButton=document.querySelector("#mobile-menu-toggle");
const mainNavigation=document.querySelector("#main-navigation");
const installButton=document.querySelector("#install-app");
const launcherButton=document.querySelector("#launcher-toggle");
const launcherDialog=document.querySelector("#quick-launcher");
const launcherClose=document.querySelector("#launcher-close");
let deferredInstallPrompt=null;

function readTheme(){
  try {
    const saved=localStorage.getItem("an-theme");
    return saved==="dark"||saved==="light"?saved:"light";
  } catch {
    return "light";
  }
}
function applyTheme(theme,persist=true){
  const selected=theme==="dark"?"dark":"light";
  root.dataset.theme=selected;
  const dark=selected==="dark";
  themeButton?.setAttribute("aria-pressed",String(dark));
  themeButton?.setAttribute("aria-label",dark?"Activer le thème clair":"Activer le thème sombre");
  if(themeButton) themeButton.innerHTML=dark?'<span aria-hidden="true">☀</span>':'<span aria-hidden="true">◐</span>';
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",dark?"#111f2a":"#f7f5ef");
  if(persist){
    try { localStorage.setItem("an-theme",selected); } catch { /* Theme remains available for this page view. */ }
  }
}
function closeNavigation(){
  if(!menuButton||!mainNavigation) return;
  mainNavigation.classList.remove("is-open");
  menuButton.setAttribute("aria-expanded","false");
  menuButton.setAttribute("aria-label","Ouvrir la navigation");
}
applyTheme(readTheme(),false);
themeButton?.addEventListener("click",()=>{
  applyTheme(root.dataset.theme==="dark"?"light":"dark");
});
menuButton?.addEventListener("click",()=>{
  const willOpen=menuButton.getAttribute("aria-expanded")!=="true";
  mainNavigation?.classList.toggle("is-open",willOpen);
  menuButton.setAttribute("aria-expanded",String(willOpen));
  menuButton.setAttribute("aria-label",willOpen?"Fermer la navigation":"Ouvrir la navigation");
});
mainNavigation?.addEventListener("click",event=>{
  if(event.target.closest("[data-view],[data-go]")) closeNavigation();
});
document.addEventListener("click",event=>{
  if(!event.target.closest("#main-navigation,#mobile-menu-toggle")) closeNavigation();
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape") closeNavigation();
});
window.addEventListener("resize",()=>{
  if(window.innerWidth>980) closeNavigation();
},{passive:true});

function closeLauncher(){
  if(launcherDialog?.open) launcherDialog.close();
}
launcherButton?.addEventListener("click",()=>{
  if(!launcherDialog||launcherDialog.open) return;
  closeNavigation();
  launcherDialog.showModal();
  launcherButton.setAttribute("aria-expanded","true");
});
launcherClose?.addEventListener("click",closeLauncher);
launcherDialog?.addEventListener("click",event=>{
  if(event.target===launcherDialog||event.target.closest("[data-go]")) closeLauncher();
},true);
launcherDialog?.addEventListener("cancel",event=>{
  event.preventDefault();
  closeLauncher();
});
launcherDialog?.addEventListener("close",()=>{
  launcherButton?.setAttribute("aria-expanded","false");
  launcherButton?.focus();
});


window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  deferredInstallPrompt=event;
  if(installButton) installButton.hidden=false;
});
installButton?.addEventListener("click",async()=>{
  if(!deferredInstallPrompt||!installButton) return;
  const promptEvent=deferredInstallPrompt;
  deferredInstallPrompt=null;
  installButton.disabled=true;
  try {
    await promptEvent.prompt();
    await promptEvent.userChoice;
  } catch {
    // Installation is optional; keep the marketplace usable when the browser declines the prompt.
  } finally {
    installButton.hidden=true;
    installButton.disabled=false;
  }
});
window.addEventListener("appinstalled",()=>{
  deferredInstallPrompt=null;
  if(installButton){
    installButton.hidden=true;
    installButton.disabled=false;
  }
});
