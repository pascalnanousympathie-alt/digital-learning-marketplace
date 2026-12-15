import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHomeWallpapers,connectHomeCategories,connectCatalogueLayout} from "../public/assets/home-wallpapers.js";
import {WALLPAPERS} from "../public/assets/launcher-wallpapers.js";
function el(initial={}){
 const listeners=new Map(),classes=new Set();
 return {...initial,attrs:{},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){listeners.set(k,fn)},emit(k){listeners.get(k)?.()}};
}
function fixture({reduced=false,saveData=false,saved=null}={}){
 let visible=true,onscreen=true,id=0;
 const layers=[el({src:WALLPAPERS[0]}),el()];layers[0].classList.add("is-current");
 const counter=el(),previous=el(),next=el(),pause=el(),choice=el(),doc=el({hidden:false}),motion=el({matches:reduced}),connection=el({saveData}),requests=[],timers=new Map(),storage=new Map(saved?[["an-home-wallpaper-v1",JSON.stringify(saved)]]:[]);
 const view={navigator:{connection},matchMedia:()=>motion,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},Image:class{constructor(){requests.push(this)}},setTimeout(fn,delay){assert.equal(delay,8000);timers.set(++id,fn);return id;},clearTimeout:key=>timers.delete(key)};
 const controller=createHomeWallpapers({layers,counter,previous,next,pause,choice,doc,view,isActive:()=>visible,isOnscreen:()=>onscreen});
 return {controller,layers,counter,previous,next,pause,choice,doc,motion,connection,requests,timers,storage,current:()=>layers.find(x=>x.classList.contains("is-current")).src,setVisible(v){visible=v;controller.sync()},setOnscreen(v){onscreen=v;controller.sync()},tick(){const [k,fn]=[...timers][0];timers.delete(k);fn()},load(){requests.at(-1).onload()}};
}
test("home has a same-origin first image in HTML without JavaScript and preserves auth hooks",async()=>{
 const html=await readFile(new URL("../public/index.html",import.meta.url),"utf8");
 assert.match(html,/id="accueil"/);
 assert.ok(html.includes('<img class="home-wallpaper-image is-current" src="/assets/launcher/01-mentorat.webp"'));
 assert.match(html,/id="home-wallpaper-controls"[^>]*hidden/);
 assert.equal((html.match(/id="turnstile-login"/g)||[]).length,1);
 assert.equal((html.match(/id="google-signin"/g)||[]).length,1);
 assert.ok(html.indexOf('id="accueil"')<html.indexOf('id="catalogue-content"'));
});
test("home rotates every eight seconds, wraps and never preloads the entire gallery",()=>{
 const f=fixture();f.controller.sync();assert.equal(f.current(),WALLPAPERS[0]);assert.equal(f.requests.length,0);
 f.tick();assert.equal(f.requests.length,1);assert.equal(f.requests[0].src,WALLPAPERS[1]);f.load();
 assert.equal(f.current(),WALLPAPERS[1]);assert.equal(f.counter.textContent,"Image 2 / 6");
 f.previous.emit("click");f.load();f.previous.emit("click");f.load();assert.equal(f.current(),WALLPAPERS[5]);
 f.next.emit("click");f.load();assert.equal(f.current(),WALLPAPERS[0]);
});
test("fixed image and pause persist only visual preferences",()=>{
 const f=fixture();f.controller.sync();f.choice.value="3";f.choice.emit("change");f.load();
 assert.equal(f.current(),WALLPAPERS[3]);assert.equal(f.pause.attrs["aria-pressed"],"true");assert.equal(f.timers.size,0);
 assert.deepEqual(JSON.parse(f.storage.get("an-home-wallpaper-v1")),{paused:true,index:3});
 const g=fixture({saved:{paused:true,index:3}});g.controller.sync();g.load();assert.equal(g.current(),WALLPAPERS[3]);assert.equal(g.timers.size,0);
 g.pause.emit("click");assert.equal(g.timers.size,1);
});
test("reduced motion, Save-Data and hidden page stop rotation",()=>{
 for(const f of [fixture({reduced:true}),fixture({saveData:true})]){f.controller.sync();assert.equal(f.timers.size,0);assert.equal(f.pause.textContent,"Reprendre");}
 const f=fixture();f.controller.sync();f.setVisible(false);assert.equal(f.timers.size,0);f.next.emit("click");assert.equal(f.requests.length,0);
 f.setVisible(true);assert.equal(f.timers.size,1);f.doc.hidden=true;f.doc.emit("visibilitychange");assert.equal(f.timers.size,0);
 f.doc.hidden=false;f.doc.emit("visibilitychange");assert.equal(f.timers.size,1);
 f.connection.saveData=true;f.connection.emit("change");assert.equal(f.timers.size,0);
});
test("stale and failed loads never replace last good image",()=>{
 const f=fixture();f.controller.sync();f.next.emit("click");const stale=f.requests[0];f.next.emit("click");f.load();stale.onload();assert.equal(f.current(),WALLPAPERS[2]);
 f.next.emit("click");f.requests.at(-1).onerror();assert.equal(f.current(),WALLPAPERS[2]);assert.equal(f.timers.size,1);
 f.next.emit("click");const late=f.requests.at(-1);f.setVisible(false);late.onload();assert.equal(f.current(),WALLPAPERS[2]);assert.equal(f.timers.size,0);
});
test("category tiles use existing filters and focus the actual catalogue",()=>{
 let clicks=0,focused=0,scrolled=0;
 const button=el({dataset:{homeCategory:"Business"}});
 const doc={querySelectorAll(s){return s==="[data-home-category]"?[button]:[{dataset:{category:"Business"},click(){clicks++}}]},querySelector(){return {focus(){focused++},scrollIntoView(){scrolled++}}}};
 connectHomeCategories(doc);button.emit("click");assert.deepEqual([clicks,focused,scrolled],[1,1,1]);
});
test("grid/list preferences do not alter catalogue data",()=>{
 const grid={dataset:{}},storage=new Map();
 const buttons=["grid","list"].map(catalogueLayout=>el({dataset:{catalogueLayout}}));
 const controls={hidden:true,querySelectorAll:()=>buttons};
 const doc={querySelector:s=>s==="#product-grid"?grid:controls};
 const view={localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 connectCatalogueLayout(doc,view);assert.equal(grid.dataset.layout,"grid");assert.equal(controls.hidden,false);
 buttons[1].emit("click");assert.equal(grid.dataset.layout,"list");assert.equal(buttons[1].attrs["aria-pressed"],"true");
 connectCatalogueLayout(doc,view);assert.equal(grid.dataset.layout,"list");
});

test("manual controls remain usable before viewport observer catches up, while autoplay stops offscreen",()=>{
 const f=fixture();f.controller.sync();f.setOnscreen(false);assert.equal(f.timers.size,0);
 f.next.emit("click");assert.equal(f.requests.length,1);
 f.load();assert.equal(f.current(),WALLPAPERS[1]);assert.equal(f.timers.size,0);
 f.setOnscreen(true);assert.equal(f.timers.size,1);
 f.tick();const automatic=f.requests.at(-1);f.setOnscreen(false);automatic.onload();
 assert.equal(f.current(),WALLPAPERS[1]);assert.equal(f.timers.size,0);
});
