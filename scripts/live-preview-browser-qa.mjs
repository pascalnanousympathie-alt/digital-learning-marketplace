// Public stable Preview smoke. Never authenticates, submits forms or permits third-party network.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const origin="https://scan-mainline-preview.academie-numerique-preview.pages.dev";
const scenes=["01-mentorat","02-formation","03-collaboration","04-bibliotheque","05-entrepreneuriat","06-antananarivo"].map(n=>"/assets/launcher/"+n+".webp");
const out="ui-qa-artifacts/stable-preview";
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  for(const width of [390,1366]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:900},deviceScaleFactor:1,colorScheme:"dark",reducedMotion:"reduce",serviceWorkers:"block"});
    try{
      let blocked=0;
      await context.route("**/*",async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.origin!==origin||!["GET","HEAD"].includes(req.method())){blocked++;await route.abort();return}
        await route.continue();
      });
      const page=await context.newPage();page.setDefaultTimeout(15000);
      const response=await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
      assert.equal(response.status(),200);assert.equal(new URL(page.url()).origin,origin);
      await page.locator("#launcher-toggle").click();
      const launcher=page.locator("#quick-launcher[open]");
      await launcher.waitFor({state:"visible"});
      const wallpaper=page.locator("#launcher-wallpaper-image"),pause=page.locator("#launcher-wallpaper-pause");
      const check=async index=>{
        await page.waitForFunction(src=>{const i=document.querySelector("#launcher-wallpaper-image");return i&&!i.hidden&&i.getAttribute("src")===src&&i.complete&&i.naturalWidth===1439&&i.naturalHeight===810;},scenes[index]);
        assert.equal(await wallpaper.isVisible(),true);
        assert.equal(await page.locator("#launcher-wallpaper-count").innerText(),"Fond "+(index+1)+" / 6");
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
      };
      await check(0);
      assert.equal(await pause.getAttribute("aria-pressed"),"true");
      for(let i=1;i<6;i++){await page.locator("#launcher-wallpaper-next").click();await check(i)}
      await launcher.screenshot({path:out+"/scene-06-"+width+".png",animations:"disabled"});
      await page.locator("#launcher-wallpaper-next").click();await check(0);
      await page.locator("#launcher-wallpaper-prev").click();await check(5);
      await page.locator("#launcher-wallpaper-next").click();await check(0);
      if(width===1366){
        await pause.click();assert.equal(await pause.getAttribute("aria-pressed"),"false");
        await check(1);await pause.click();assert.equal(await pause.getAttribute("aria-pressed"),"true");
        console.log("PASS live stable real automatic rotation at 1366");
      }
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("#quick-launcher").evaluate(el=>el.open),false);
      console.log("PASS live stable 6/6 decoded scenes, wrap, close at "+width+"; blocked unrelated requests: "+blocked);
    }finally{await context.close()}
  }
}finally{await browser.close()}
console.log("Stable public browser QA complete: 2 viewports, six images each, real timer, no login or writes.");
