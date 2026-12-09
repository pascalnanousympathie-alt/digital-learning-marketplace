import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const [html,manifestText,icon,js]=await Promise.all([
  readFile(new URL("../public/index.html",import.meta.url),"utf8"),
  readFile(new URL("../public/site.webmanifest",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/brand-mark.svg",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/ui-enhancements.js",import.meta.url),"utf8")
]);

test("PWA manifest and launcher icon are linked from the French marketplace shell",()=>{
  const manifest=JSON.parse(manifestText);
  assert.equal(manifest.name,"Académie Numérique");
  assert.equal(manifest.short_name,"Académie");
  assert.equal(manifest.display,"standalone");
  assert.equal(manifest.start_url,"/");
  assert.ok(manifest.icons.some(icon=>icon.src==="/assets/brand-mark.svg"&&icon.sizes==="any"&&icon.purpose.includes("maskable")));
  assert.match(html,/<link rel="manifest" href="\/site\.webmanifest">/);
  assert.match(html,/<link rel="icon" type="image\/svg\+xml" href="\/assets\/brand-mark\.svg">/);
  assert.match(html,/<img class="brand-mark" src="\/assets\/brand-mark\.svg"/);
  assert.match(html,/id="install-app"[^>]*hidden/);
  assert.match(icon,/<svg[^>]+viewBox="0 0 512 512"/);
  assert.match(icon,/<title id="title">Académie Numérique<\/title>/);
});

test("install button is revealed only after a supported browser install prompt",async()=>{
  const listeners={};
  const windowListeners={};
  const button={
    hidden:true,disabled:false,
    addEventListener(name,callback){listeners[name]=callback}
  };
  const sandbox={
    document:{
      documentElement:{dataset:{}},
      querySelector(selector){return selector==="#install-app"?button:null},
      addEventListener(){}
    },
    window:{
      innerWidth:1024,
      addEventListener(name,callback){windowListeners[name]=callback}
    },
    localStorage:{getItem(){return null},setItem(){}}
  };
  new Script(js,{filename:"ui-enhancements.js"}).runInNewContext(sandbox);

  let prevented=false;
  let promptCount=0;
  windowListeners.beforeinstallprompt({
    preventDefault(){prevented=true},
    async prompt(){promptCount++},
    userChoice:Promise.resolve({outcome:"accepted"})
  });
  assert.equal(prevented,true);
  assert.equal(button.hidden,false);
  await listeners.click();
  assert.equal(promptCount,1);
  assert.equal(button.hidden,true);
  assert.equal(button.disabled,false);

  windowListeners.appinstalled();
  assert.equal(button.hidden,true);
});
