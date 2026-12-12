import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {WALLPAPERS,WALLPAPER_ROTATION_MS,createLauncherWallpapers} from "../public/assets/launcher-wallpapers.js";
const expectedHashes=["e718d59f514af9758d4b5cb62f2d886f4f74e97e01041ae764c7b6d16493a271","1eb2472d90c4e59c502be966d73d188e2150370f10bb218628abe4cfea9994b6","f812f6cd22fee28dc44d718b07322d8b5478de368986f14ee820dacc63b4f56c","247c04d11f510d0287e4666524fb78917e59c04e64bc21a4deffe76cdeec7481","1c839aaa1614ee731d5ca3b42bc364fe87625dfdd87fd3426af75bb765a5daba","9e09d18ebb4d9f1d57d87c91f28a16d10ae56d337e5103a6c25d97383ff44d71"];
function fixture(reduced=false,saveData=false){
  function element(initial={}){
    const handlers=new Map();
    return {...initial,attrs:{},addEventListener(name,fn){handlers.set(name,fn)},emit(name){handlers.get(name)?.()},setAttribute(name,value){this.attrs[name]=value}};
  }
  const requests=[],timers=new Map();
  let id=0;
  const dialog=element({open:false}),image={hidden:true},counter={},previous=element(),next=element(),pause=element(),doc=element({hidden:false}),motion=element({matches:reduced});
  const view={navigator:{connection:{saveData}},matchMedia:()=>motion,Image:class {constructor(){requests.push(this)}},setTimeout(fn,delay){assert.equal(delay,WALLPAPER_ROTATION_MS);timers.set(++id,fn);return id},clearTimeout(key){timers.delete(key)}};
  const controller=createLauncherWallpapers({dialog,image,counter,previous,next,pause,doc,view});
  return {dialog,image,counter,previous,next,pause,doc,motion,requests,timers,controller,open(){dialog.open=true;controller.sync()},close(){dialog.open=false;dialog.emit("close")},load(){requests.at(-1).onload()},tick(){const [key,fn]=[...timers][0];timers.delete(key);fn()}};
}
test("six unique revised local WebP assets have exact hashes and stay below 600 KB",async()=>{
  assert.equal(WALLPAPERS.length,6);
  assert.equal(new Set(WALLPAPERS).size,6);
  let total=0;
  for(const [i,path] of WALLPAPERS.entries()){
    assert.match(path,/^\/assets\/launcher\/[a-z0-9-]+\.webp$/);
    const b=await readFile(new URL("../public"+path,import.meta.url));
    assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.toString("ascii",8,12),"WEBP");
    assert.equal(createHash("sha256").update(b).digest("hex"),expectedHashes[i]);
    total+=b.length;
  }
  assert.ok(total<600000,"Wallpaper budget "+total);
});
test("loads only when open, auto-advances and wraps in both directions",()=>{
  const f=fixture();f.controller.sync();assert.equal(f.requests.length,0);
  f.open();assert.equal(f.requests[0].src,WALLPAPERS[0]);assert.equal(f.timers.size,0);
  f.load();assert.equal(f.image.src,WALLPAPERS[0]);assert.equal(f.counter.textContent,"Fond 1 / 6");assert.equal(f.timers.size,1);
  f.tick();assert.equal(f.requests.at(-1).src,WALLPAPERS[1]);f.load();
  f.previous.emit("click");f.load();f.previous.emit("click");f.load();
  assert.equal(f.image.src,WALLPAPERS[5]);f.next.emit("click");f.load();assert.equal(f.image.src,WALLPAPERS[0]);
});
test("pause, hidden tab, and close stop rotation; manual navigation remains available",()=>{
  const f=fixture();f.open();f.load();
  f.pause.emit("click");assert.equal(f.pause.attrs["aria-pressed"],"true");assert.equal(f.timers.size,0);
  f.next.emit("click");f.load();assert.equal(f.image.src,WALLPAPERS[1]);assert.equal(f.timers.size,0);
  f.pause.emit("click");assert.equal(f.timers.size,1);
  f.doc.hidden=true;f.doc.emit("visibilitychange");assert.equal(f.timers.size,0);
  f.doc.hidden=false;f.doc.emit("visibilitychange");assert.equal(f.timers.size,1);
  f.close();assert.equal(f.timers.size,0);f.next.emit("click");assert.equal(f.requests.length,2);
});
test("reduced motion and data saver start paused; explicit resume remains available",()=>{
  for(const f of [fixture(true),fixture(false,true)]){
    f.open();f.load();assert.equal(f.timers.size,0);assert.equal(f.pause.textContent,"Reprendre");
    f.pause.emit("click");assert.equal(f.timers.size,1);
    f.motion.matches=true;f.motion.emit("change");assert.equal(f.timers.size,0);
  }
});
test("late and failed loads preserve the last successful scene",()=>{
  const f=fixture();f.open();const stale=f.requests[0];f.next.emit("click");f.load();
  stale.onload();assert.equal(f.image.src,WALLPAPERS[1]);assert.equal(f.timers.size,1);
  f.next.emit("click");f.requests.at(-1).onerror();assert.equal(f.image.src,WALLPAPERS[1]);assert.equal(f.timers.size,1);
  f.next.emit("click");const closing=f.requests.at(-1);f.close();closing.onload();
  assert.equal(f.image.src,WALLPAPERS[1]);assert.equal(f.timers.size,0);
  f.open();assert.equal(f.timers.size,1);
});
