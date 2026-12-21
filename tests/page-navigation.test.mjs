import test from "node:test";
import assert from "node:assert/strict";
import {resolvePageRoute,bindPageNavigation} from "../public/assets/page-navigation.js";
test("allowlisted direct links preserve roles and reject unknown paths",()=>{
 assert.equal(resolvePageRoute("",null).id,"accueil");
 assert.equal(resolvePageRoute("#catalogue-content",null).view,"catalogue");
 assert.equal(resolvePageRoute("#member-library",null).view,"espace");
 assert.equal(resolvePageRoute("#seller-form",null).view,"vendeur");
 assert.equal(resolvePageRoute("#view-moderation",null).allowed,false);
 assert.equal(resolvePageRoute("#view-moderation","moderator").allowed,true);
 assert.equal(resolvePageRoute("#withdrawal-review-panel","moderator").allowed,false);
 assert.equal(resolvePageRoute("#withdrawal-review-panel","admin").allowed,true);
 for(const h of ["#__proto__","#<script>","#https://evil.invalid","/api/me","#unknown"])assert.equal(resolvePageRoute(h,"admin"),null);
});
test("history restores routes once and denied deep links are replaced by home",()=>{
 const opens=[],docEvents={},windowEvents={},writes=[];
 const doc={querySelectorAll:()=>[],addEventListener:(n,f)=>{docEvents[n]=f}};
 const view={location:{hash:"#member-library",search:"?ref=example"},history:{pushState(_s,_t,h){writes.push(["push",h]);view.location.hash=h},replaceState(_s,_t,h){writes.push(["replace",h]);view.location.hash=h}},addEventListener:(n,f)=>{windowEvents[n]=f}};
 bindPageNavigation({doc,view,getRole:()=>null,openRoute:r=>opens.push(r.id)});
 assert.deepEqual(opens,["member-library"]);
 const home={dataset:{go:"catalogue",section:"accueil"},hidden:false,closest:()=>null};
 docEvents.click({target:{closest:()=>home}});
 assert.equal(view.location.hash,"#accueil");assert.equal(view.location.search,"?ref=example");
 view.location.hash="#member-library";windowEvents.popstate();windowEvents.hashchange();
 assert.deepEqual(opens,["member-library","member-library"]);
 view.location.hash="#view-moderation";windowEvents.hashchange();
 assert.equal(opens.at(-1),"accueil");assert.deepEqual(writes.at(-1),["replace","#accueil"]);
});
