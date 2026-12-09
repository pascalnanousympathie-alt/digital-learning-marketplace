import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const [html,manifestText,svg,icon192,icon512,js]=await Promise.all([
  readFile(new URL("../public/index.html",import.meta.url),"utf8"),
  readFile(new URL("../public/site.webmanifest",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/brand-mark.svg",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/brand-mark-192.png",import.meta.url)),
  readFile(new URL("../public/assets/brand-mark-512.png",import.meta.url)),
  readFile(new URL("../public/assets/ui-enhancements.js",import.meta.url),"utf8")
]);

test("PWA manifest includes Chromium installation sizes and linked academy branding",()=>{
  const manifest=JSON.parse(manifestText);
  assert.equal(manifest.name,"Académie Numérique");
  assert.equal(manifest.short_name,"Académie");
  assert.equal(manifest.display,"standalone");
  assert.equal(manifest.start_url,"/");
  assert.equal(manifest.prefer_related_applications,false);
  assert.ok(manifest.icons.some(icon=>icon.src==="/assets/brand-mark-192.png"&&icon.sizes==="192x192"&&icon.type==="image/png"));
  assert.ok(manifest.icons.some(icon=>icon.src==="/assets/brand-mark-512.png"&&icon.sizes==="512x512"&&icon.type==="image/png"&&icon.purpose.includes("maskable")));
  assert.match(html,/<link rel="manifest" href="\/site\.webmanifest">/);
  assert.match(html,/<link rel="icon" type="image\/svg\+xml" href="\/assets\/brand-mark\.svg">/);
  assert.match(html,/<img class="brand-mark" src="\/assets\/brand-mark\.svg"/);
  assert.match(html,/id="install-app"[^>]*hidden/);
  assert.match(svg,/<svg[^>]+viewBox="0 0 512 512"/);
  assert.match(svg,/<title id="title">Académie Numérique<\/title>/);
  const signature=Buffer.from([137,80,78,71,13,10,26,10]);
  for(const [image,expected] of [[icon192,192],[icon512,512]]){
    assert.deepEqual(image.subarray(0,8),signature);
    assert.equal(image.readUInt32BE(16),expected);
    assert.equal(image.readUInt32BE(20),expected);
  }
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
