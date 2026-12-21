import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { getContentStats } from "../public/assets/domain.js";
const [html,css,app]=await Promise.all([
  readFile(new URL("../public/index.html",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/adaptive-ui.css",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/app.js",import.meta.url),"utf8")
]);
test("adaptive layer follows base styles and preserves auth hooks",()=>{
  assert.ok(html.indexOf("assets/adaptive-ui.css")>html.indexOf("assets/premium-theme.css"));
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const id of ["google-signin","turnstile-login","turnstile-seller","seller-form","moderation-list","product-detail-dialog","media-preview-dialog"]) assert.ok(ids.includes(id),id);
  assert.match(html,/viewport-fit=cover/);
  assert.match(html,/data-team-nav hidden/);
  assert.match(css,/safe-area-inset-bottom/);
  assert.match(css,/@media \(hover:none\),\(pointer:coarse\)/);
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
});
test("refinements filter and sort loaded metadata without mutating catalogue entries",()=>{
  const start=app.indexOf("function refineLoadedProducts(");
  const end=app.indexOf("function renderProducts(",start);
  assert.ok(start>=0&&end>start);
  const context=vm.createContext({getContentStats});
  vm.runInContext(app.slice(start,end),context);
  const products=[
    {id:"v",title:"Zèbre",price:2000,stats:{videos:2,documents:0}},
    {id:"d",title:"Alpha",price:1000,stats:{videos:0,documents:2}},
    {id:"m",title:"Média",price:1500,stats:{videos:1,documents:1}}
  ];
  const ids=options=>Array.from(context.refineLoadedProducts(products,options),p=>p.id);
  assert.deepEqual(ids({format:"video",sort:"price-asc"}),["m","v"]);
  assert.deepEqual(ids({format:"documents",budget:1200}),["d"]);
  assert.deepEqual(ids({format:"mixed"}),["m"]);
  assert.deepEqual(ids({sort:"title"}),["d","m","v"]);
  assert.deepEqual(ids({sort:"price-desc"}),["v","m","d"]);
  assert.deepEqual(products.map(p=>p.id),["v","d","m"]);
});
test("compact anti-robot layout does not remove the existing verification actions",()=>{
  assert.match(app,/action:"login",\s+size: window\.matchMedia\?\./);
  assert.match(app,/action:"seller_submission",\s+size: window\.matchMedia\?\./);
  assert.match(app,/"X-Turnstile-Token": turnstileToken/);
  assert.match(html,/id="media-scan-consent"/);
});
