import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const [html,css,js]=await Promise.all([
  readFile(new URL("../public/index.html",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/premium-theme.css",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/ui-enhancements.js",import.meta.url),"utf8")
]);

test("premium visual layer is loaded after the existing stylesheet",()=>{
  assert.match(html,/assets\/styles\.css/);
  assert.match(html,/assets\/premium-theme\.css/);
  assert.ok(html.indexOf("assets/premium-theme.css")>html.indexOf("assets/styles.css"));
});
test("responsive navigation exposes an accessible mobile menu",()=>{
  assert.match(html,/id="mobile-menu-toggle"/);
  assert.match(html,/aria-controls="main-navigation"/);
  assert.match(html,/id="main-navigation"/);
  assert.match(js,/aria-expanded/);
  assert.match(js,/if\(window\.innerWidth>980\)/);
  assert.match(css,/@media \(max-width:980px\)/);
  assert.doesNotMatch(css,/\.top-actions #turnstile-login \{display:none\}/);
  assert.doesNotMatch(css,/#google-signin \{max-width:(?:92|112)px;overflow:hidden\}/);
  assert.match(css,/\.top-actions #turnstile-login \{display:block/);
});
test("theme switcher persists only a light, dark or automatic UI preference",()=>{
  assert.match(html,/id="theme-toggle"[^>]*role="switch"[^>]*aria-checked="false"/);
  assert.match(html,/class="theme-switch-sun"/);
  assert.match(html,/class="theme-switch-moon"/);
  assert.match(css,/--an-gold-gloss:linear-gradient/);
  assert.match(css,/--an-page:#000000/);
  assert.match(js,/localStorage\.getItem\("an-theme"\)/);
  assert.match(js,/localStorage\.setItem\("an-theme",selected\)/);
  assert.match(css,/html\[data-theme="dark"\]/);
});
test("existing marketplace view and interaction hooks remain present",()=>{
  for(const id of ["view-catalogue","view-espace","view-vendeur","view-moderation","google-signin","turnstile-login","profile-button","product-grid","search-input"])
    assert.ok(html.includes('id="'+id+'"'),"missing existing hook: "+id);
});
test("new UI module parses as valid JavaScript without executing browser actions",()=>{
  assert.doesNotThrow(()=>new Script(js,{filename:"public/assets/ui-enhancements.js"}));
});
test("motion respects reduced-motion preferences and interactive controls retain focus visibility",()=>{
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
  assert.match(css,/:focus-visible/);
});

test("theme and mobile navigation controls behave correctly when executed",()=>{
  const makeElement=(initial={})=>{
    const attributes={...initial};
    const listeners={};
    const classes=new Set();
    return {
      attributes,listeners,innerHTML:"",focusCount:0,
      classList:{
        add:name=>classes.add(name),
        remove:name=>classes.delete(name),
        contains:name=>classes.has(name),
        toggle(name,force){
          const next=force===undefined?!classes.has(name):Boolean(force);
          if(next) classes.add(name); else classes.delete(name);
          return next;
        }
      },
      setAttribute(name,value){attributes[name]=String(value)},
      getAttribute(name){return attributes[name]??null},
      focus(){this.focusCount+=1},
      addEventListener(name,callback){listeners[name]=callback},
      dispatch(name,event={}){listeners[name]?.(event)}
    };
  };
  const root={dataset:{}};
  const themeButton=makeElement({"aria-checked":"false"});
  const preferences=makeElement();
  const choices=["auto","light","dark"].map(mode=>Object.assign(makeElement(),{dataset:{themeChoice:mode}}));
  const menuButton=makeElement({"aria-expanded":"false"});
  const navigation=makeElement();
  const meta=makeElement();
  const documentListeners={};
  const windowListeners={};
  const systemTheme={matches:false,addEventListener(name,fn){this[name]=fn;}};
  const store=new Map([["an-theme","dark"]]);
  const sandbox={
    document:{
      documentElement:root,
      querySelector(selector){
        if(selector==="#theme-toggle") return themeButton;
        if(selector==="#preferences-dialog") return preferences;
        if(selector==="#mobile-menu-toggle") return menuButton;
        if(selector==="#main-navigation") return navigation;
        if(selector==='meta[name="theme-color"]') return meta;
        return null;
      },
      querySelectorAll(selector){return selector==="[data-theme-choice]"?choices:[]},
      addEventListener(name,callback){documentListeners[name]=callback}
    },
    window:{
      innerWidth:390,
      matchMedia:()=>systemTheme,
      addEventListener(name,callback){windowListeners[name]=callback}
    },
    localStorage:{
      getItem:key=>store.get(key)??null,
      setItem:(key,value)=>store.set(key,value)
    }
  };
  new Script(js,{filename:"ui-enhancements.js"}).runInNewContext(sandbox);

  assert.equal(root.dataset.theme,"dark");
  assert.equal(themeButton.getAttribute("aria-checked"),"true");
  assert.equal(meta.getAttribute("content"),"#000000");
  themeButton.dispatch("click");
  assert.equal(root.dataset.theme,"light");
  assert.equal(themeButton.getAttribute("aria-checked"),"false");
  assert.equal(store.get("an-theme"),"light");
  assert.equal(meta.getAttribute("content"),"#fafafa");
  themeButton.dispatch("click");
  assert.equal(root.dataset.themeMode,"dark");
  assert.equal(store.get("an-theme"),"dark");
  assert.equal(themeButton.getAttribute("aria-checked"),"true");
  preferences.dispatch("click",{target:{closest:selector=>selector==="[data-theme-choice]"?choices[0]:null}});
  assert.equal(root.dataset.themeMode,"auto");
  assert.equal(store.get("an-theme"),"auto");
  assert.equal(choices[0].getAttribute("aria-pressed"),"true");
  assert.equal(root.dataset.theme,"light");
  systemTheme.matches=true;
  systemTheme.change();
  assert.equal(root.dataset.theme,"dark");
  assert.equal(themeButton.getAttribute("aria-checked"),"true");
  assert.equal(store.get("an-theme"),"auto");
  themeButton.dispatch("click");
  assert.equal(root.dataset.themeMode,"light");
  assert.equal(themeButton.getAttribute("aria-checked"),"false");
  systemTheme.matches=false;
  systemTheme.change();
  systemTheme.matches=true;
  systemTheme.change();
  assert.equal(root.dataset.theme,"light");

  menuButton.dispatch("click");
  assert.equal(menuButton.getAttribute("aria-expanded"),"true");
  assert.equal(navigation.classList.contains("is-open"),true);
  documentListeners.keydown({key:"Escape"});
  assert.equal(menuButton.getAttribute("aria-expanded"),"false");
  assert.equal(navigation.classList.contains("is-open"),false);
  assert.equal(menuButton.focusCount,1,"Escape restores focus to the menu trigger");

  menuButton.dispatch("click");
  documentListeners.click({target:{closest:()=>false}});
  assert.equal(menuButton.getAttribute("aria-expanded"),"false");
  assert.equal(navigation.classList.contains("is-open"),false);
  assert.equal(menuButton.focusCount,1,"outside clicks must keep their own focus target");

  menuButton.dispatch("click");
  sandbox.window.innerWidth=950;
  windowListeners.resize();
  assert.equal(menuButton.getAttribute("aria-expanded"),"true");
  assert.equal(navigation.classList.contains("is-open"),true);

  sandbox.window.innerWidth=1024;
  windowListeners.resize();
  assert.equal(menuButton.getAttribute("aria-expanded"),"false");
});
