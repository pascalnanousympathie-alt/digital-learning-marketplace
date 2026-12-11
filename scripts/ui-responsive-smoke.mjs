// Browser QA with synthetic, loopback-only data. Never targets a real Preview or account.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { chromium } from "playwright";

const root=resolve("public");
const screenshotDir=resolve("ui-qa-artifacts");
const widths=[320,360,390,430,768,1024,1366,1920,2560];
const catalogue=[
  {id:"fixture-video",title:"Formation vidéo de démonstration",seller:"Créateur de test",category:"Business",description:"Fixture synthétique destinée exclusivement au contrôle visuel.",price_mga:15000,video_count:3,document_count:0,duration_seconds:3600,byte_size:50000000},
  {id:"fixture-doc",title:"Guide PDF et ressources de démonstration",seller:"Créateur de test",category:"Design",description:"Fixture sans document réel, pour tester les cartes et les filtres.",price_mga:8000,video_count:0,document_count:2,duration_seconds:0,byte_size:4000000},
  {id:"fixture-mixed",title:"Formation et documents — titre long pour vérifier les retours à la ligne sur tous les écrans",seller:"Créateur de test",category:"Numérique",description:"Données synthétiques uniquement.",price_mga:25000,video_count:4,document_count:3,duration_seconds:5400,byte_size:80000000}
];
let unavailable=false;
const json=(res,body,status=200)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(body));};
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1");
  if(req.method!=="GET"&&req.method!=="HEAD"){json(res,{error:"Mutations interdites en QA."},405);return;}
  if(url.pathname.startsWith("/api/")){
    const path=url.pathname;
    if(path==="/api/config")return json(res,{googleClientId:"fixture.apps.googleusercontent.com",turnstileSiteKey:"fixture-site-key",papiSandboxPaymentsEnabled:false,bscCheckoutEnabled:false});
    if(path==="/api/health")return json(res,{ok:true,mediaScanDispatch:"github-actions-queue"});
    if(path==="/api/products"){
      if(unavailable)return json(res,{error:"Fixture indisponible"},503);
      const q=(url.searchParams.get("q")||"").toLowerCase();
      const category=url.searchParams.get("category");
      const offset=Number(url.searchParams.get("offset")||0);
      const items=catalogue.filter(p=>(!category||p.category===category)&&(!q||[p.title,p.seller,p.description].join(" ").toLowerCase().includes(q))).slice(offset,offset+50);
      return json(res,{items});
    }
    if(path.startsWith("/api/products/")){
      const product=catalogue.find(p=>p.id===path.split("/").at(-1));
      if(!product)return json(res,{error:"Fixture introuvable"},404);
      return json(res,{product:{...product,priceMga:product.price_mga,stats:{videos:product.video_count,documents:product.document_count,durationSeconds:product.duration_seconds,bytes:product.byte_size},media:[{type:"pdf",filename:"document-synthetique-sans-fichier-reel.pdf",byteSize:4000000}]}});
    }
    if(req.headers.authorization!=="Bearer fixture-identity")return json(res,{error:"Authentification de test requise"},401);
    if(path==="/api/me"){
      if(req.headers["x-turnstile-token"]!=="fixture-challenge")return json(res,{error:"Challenge de test requis"},403);
      return json(res,{user:{id:"fixture-admin",displayName:"Administrateur de test",role:"admin",referralCode:"FIXTURE",canSubmitFormation:true,paidCourseCount:0}});
    }
    if(path==="/api/me/wallet")return json(res,{availableMGA:0,pendingCommissionsMGA:0,reservedMGA:0,accounts:[{currency:"MGA",balanceMinor:0,availableMinor:0,reservedMinor:0}],history:[]});
    if(path==="/api/me/withdrawals")return json(res,{requestEnabled:false,items:[]});
    return json(res,{items:[]});
  }
  const path=resolve(root,"."+decodeURIComponent(url.pathname==="/"?"/index.html":url.pathname));
  if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
  try{const data=await readFile(path);res.writeHead(200,{"Content-Type":types[extname(path)]||"application/octet-stream","Cache-Control":"no-store"});res.end(req.method==="HEAD"?undefined:data);}
  catch{res.writeHead(404).end();}
});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
const base="http://127.0.0.1:"+server.address().port;
await mkdir(screenshotDir,{recursive:true});
let browser;
async function noOverflow(page,label){
  const expected=page.viewportSize().width;
  const dimensions=await page.evaluate(()=>({width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(dimensions.width<=expected+1&&dimensions.client<=expected+1&&dimensions.scroll<=expected+1,label+": horizontal overflow for expected viewport "+expected+" "+JSON.stringify(dimensions));
}
async function visible(page,selector){
  await page.locator(selector).first().waitFor({state:"visible",timeout:10000});
}
async function screenshot(page,name){
  const modalOpen=await page.locator("dialog[open]").count()>0;
  await page.screenshot({path:resolve(screenshotDir,name+".png"),fullPage:!modalOpen,animations:"disabled"});
}
async function singleLineText(page,selector,label){
  const lines=await page.locator(selector).evaluate(el=>{
    const range=document.createRange();range.selectNodeContents(el);
    return range.getClientRects().length;
  });
  assert.equal(lines,1,label+": text must remain on one line");
}
async function contrast(page,selector,label){
  const colors=await page.locator(selector).first().evaluate(el=>{
    const style=getComputedStyle(el);
    return {foreground:style.color,background:style.backgroundColor};
  });
  const luminance=color=>{
    const channels=color.match(/[\d.]+/g).map(Number);
    assert.ok(channels.length===3||(channels.length===4&&channels[3]===1),label+": expected opaque RGB color "+color);
    const linear=channels.slice(0,3).map(channel=>{const value=channel/255;return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;});
    return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
  };
  const foreground=luminance(colors.foreground),background=luminance(colors.background);
  const ratio=(Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05);
  assert.ok(ratio>=4.5,label+": text contrast "+ratio.toFixed(2)+":1 "+JSON.stringify(colors));
}
async function focused(page,id){
  await page.waitForFunction(expected=>document.activeElement?.id===expected,id,{timeout:10000});
}
async function openView(page,name,width){
  await page.locator("#launcher-toggle").click();
  await visible(page,"#quick-launcher[open]");
  const shortcut=page.locator('#quick-launcher [data-go="'+name+'"]').first();
  const section=await shortcut.getAttribute("data-section");
  await shortcut.click();
  await visible(page,"#view-"+name+".active");
  assert.equal(await page.locator("#quick-launcher").evaluate(el=>el.open),false);
  if(section)await focused(page,section);
  if(width<=760)assert.equal(await page.locator('.mobile-dock [data-view="'+name+'"]').getAttribute("aria-current"),"page");
  await noOverflow(page,name+" "+width);
}
try {
  browser=await chromium.launch({headless:true,...(process.env.UI_QA_CHROMIUM_EXECUTABLE?{executablePath:process.env.UI_QA_CHROMIUM_EXECUTABLE}:{})});
  console.log("Browser QA engine: Chromium "+browser.version()+"; loopback-only fixtures");
  for(const width of widths){
    const mobile=width<=430;
    const context=await browser.newContext({viewport:{width,height:mobile?844:1000},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,colorScheme:"light",reducedMotion:"reduce",locale:"fr-FR",serviceWorkers:"block"});
    let page;
    try {
      // No actual Google, Turnstile, wallet, B2, or live endpoints. Mock only the external SDKs in QA.
      await context.route("**/*",route=>{
        const request=route.request(), url=new URL(request.url());
        if(url.origin===base)return route.continue();
        if(request.resourceType()==="script")return route.fulfill({status:200,contentType:"text/javascript",body:"/* External SDK replaced by an isolated test fixture. */"});
        return route.abort();
      });
      await context.addInitScript(()=>{
        let loginCallback;
        window.google={accounts:{id:{
          initialize(options){loginCallback=options.callback;},
          renderButton(target){const button=document.createElement("button");button.type="button";button.textContent="Connexion Google — fixture";button.style.minHeight="44px";button.onclick=()=>loginCallback({credential:"fixture-identity"});target.replaceChildren(button);}
        }}};
        window.turnstile={
          render(selector,options){
            const host=document.querySelector(selector),widget=document.createElement("div");
            widget.textContent="Vérification de test";widget.dataset.fixtureWidget="true";
            Object.assign(widget.style,{width:options.size==="compact"?"150px":"300px",height:options.size==="compact"?"140px":"65px",display:"grid",placeItems:"center",border:"1px solid currentColor",borderRadius:"6px",fontSize:"12px"});
            host.replaceChildren(widget);
            queueMicrotask(()=>options.callback("fixture-challenge"));
            return selector;
          },
          reset(){}
        };
      });
      page=await context.newPage();
      const errors=[],mutationRequests=[];
      page.on("pageerror",error=>errors.push(error.message));
      page.on("request",request=>{if(new URL(request.url()).origin===base&&!["GET","HEAD"].includes(request.method()))mutationRequests.push(request.method()+" "+new URL(request.url()).pathname);});
      await page.goto(base,{waitUntil:"domcontentloaded"});
      await visible(page,".product-card");
      await visible(page,"#google-signin button");
      assert.equal(await page.locator("#auth-entry").isVisible(),true);
      await noOverflow(page,"catalogue "+width);
      assert.equal(await page.locator(".product-card").count(),3);
      assert.equal(await page.locator(".mobile-dock").isVisible(),width<=760);
      assert.equal(await page.locator(".main-nav [data-team-nav]").isVisible(),false);
      assert.equal(await page.locator("html").getAttribute("data-theme-mode"),"auto");
      await page.locator("#theme-toggle").click();
      assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
      await noOverflow(page,"dark catalogue "+width);
      await contrast(page,".filter-chip.active","dark selected category");
      if(width===390||width===1366)await screenshot(page,"catalogue-sombre-"+width);
      await page.locator("#theme-toggle").click();
      assert.equal(await page.locator("html").getAttribute("data-theme"),"light");
      await contrast(page,".filter-chip.active","light selected category");
      await page.locator("#theme-toggle").click();
      await page.emulateMedia({colorScheme:"dark"});
      await page.waitForFunction(()=>document.documentElement.dataset.theme==="dark"&&document.documentElement.dataset.themeMode==="auto");
      await page.emulateMedia({colorScheme:"light"});
      await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");
      if(width===390||width===1366)await screenshot(page,"catalogue-clair-"+width);
      if(width===390||width===1366){
        await page.locator("#launcher-toggle").click();
        await visible(page,"#quick-launcher[open]");
        assert.equal(await page.locator("#quick-launcher .launcher-grid > button:visible").count(),9);
        await noOverflow(page,"expanded launcher "+width);
        await screenshot(page,"launcher-"+width);
        await page.locator("#quick-launcher [data-open-preferences]").click();
        await visible(page,"#preferences-dialog[open]");
        assert.equal(await page.locator("#quick-launcher").evaluate(el=>el.open),false);
        assert.equal(await page.locator("#preferences-dialog").evaluate(el=>el.contains(document.activeElement)),true);
        await singleLineText(page,'[data-theme-choice="auto"] strong',"Automatic theme label "+width);
        for(const mode of ["dark","light","auto"]){
          await page.locator('[data-theme-choice="'+mode+'"]').click();
          assert.equal(await page.locator("html").getAttribute("data-theme-mode"),mode);
          assert.equal(await page.locator('[data-theme-choice="'+mode+'"]').getAttribute("aria-pressed"),"true");
          assert.equal(await page.locator('[data-theme-choice="'+mode+'"]').evaluate(el=>el===document.activeElement),true);
          assert.equal(await page.locator('.theme-options [aria-pressed="true"]').count(),1);
          await noOverflow(page,"preferences "+mode+" "+width);
          if(mode==="dark")await screenshot(page,"preferences-sombre-"+width);
        }
        await page.keyboard.press("Escape");
        await focused(page,"launcher-toggle");
        await page.locator("#launcher-toggle").click();
        await page.locator("#quick-launcher [data-profile-open]").click();
        await visible(page,"#profile-dialog[open]");
        assert.equal(await page.locator("#quick-launcher").evaluate(el=>el.open),false);
        assert.equal(await page.locator("#profile-role").innerText(),"Non connecté");
        assert.equal(await page.locator("#profile-actions").isVisible(),false);
        await noOverflow(page,"guest profile "+width);
        await screenshot(page,"profil-visiteur-"+width);
        await page.keyboard.press("Escape");
        await focused(page,"launcher-toggle");
      }
      await page.locator("#catalogue-refinements summary").click();
      await page.locator("#format-filter").selectOption("documents");
      assert.equal(await page.locator(".product-card").count(),2);
      await page.locator("#budget-filter").fill("10000");
      await page.locator("#budget-filter").press("Tab");
      assert.equal(await page.locator(".product-card").count(),1);
      assert.match(await page.locator(".product-card h3").innerText(),/Guide PDF/);
      await page.locator("#catalogue-reset").click();
      await page.waitForFunction(()=>document.querySelectorAll(".product-card").length===3);
      await page.locator(".card-link").first().click();
      await visible(page,"#product-detail-dialog[open] .product-detail-files");
      await singleLineText(page,"#product-detail-close","Product detail close label "+width);
      assert.equal(await page.locator("#product-detail-papi-checkout").count(),0);
      assert.equal(await page.locator("#product-detail-checkout").count(),0);
      await noOverflow(page,"product detail "+width);
      if(width===390||width===1366)await screenshot(page,"fiche-"+width);
      await page.locator("#product-detail-close").click();
      if(width<=980){
        await page.locator("#mobile-menu-toggle").click();
        assert.equal(await page.locator("#mobile-menu-toggle").getAttribute("aria-expanded"),"true");
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#mobile-menu-toggle").getAttribute("aria-expanded"),"false");
        await focused(page,"mobile-menu-toggle");
      }
      await page.locator("#launcher-toggle").click();
      await visible(page,"#quick-launcher[open]");
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("#quick-launcher").evaluate(el=>el.open),false);
      await focused(page,"launcher-toggle");
      await openView(page,"espace",width);
      await openView(page,"vendeur",width);
      assert.equal(await page.locator('#seller-form button[type="submit"]').isDisabled(),true);
      await noOverflow(page,"seller form "+width);
      await openView(page,"catalogue",width);
      // Synthetic role test at representative phone and desktop sizes, not a real authenticated E2E.
      if(width===390||width===1366){
        await page.locator("#google-signin button").click();
        await page.waitForFunction(()=>document.querySelector("#auth-status").textContent==="CONNECTÉ");
        assert.equal(await page.locator("#auth-entry").isVisible(),false);
        assert.equal(await page.locator(".main-nav [data-team-nav]").evaluate(el=>el.hidden),false);
        await page.locator("#profile-button").click();
        await visible(page,"#profile-dialog[open]");
        assert.equal(await page.locator("#profile-name").innerText(),"Administrateur de test");
        assert.equal(await page.locator("#profile-role").innerText(),"Administrateur");
        assert.equal(await page.locator("#profile-actions").isVisible(),true);
        await noOverflow(page,"admin profile "+width);
        await screenshot(page,"profil-admin-"+width);
        await page.keyboard.press("Escape");
        await focused(page,"profile-button");
        await page.locator("#profile-button").click();
        await visible(page,"#profile-dialog[open]");
        await page.locator('#profile-actions [data-section="member-library"]').click();
        assert.equal(await page.locator("#profile-dialog").evaluate(el=>el.open),false);
        await focused(page,"member-library");
        await openView(page,"espace",width);
        await visible(page,".wallet-account-card");
        await screenshot(page,"espace-"+width);
        await openView(page,"vendeur",width);
        assert.equal(await page.locator('#seller-form button[type="submit"]').isDisabled(),false);
        await screenshot(page,"vendeur-"+width);
        await openView(page,"moderation",width);
        await visible(page,"#operations-agent-panel");
        await screenshot(page,"moderation-"+width);
        assert.equal(await page.locator("#ai-router-panel").isVisible(),true);
        assert.equal(await page.evaluate(()=>Object.values(localStorage).some(value=>String(value).includes("fixture-identity"))),false,"Credentials must not be persisted");
      }
      assert.deepEqual(errors,[],"Browser errors at "+width);
      assert.deepEqual(mutationRequests,[],"Unexpected mutations at "+width);
      console.log("PASS: viewport "+width+" px, theme auto/light/dark, catalogue, filters, detail, launcher, member, seller"+((width===390||width===1366)?", synthetic Admin":""));
    } catch(error) {
      if(page){
        await screenshot(page,"failure-"+width).catch(()=>{});
        const overflowing=await page.evaluate(expected=>[...document.querySelectorAll("body *")].map(el=>({element:el.id?"#"+el.id:el.tagName.toLowerCase()+"."+String(el.className||"").replaceAll(" ","."),rect:el.getBoundingClientRect()})).filter(({rect})=>rect.width>0&&(rect.right>expected+1||rect.left< -1)).slice(0,12).map(({element,rect})=>({element,left:Math.round(rect.left),right:Math.round(rect.right),width:Math.round(rect.width)})),width).catch(()=>[]);
        console.error("Failure diagnostics at "+width+" px: "+JSON.stringify(overflowing));
      }
      throw error;
    } finally {await context.close();}
  }
  // Catalogue error state and actual retry, separate guest context, no credentials.
  const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
  try{
    await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    unavailable=true;
    const page=await ctx.newPage();
    await page.goto(base);
    await visible(page,"#catalogue-retry");
    unavailable=false;
    await page.locator("#catalogue-retry").click();
    await visible(page,".product-card");
    assert.equal(await page.locator("#catalogue-retry").isVisible(),false);
    console.log("PASS: catalogue unavailable -> retry -> recovered");
  }finally{await ctx.close();}
  console.log("Adaptive browser QA complete: "+widths.length+" viewport widths, isolated synthetic data, no external request or mutation allowed.");
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
