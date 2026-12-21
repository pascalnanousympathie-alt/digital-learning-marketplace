// Browser QA with synthetic, loopback-only data. Never targets a real Preview or account.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { chromium } from "playwright";

const root=resolve("public");
const screenshotDir=resolve("ui-qa-artifacts");
const widths=[320,360,390,430,768,1024,1366,1440,1920,2560];
const syntheticCoverId="10000000-0000-4000-8000-000000000095";
const syntheticCover=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAJCAIAAAC0SDtlAAABAUlEQVR4nA3LobJGERSA0fs4f5Z3MyNINKMoRvMlQZZlWZZlz3bP6uvvJyhBBCM4IQpZQOjCEKawhC0c4QpP+PtplEY0RuM0UZM1aLpmaKZmabbmaK7m6S9YlEUsxuIs0ZItWLplWKZlWbblWK7l2S94lEc8xuM80ZM9eLpneKZnebbneK7n+S8EVEACJuACMZADBHpgBGZgBXbgBG7ghS8kVEISJuESMZETJHpiJGZiJXbiJG7ipS8UVEEKpuAKsZALFHphFGZhFXbhFG7hlS9UVEUqpuIqsZIrVHplVGZlVXblVG7l1S80VEMapuEasZEbNHpjNGZjNXbjNG7jNf4BRfiwEQSfP3AAAAAASUVORK5CYII=","base64");
const catalogue=[
  {id:syntheticCoverId,has_cover:1,title:"Formation vidéo de démonstration",seller:"Créateur de test",category:"Business",description:"Fixture synthétique destinée exclusivement au contrôle visuel.",price_mga:15000,video_count:3,document_count:0,duration_seconds:3600,byte_size:50000000},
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
    if(path==="/api/config")return json(res,{googleClientId:"fixture.apps.googleusercontent.com",turnstileSiteKey:"fixture-site-key",papiSandboxPaymentsEnabled:false,bscCheckoutEnabled:false,verifiedMultipartResumeEnabled:true,productCoversEnabled:true,sellerSubmissionPlanEnabled:true,sellerWorkspaceEnabled:true});
    if(path==="/api/health")return json(res,{ok:true,mediaScanDispatch:"github-actions-queue"});
    if(path==="/api/products"){
      if(unavailable)return json(res,{error:"Fixture indisponible"},503);
      const q=(url.searchParams.get("q")||"").toLowerCase();
      const category=url.searchParams.get("category");
      const offset=Number(url.searchParams.get("offset")||0);
      const format=url.searchParams.get("format")||"all", duration=url.searchParams.get("duration")||"all", sort=url.searchParams.get("sort")||"default";
      const budget=url.searchParams.has("budget")?Number(url.searchParams.get("budget")):null;
      let items=catalogue.filter(p=>(!category||p.category===category)&&(!q||[p.title,p.seller,p.description].join(" ").toLowerCase().includes(q)));
      items=items.filter(p=>{
        if(budget!==null&&p.price_mga>budget)return false;
        if((format==="video"||format==="mixed")&&!p.video_count)return false;
        if((format==="documents"||format==="mixed")&&!p.document_count)return false;
        if(duration!=="all"&&(!p.video_count||p.duration_seconds<=0))return false;
        if(duration==="short"&&p.duration_seconds>1800)return false;
        if(duration==="medium"&&(p.duration_seconds<=1800||p.duration_seconds>7200))return false;
        if(duration==="long"&&p.duration_seconds<=7200)return false;
        return true;
      });
      if(sort==="price-asc")items.sort((a,b)=>a.price_mga-b.price_mga);
      if(sort==="price-desc")items.sort((a,b)=>b.price_mga-a.price_mga);
      if(sort==="title")items.sort((a,b)=>a.title.localeCompare(b.title,"fr"));
      return json(res,{items:items.slice(offset,offset+50),refinementVersion:1});
    }
    if(path==="/api/products/10000000-0000-4000-8000-000000000097/media"&&url.searchParams.get("transfers")==="1"){
      if(req.headers.authorization!=="Bearer fixture-identity")return json(res,{error:"Authentification de test requise"},401);
      return json(res,{items:[{mediaId:"10000000-0000-4000-8000-000000000096",filename:"<img src=x onerror=alert(1)> — fichier synthétique.txt",totalSize:8388612,partSize:8388608,partCount:2,uploadedCount:1}]});
    }
    if(path==="/api/products/10000000-0000-4000-8000-000000000094/plan"){
      if(req.headers.authorization!=="Bearer fixture-identity")return json(res,{error:"Authentification de test requise"},401);
      return json(res,{productId:"10000000-0000-4000-8000-000000000094",status:"pending",items:[
        {mediaId:"10000000-0000-4000-8000-000000000093",filename:"module 1.pdf",byteSize:100,cover:false,state:"recorded"},
        {mediaId:"10000000-0000-4000-8000-000000000092",filename:"<img src=x onerror=alert(1)>.pdf",byteSize:500,cover:false,state:"not_started"},
        {mediaId:"10000000-0000-4000-8000-000000000091",filename:"couverture.png",byteSize:300,cover:true,state:"reconcile"}
      ]});
    }
    if(path==="/api/products/"+syntheticCoverId+"/cover"){
      res.writeHead(200,{"Content-Type":"image/png","Cache-Control":"no-store"});res.end(syntheticCover);return;
    }
    if(path.startsWith("/api/products/")){
      const product=catalogue.find(p=>p.id===path.split("/").at(-1));
      if(!product)return json(res,{error:"Fixture introuvable"},404);
      return json(res,{product:{...product,hasCover:product.has_cover===1,priceMga:product.price_mga,stats:{videos:product.video_count,documents:product.document_count,durationSeconds:product.duration_seconds,bytes:product.byte_size},media:[{type:"pdf",filename:"document-synthetique-sans-fichier-reel.pdf",byteSize:4000000}]}});
    }
    if(req.headers.authorization!=="Bearer fixture-identity")return json(res,{error:"Authentification de test requise"},401);
    if(path==="/api/me"){
      if(req.headers["x-turnstile-token"]!=="fixture-challenge")return json(res,{error:"Challenge de test requis"},403);
      return json(res,{user:{id:"fixture-admin",displayName:"Administrateur de test",role:"admin",referralCode:"FIXTURE",canSubmitFormation:true,paidCourseCount:0}});
    }
    if(path==="/api/me/wallet")return json(res,{availableMGA:0,pendingCommissionsMGA:0,reservedMGA:0,accounts:[{currency:"MGA",balanceMinor:0,availableMinor:0,reservedMinor:0}],history:[]});
    if(path==="/api/me/withdrawals")return json(res,{requestEnabled:false,items:[]});
    if(path==="/api/me/seller-draft")return json(res,{draft:{
      id:"10000000-0000-4000-8000-000000000090",revision:3,title:"Brouillon privé — fixture",
      description:"Description enregistrée sans aucun fichier.",category:"Design",priceMga:12500,updatedAt:"2026-12-12T00:00:00Z"
    }});
    if(path==="/api/me/seller-notifications")return json(res,{items:[
      {id:"10000000-0000-4000-8000-000000000089",productId:"10000000-0000-4000-8000-000000000098",
        title:"Dépôt refusé",action:"rejected",reason:"<img src=x onerror=alert(1)>",createdAt:"2026-12-12T00:00:00Z",readAt:null},
      {id:"10000000-0000-4000-8000-000000000088",productId:syntheticCoverId,
        title:"Formation approuvée",action:"approved",reason:null,createdAt:"2026-12-11T00:00:00Z",readAt:"2026-12-12T00:00:00Z"}
    ],unreadCount:1});
    if(path==="/api/me/seller-deposits"){
      const items=[{id:"10000000-0000-4000-8000-000000000099",title:"Dépôt à retrouver — fixture",description:"Description synthétique du dépôt déjà enregistré.",category:"Numérique",priceMga:15000,status:"pending",fileCount:0,byteSize:0,cleanCount:0,issueCount:0,unfinishedTransfers:0,canCompleteEmpty:true},{id:"10000000-0000-4000-8000-000000000098",title:"Dépôt refusé",status:"rejected",fileCount:1,byteSize:8,cleanCount:0,issueCount:1,unfinishedTransfers:0,canCompleteEmpty:false,rejectionReason:"<img src=x onerror=alert(1)>"},{id:"10000000-0000-4000-8000-000000000097",title:"Transfert interrompu — fixture",status:"pending",fileCount:0,byteSize:0,cleanCount:0,issueCount:0,unfinishedTransfers:1,canCompleteEmpty:false},{id:"10000000-0000-4000-8000-000000000094",title:"Lot persistant — fixture",status:"pending",fileCount:1,byteSize:100,cleanCount:1,issueCount:0,unfinishedTransfers:0,plannedCount:3,plannedRemaining:2,canCompleteEmpty:false}];
      return json(res,{items:items.filter(x=>!url.searchParams.has("id")||x.id===url.searchParams.get("id")),nextOffset:null});
    }
    return json(res,{items:[]});
  }
  const path=resolve(root,"."+decodeURIComponent(url.pathname==="/"?"/index.html":url.pathname));
  if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".webmanifest":"application/manifest+json"};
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
  const colors=await page.locator(selector).first().evaluate(async el=>{
    // Theme attributes update before the browser has painted every dependent surface.
    // Sample after two rendering frames; preserve the same minimum contrast threshold.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const backgrounds=[];
    for(let node=el;node;node=node.parentElement){
      const style=getComputedStyle(node);
      backgrounds.unshift({color:style.backgroundColor,image:style.backgroundImage});
    }
    return {foreground:getComputedStyle(el).color,backgrounds,theme:document.documentElement.dataset.theme};
  });
  const parse=color=>{
    const srgb=color.startsWith("color(srgb ");
    assert.ok(srgb||/^rgba?\(/.test(color),label+": unsupported computed color "+color);
    const values=color.match(/[\d.]+/g).map(Number);
    return [...values.slice(0,3).map(value=>srgb?value*255:value),values[3]??1];
  };
  const composite=(front,back)=>front.slice(0,3).map((value,index)=>value*front[3]+back[index]*(1-front[3]));
  const layers=image=>{
    let depth=0,start=0;const result=[];
    for(let index=0;index<image.length;index++){
      if(image[index]==="(")depth++;
      else if(image[index]===")")depth--;
      else if(image[index]===","&&depth===0){result.push(image.slice(start,index));start=index+1;}
    }
    result.push(image.slice(start));return result;
  };
  let backgrounds=[[255,255,255]];
  for(const style of colors.backgrounds){
    backgrounds=backgrounds.map(background=>composite(parse(style.color),background));
    for(const layer of layers(style.image).reverse()){
      if(layer.trim()==="none")continue;
      assert.match(layer,/gradient\(/,label+": image-backed text needs a visual contrast review");
      const stops=(layer.match(/rgba?\([^)]*\)|color\(srgb[^)]*\)/g)||[]).map(parse);
      assert.ok(stops.length>=2,label+": expected computed gradient stops "+layer);
      // Check every gradient stop, including both endpoints, over the actual ancestor surfaces.
      backgrounds=backgrounds.flatMap(background=>stops.map(stop=>composite(stop,background)));
    }
    backgrounds=[...new Map(backgrounds.map(background=>[background.map(value=>value.toFixed(3)).join(","),background])).values()];
  }
  const luminance=channels=>{
    const linear=channels.map(channel=>{const value=channel/255;return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;});
    return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
  };
  const foreground=parse(colors.foreground);
  const ratio=Math.min(...backgrounds.map(background=>{
    const front=luminance(composite(foreground,background)),back=luminance(background);
    return (Math.max(front,back)+.05)/(Math.min(front,back)+.05);
  }));
  assert.ok(ratio>=4.5,label+": minimum text contrast "+ratio.toFixed(2)+":1 "+JSON.stringify(colors));
}
async function catalogueContrast(page,width,theme){
  for(const [selector,label] of [
    [".filter-chip.active","selected category"],
    ["#browse-button","hero action"],
    [".bottom-cta .btn-orange","creator action"],
    [".card-link","content action"],
    [".hero-text","hero supporting text"],
    [".section-subtitle","catalogue supporting text"],
    [".product-desc","product description"],
    [".card-meta","product metadata"],
    [".auth-entry-copy p","login supporting text"]
  ])await contrast(page,selector,theme+" "+label+" "+width);
  for(let index=1;index<=await page.locator(".product-card").count();index++){
    await contrast(page,".product-card:nth-child("+index+") .cover-category",theme+" content cover label "+index+" "+width);
  }
  const collapsedMenu=width>760&&width<=980;
  if(collapsedMenu)await page.locator("#mobile-menu-toggle").click();
  await contrast(page,width<=760?".mobile-dock .nav-link.active":".main-nav .nav-link.active",theme+" active navigation "+width);
  if(collapsedMenu)await page.keyboard.press("Escape");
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
      await page.waitForFunction(()=>{const im=document.querySelector("#accueil .home-wallpaper-image.is-current");return im?.complete&&im.naturalWidth>0;});
      assert.equal(await page.locator("#home-wallpaper-pause").getAttribute("aria-pressed"),"true");
      assert.equal(await page.locator("#accueil .home-wallpaper-image.is-current").getAttribute("src"),"/assets/launcher/01-mentorat.webp");
      const heroPhoto=await page.locator("#accueil").evaluate(hero=>{
        const box=hero.getBoundingClientRect();
        const photo=hero.querySelector(".home-wallpaper-image.is-current").getBoundingClientRect();
        return {top:photo.top-box.top,width:photo.width/box.width,visible:Math.min(photo.bottom,innerHeight)-Math.max(photo.top,0)};
      });
      assert.ok(Math.abs(heroPhoto.top)<4 && heroPhoto.width>.98 && heroPhoto.visible>75,
        "Full-width opening image at "+width+" "+JSON.stringify(heroPhoto));
      await page.locator('[data-catalogue-layout="list"]').click();
      assert.equal(await page.locator("#product-grid").getAttribute("data-layout"),"list");
      await noOverflow(page,"catalogue list "+width);
      await page.locator('[data-catalogue-layout="grid"]').click();
      if(width===390||width===1366){
        await page.locator("#home-wallpaper-next").click();
        await page.waitForFunction(()=>{const im=document.querySelector("#accueil .home-wallpaper-image.is-current");return im?.getAttribute("src")==="/assets/launcher/02-formation.webp"&&im.complete&&im.naturalWidth>0;});
        await page.locator("#home-wallpaper-choice").selectOption("0");
        await page.waitForFunction(()=>document.querySelector("#accueil .home-wallpaper-image.is-current")?.getAttribute("src")==="/assets/launcher/01-mentorat.webp");
        if(width===1366){
          await page.locator("#home-wallpaper-pause").click();
          await page.waitForFunction(()=>document.querySelector("#accueil .home-wallpaper-image.is-current")?.getAttribute("src")==="/assets/launcher/02-formation.webp",null,{timeout:15000});
          await page.locator("#home-wallpaper-pause").click();
          console.log("PASS: homepage real eight-second autoplay");
        }
        await page.locator("#home-wallpaper-choice").selectOption("0");
        await page.waitForFunction(()=>document.querySelector("#accueil .home-wallpaper-image.is-current")?.getAttribute("src")==="/assets/launcher/01-mentorat.webp");
        await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        await screenshot(page,"accueil-premium-"+width);
        await page.locator('[data-home-category="Business"]').click();
        await page.waitForFunction(()=>document.querySelector('#filters [data-category="Business"]')?.getAttribute("aria-pressed")==="true");
        await page.locator('#filters [data-category="Tous"]').click();
        await page.waitForFunction(()=>document.querySelectorAll(".product-card").length===3);
        const navSelector=width<=760?".mobile-dock":".main-nav";
        await page.locator(navSelector+' [data-route-tab="accueil"]').click();
        await page.waitForFunction(()=>location.hash==="#accueil");
        await page.locator(navSelector+' [data-route-tab="catalogue-content"]').click();
        await page.waitForFunction(()=>location.hash==="#catalogue-content");
        assert.equal(await page.locator("#accueil").isVisible(),false);
        await page.locator("#catalogue-refinements summary").click();
        await noOverflow(page,"catalogue autonome "+width);
        await page.waitForFunction(()=>document.querySelector("#product-grid .product-cover"));
        const art=await page.locator("#product-grid .product-cover").first().evaluate(async cover=>{
          const url=getComputedStyle(cover,"::before").backgroundImage;
          const img=new Image();
          img.src=url.slice(5,-2);
          await img.decode();
          return img.naturalWidth>0 && img.src.includes("/assets/course-art/");
        });
        assert.equal(art,true);
        const fieldWidths=await page.locator(".refinement-fields :is(input,select)").evaluateAll(fields=>fields.map(field=>field.getBoundingClientRect().width));
        assert.ok(fieldWidths.length===4 && fieldWidths.every(w=>w>=150),"Filter widths "+fieldWidths.join(","));
        await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
        await screenshot(page,"catalogue-autonome-"+width);
        await page.locator("#catalogue-refinements summary").click();
        await page.goBack();
        await page.locator("#accueil").waitFor({state:"visible"});
        await page.waitForFunction(()=>location.hash==="#accueil");
        await page.evaluate(()=>{location.hash="#view-moderation";});
        await page.waitForFunction(()=>location.hash==="#accueil"&&document.querySelector("#view-catalogue").classList.contains("active"));
        assert.equal(await page.locator("#view-moderation").isVisible(),false);
        await noOverflow(page,"navigation routes "+width);
        console.log("PASS: home/catalogue history and denied admin deep link at "+width);
      }
      assert.equal(await page.locator(".product-card").count(),3);
      assert.equal(await page.locator(".mobile-dock").isVisible(),width<=760);
      assert.equal(await page.locator(".main-nav [data-team-nav]").isVisible(),false);
      assert.equal(await page.locator("html").getAttribute("data-theme-mode"),"auto");
      const themeSwitch=page.getByRole("switch",{name:"Thème sombre"});
      assert.equal(await themeSwitch.getAttribute("aria-checked"),"false");
      const target=await themeSwitch.boundingBox();
      const track=await themeSwitch.locator(".theme-switch-track").boundingBox();
      assert.ok(target.width>=44&&target.height>=44,"Accessible touch target "+width);
      assert.equal(track.width,42);
      assert.equal(track.height,22);
      assert.equal(await themeSwitch.locator("svg").count(),2);
      await themeSwitch.click();
      assert.equal(await themeSwitch.getAttribute("aria-checked"),"true");
      assert.equal(await page.locator("body").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(0, 0, 0)");
      assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
      await noOverflow(page,"dark catalogue "+width);
      await catalogueContrast(page,width,"dark");
      if(width===390||width===1366)await screenshot(page,"catalogue-sombre-"+width);
      await themeSwitch.click();
      assert.equal(await themeSwitch.getAttribute("aria-checked"),"false");
      assert.equal(await page.locator("html").getAttribute("data-theme"),"light");
      await catalogueContrast(page,width,"light");
      await page.locator("#launcher-toggle").click();
      await page.locator("#quick-launcher [data-open-preferences]").click();
      await page.locator('[data-theme-choice="auto"]').click();
      await page.keyboard.press("Escape");
      await focused(page,"launcher-toggle");
      await page.emulateMedia({colorScheme:"dark"});
      await page.waitForFunction(()=>document.documentElement.dataset.theme==="dark"&&document.documentElement.dataset.themeMode==="auto");
      assert.equal(await themeSwitch.getAttribute("aria-checked"),"true");
      await page.emulateMedia({colorScheme:"light"});
      await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");
      if(width===390||width===1366)await screenshot(page,"catalogue-clair-"+width);
      if(width===390||width===1366){
        await page.locator("#launcher-toggle").click();
        await visible(page,"#quick-launcher[open]");
        assert.equal(await page.locator("#quick-launcher .launcher-grid > button:visible").count(),9);
        await noOverflow(page,"expanded launcher "+width);
        await contrast(page,".launcher-description","launcher supporting text "+width);
        await contrast(page,".launcher-grid small","launcher tile supporting text "+width);
        await page.waitForFunction(()=>{const image=document.querySelector("#launcher-wallpaper-image");return !image.hidden&&image.complete&&image.naturalWidth>0;});
        const wallpaper=page.locator("#launcher-wallpaper-image");
        assert.equal(await page.locator("#launcher-wallpaper-pause").getAttribute("aria-pressed"),"true","Reduced motion starts paused");
        // Independent expected order: exercise all six decoded images, not just a changed URL.
        const scenes=["01-mentorat","02-formation","03-collaboration","04-bibliotheque","05-entrepreneuriat","06-antananarivo"].map(name=>"/assets/launcher/"+name+".webp");
        const assertScene=async(index)=>{
          const path=scenes[index];
          await page.waitForFunction(expected=>{const image=document.querySelector("#launcher-wallpaper-image");return image.getAttribute("src")===expected&&!image.hidden&&image.complete&&image.naturalWidth>0;},path);
          assert.equal(await wallpaper.getAttribute("src"),path);
          assert.equal(await wallpaper.isVisible(),true);
          assert.equal(await page.locator("#launcher-wallpaper-count").innerText(),"Fond "+(index+1)+" / 6");
          await noOverflow(page,"launcher scene "+(index+1)+" at "+width);
        };
        await assertScene(0);
        for(let i=1;i<scenes.length;i++){
          await page.locator("#launcher-wallpaper-next").click();
          await assertScene(i);
        }
        await screenshot(page,"launcher-fond-06-"+width);
        await page.locator("#launcher-wallpaper-next").click();
        await assertScene(0);
        await page.locator("#launcher-wallpaper-prev").click();
        await assertScene(5);
        await page.locator("#launcher-wallpaper-next").click();
        await assertScene(0);
        if(width===1366){
          const pause=page.locator("#launcher-wallpaper-pause");
          // Respect reduced-motion by default, then explicitly resume and let the real timer fire.
          await pause.click();
          assert.equal(await pause.getAttribute("aria-pressed"),"false");
          await page.waitForFunction(expected=>{const image=document.querySelector("#launcher-wallpaper-image");return image.getAttribute("src")===expected&&image.complete&&image.naturalWidth>0;},scenes[1],{timeout:15000});
          await pause.click();
          assert.equal(await pause.getAttribute("aria-pressed"),"true");
          await assertScene(1);
          await page.locator("#launcher-wallpaper-prev").click();
          await assertScene(0);
          console.log("PASS: real launcher autoplay after explicit resume at "+width);
        }
        console.log("PASS: six decoded launcher scenes and bidirectional wrap at "+width);
        await contrast(page,"#launcher-wallpaper-count","launcher wallpaper counter "+width);
        await contrast(page,"#launcher-wallpaper-next","launcher wallpaper control "+width);
        await noOverflow(page,"launcher wallpapers "+width);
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
          await contrast(page,'.theme-options [aria-pressed="true"] strong',mode+" appearance selection "+width);
          await contrast(page,'.theme-options [aria-pressed="true"] small',mode+" appearance supporting text "+width);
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
        await contrast(page,".profile-role","guest profile status "+width);
        await screenshot(page,"profil-visiteur-"+width);
        await page.keyboard.press("Escape");
        await focused(page,"launcher-toggle");
      }
      await page.locator("#catalogue-refinements summary").click();
      await page.locator("#format-filter").selectOption("documents");
      await page.waitForFunction(()=>document.querySelectorAll(".product-card").length===2);
      await page.locator("#budget-filter").fill("10000");
      await page.locator("#budget-filter").press("Tab");
      await page.waitForFunction(()=>document.querySelectorAll(".product-card").length===1);
      assert.match(await page.locator(".product-card h3").innerText(),/Guide PDF/);
      assert.match(await page.locator("#catalogue-refinement-note").innerText(),/avant la pagination/);
      if(width===390||width===1366){
        await page.locator("#catalogue-reset").click();
        await page.waitForFunction(()=>document.querySelectorAll(".product-card").length===3);
        await page.locator("#duration-filter").selectOption("medium");
        await page.waitForFunction(()=>document.querySelectorAll(".product-card").length===2);
        await page.locator("#catalogue-sort").selectOption("price-desc");
        await page.waitForFunction(()=>document.querySelector(".product-card h3")?.textContent.includes("Formation et documents"));
      }
      await page.locator("#catalogue-reset").click();
      await page.waitForFunction(()=>document.querySelectorAll(".product-card").length===3);
      await page.locator(".card-link").first().click();
      await visible(page,"#product-detail-dialog[open] .product-detail-files");
      await page.waitForFunction(()=>{const image=document.querySelector(".detail-cover-photo");return image&&image.complete&&image.naturalWidth>0;});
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
        await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
        await screenshot(page,"espace-"+width);
        await openView(page,"vendeur",width);
        assert.equal(await page.locator('#seller-form button[type="submit"]').isDisabled(),false);
        await visible(page,"#seller-deposits-list [data-seller-resume]");
        const filterDeposits=page.locator('input[aria-controls="seller-deposits-list"]');
        await filterDeposits.fill("zz-aucun-resultat-qa");
        assert.equal(await page.locator("#seller-deposits-list .seller-deposit-card:visible").count(),0);
        await filterDeposits.fill("");
        await visible(page,"#seller-deposits-list [data-seller-resume]");
        assert.equal(await page.locator("#seller-deposits-list img").count(),0);
        assert.match(await page.locator("#seller-deposits-list").innerText(),/<img src=x onerror=alert\(1\)>/);
        await page.locator("#seller-deposits-list [data-seller-resume]").click();
        await visible(page,"#seller-recovery-note");
        assert.equal(await page.locator('#seller-form input[name="title"]').inputValue(),"Dépôt à retrouver — fixture");
        assert.equal(await page.locator('#seller-form input[name="title"]').evaluate(el=>el.readOnly),true);
        assert.equal(await page.locator('#seller-form select[name="category"]').isDisabled(),true);
        await page.locator("#media-files").setInputFiles({name:"empty.pdf",mimeType:"application/pdf",buffer:Buffer.alloc(0)});
        await page.waitForFunction(()=>document.querySelector("#media-summary").textContent.includes("fichiers vides"));
        assert.equal(await page.locator("#media-files").evaluate(el=>el.files.length),0);
        await noOverflow(page,"seller recovered deposit "+width);
        await screenshot(page,"vendeur-depot-retrouve-"+width);
        await page.locator("#seller-recovery-clear").click();
        assert.equal(await page.locator('#seller-form input[name="title"]').inputValue(),"");
        assert.equal(await page.locator('#seller-form select[name="category"]').isDisabled(),false);
        assert.equal(await page.locator("#seller-deposits-list [data-seller-resume]").count(),1);
        await visible(page,"#seller-cover-file");
        await page.locator("#seller-cover-file").setInputFiles({name:"synthetic-cover.png",mimeType:"image/png",buffer:syntheticCover});
        await page.waitForFunction(()=>{const image=document.querySelector("#seller-cover-preview");return !image.hidden&&image.complete&&image.naturalWidth>0;});
        assert.equal(await page.locator("#media-files").evaluate(el=>el.files.length),0);
        assert.equal(await page.locator("#media-scan-consent").evaluate(el=>el.required),true);
        assert.match(await page.locator("#media-summary").innerText(),/Aucun fichier sélectionné/);
        await noOverflow(page,"seller cover "+width);
        await screenshot(page,"vendeur-couverture-"+width);
        await page.locator("#seller-cover-file").setInputFiles([]);
        assert.equal(await page.locator("#seller-cover-preview").isVisible(),false);
        assert.equal(await page.locator("#media-scan-consent").evaluate(el=>el.required),false);
        await page.getByRole("button",{name:"Retrouver les transferts vérifiables",exact:true}).click();
        await visible(page,".verified-transfer input[type=file]");
        const transfer=page.locator(".verified-transfer");
        const resumeButton=transfer.getByRole("button",{name:"Vérifier et reprendre",exact:true});
        assert.equal(await resumeButton.isDisabled(),true);
        assert.match(await transfer.innerText(),/1\/2 blocs reconnus/);
        assert.equal(await transfer.locator("img").count(),0);
        await transfer.locator("input[type=file]").setInputFiles({name:"synthetic.txt",mimeType:"text/plain",buffer:Buffer.from("test")});
        assert.equal(await resumeButton.isDisabled(),false);
        // The size mismatch must be handled locally, with no POST. The actual
        // byte-matching protocol is tested independently against SQLite/VM.
        await resumeButton.click();
        await page.waitForFunction(()=>document.querySelector(".verified-transfer [role=status]").textContent.includes("taille exacte"));
        await noOverflow(page,"verified seller recovery "+width);
        await screenshot(page,"vendeur-reprise-verifiee-"+width);
        await page.getByRole("button",{name:"Voir le lot de fichiers",exact:true}).click();
        const plan=page.locator(".seller-plan-list");
        await visible(page,".seller-plan-list .planned-file");
        assert.equal(await plan.locator(".planned-file").count(),3);
        assert.equal(await plan.locator("img").count(),0);
        assert.match(await plan.innerText(),/Non commencé/);
        assert.match(await plan.innerText(),/À réconcilier/);
        assert.match(await plan.innerText(),/1\.pdf/);
        const action=plan.getByRole("button",{name:"Transférer ce fichier",exact:true});
        assert.equal(await action.isDisabled(),true);
        await plan.locator("input[type=file]").setInputFiles({name:"wrong.pdf",mimeType:"application/pdf",buffer:Buffer.from("test")});
        assert.equal(await action.isDisabled(),true);
        await plan.locator("input[type=checkbox]").check();
        assert.equal(await action.isDisabled(),false);
        await action.click();
        await page.waitForFunction(()=>document.querySelector(".seller-plan-list [role=status]").textContent.includes("même nom et taille"));
        await noOverflow(page,"seller persistent lot "+width);
        await screenshot(page,"vendeur-lot-persistant-"+width);
        await visible(page,"#seller-draft-resume");
        assert.match(await page.locator("#seller-draft-status").innerText(),/version 3/);
        assert.equal(await page.locator("#seller-draft-save").isDisabled(),true);
        await visible(page,"#seller-notifications-list .seller-notification");
        assert.equal(await page.locator("#seller-notifications-list .seller-notification").count(),2);
        assert.equal(await page.locator("#seller-notifications-list img").count(),0);
        assert.match(await page.locator("#seller-notifications-list").innerText(),/<img src=x onerror=alert\(1\)>/);
        assert.match(await page.locator("#seller-notifications-status").innerText(),/1 non lue/);
        await page.locator("#seller-draft-resume").click();
        assert.equal(await page.locator('#seller-form input[name="title"]').inputValue(),"Brouillon privé — fixture");
        assert.equal(await page.locator('#seller-form select[name="category"]').inputValue(),"Design");
        assert.equal(await page.locator('#seller-form input[name="price"]').inputValue(),"12500");
        assert.equal(await page.locator("#media-files").evaluate(el=>el.files.length),0);
        assert.equal(await page.locator("#seller-draft-save").isDisabled(),false);
        await noOverflow(page,"seller workspace "+width);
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
    for(const theme of ["light","dark"]){
      await page.emulateMedia({colorScheme:theme});
      await page.waitForFunction(expected=>document.documentElement.dataset.theme===expected,theme);
      await contrast(page,"#catalogue-retry",theme+" catalogue retry action");
    }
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
