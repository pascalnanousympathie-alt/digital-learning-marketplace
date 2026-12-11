const root=document.documentElement;
const themeButton=document.querySelector("#theme-toggle");
const menuButton=document.querySelector("#mobile-menu-toggle");
const mainNavigation=document.querySelector("#main-navigation");
const installButton=document.querySelector("#install-app");
const launcherButton=document.querySelector("#launcher-toggle");
const launcherDialog=document.querySelector("#quick-launcher");
const launcherClose=document.querySelector("#launcher-close");
const preferencesDialog=document.querySelector("#preferences-dialog");
const preferencesClose=document.querySelector("#preferences-close");
let deferredInstallPrompt=null;
let launcherReturnFocus=true;

const systemTheme=window.matchMedia?.("(prefers-color-scheme: dark)");
const themeLabels={auto:"Automatique",light:"Clair",dark:"Sombre"};
const nextTheme={auto:"dark",dark:"light",light:"auto"};

function readTheme(){
  try {
    const saved=localStorage.getItem("an-theme");
    return Object.hasOwn(themeLabels,saved)?saved:"auto";
  } catch { return "auto"; }
}
function applyTheme(theme,persist=true){
  const selected=Object.hasOwn(themeLabels,theme)?theme:"auto";
  const dark=selected==="dark"||(selected==="auto"&&Boolean(systemTheme?.matches));
  root.dataset.themeMode=selected;
  root.dataset.theme=dark?"dark":"light";
  themeButton?.setAttribute("aria-pressed",selected==="auto"?"mixed":String(dark));
  themeButton?.setAttribute("aria-label","Thème : "+themeLabels[selected]+". Passer au thème "+themeLabels[nextTheme[selected]].toLowerCase()+".");
  themeButton?.setAttribute("title","Thème "+themeLabels[selected]);
  if(themeButton) themeButton.innerHTML='<span aria-hidden="true">'+(selected==="auto"?"◐":dark?"☾":"☀")+'</span><span class="theme-current">'+(selected==="auto"?"Auto":themeLabels[selected])+'</span>';
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",dark?"#101014":"#fafafa");
  document.querySelectorAll?.("[data-theme-choice]").forEach(button=>{
    button.setAttribute("aria-pressed",String(button.dataset.themeChoice===selected));
  });
  if(persist){
    try { localStorage.setItem("an-theme",selected); } catch { /* Only the visual preference is persisted. */ }
  }
}
function followSystemTheme(){
  if(root.dataset.themeMode==="auto") applyTheme("auto",false);
}
if(systemTheme?.addEventListener) systemTheme.addEventListener("change",followSystemTheme);
else systemTheme?.addListener?.(followSystemTheme);
function closeNavigation(){
  if(!menuButton||!mainNavigation) return;
  mainNavigation.classList.remove("is-open");
  menuButton.setAttribute("aria-expanded","false");
  menuButton.setAttribute("aria-label","Ouvrir la navigation");
}
applyTheme(readTheme(),false);
themeButton?.addEventListener("click",()=>{
  applyTheme(nextTheme[root.dataset.themeMode]||"auto");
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
  if(event.key==="Escape"&&menuButton?.getAttribute("aria-expanded")==="true") {
    closeNavigation();
    menuButton.focus();
  }
});
window.addEventListener("resize",()=>{
  if(window.innerWidth>980) closeNavigation();
},{passive:true});

function closeLauncher(){
  if(launcherDialog?.open) launcherDialog.close();
}
launcherButton?.addEventListener("click",()=>{
  if(!launcherDialog||launcherDialog.open) return;
  launcherReturnFocus=true;
  closeNavigation();
  launcherDialog.showModal();
  launcherButton.setAttribute("aria-expanded","true");
});
launcherClose?.addEventListener("click",closeLauncher);
launcherDialog?.addEventListener("click",event=>{
  if(event.target.closest("[data-go],[data-open-preferences],[data-profile-open]")) {
    launcherReturnFocus=false;
    closeLauncher();
  } else if(event.target===launcherDialog) closeLauncher();
},true);
launcherDialog?.addEventListener("cancel",event=>{
  event.preventDefault();
  closeLauncher();
});
launcherDialog?.addEventListener("close",()=>{
  launcherButton?.setAttribute("aria-expanded","false");
  if(launcherReturnFocus) launcherButton?.focus();
  launcherReturnFocus=true;
});

document.querySelectorAll?.("[data-open-preferences]").forEach(button=>button.addEventListener("click",()=>{
  if(preferencesDialog&&!preferencesDialog.open) preferencesDialog.showModal();
}));
preferencesClose?.addEventListener("click",()=>preferencesDialog?.close());
preferencesDialog?.addEventListener("click",event=>{
  const choice=event.target.closest("[data-theme-choice]");
  if(choice) applyTheme(choice.dataset.themeChoice);
  else if(event.target===preferencesDialog) preferencesDialog.close();
});
preferencesDialog?.addEventListener("close",()=>launcherButton?.focus());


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
