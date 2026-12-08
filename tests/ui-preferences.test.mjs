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
  assert.match(css,/@media \(max-width:860px\)/);
  assert.doesNotMatch(css,/\.top-actions #turnstile-login \{display:none\}/);
  assert.doesNotMatch(css,/#google-signin \{max-width:(?:92|112)px;overflow:hidden\}/);
  assert.match(css,/\.top-actions #turnstile-login \{display:block/);
});
test("theme switcher persists only a light or dark UI preference",()=>{
  assert.match(html,/id="theme-toggle"/);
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
