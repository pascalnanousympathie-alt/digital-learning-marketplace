import { test } from "node:test";
import assert from "node:assert/strict";
import { filterFiles, installReader } from "../public/assets/premium-detail.js";

test("file filter combines name and format, hides nonmatches and restores the original rows", () => {
  const entries = ["resume pdf", "resume video", "fiche pdf"].map(key => ({key,row:{}}));
  assert.equal(filterFiles(entries, " PDF   Résumé "), 1);
  assert.deepEqual(entries.map(entry=>entry.row.hidden), [false,true,true]);
  assert.equal(filterFiles(entries, ".*"), 0);
  assert.equal(filterFiles(entries, ""), 3);
  assert.ok(entries.every(entry=>!entry.row.hidden));
});

test("reader expansion preserves media and queued close cannot discard a reopened reader", t => {
  let expanded=false, pauses=0, clears=0, toggle;
  const slot = {querySelector:()=>({pause(){pauses++;}}), replaceChildren(){clears++;}};
  const dialog = Object.assign(new EventTarget(),{
    open:true,
    querySelector(selector){
      if (selector==="#media-preview-close") return {before(button){toggle=button;}};
      if (selector===".media-preview-content") return slot;
      if (selector===".reader-expand") return toggle;
    },
    classList:{contains:()=>expanded,toggle(_,next){expanded=next;}}
  });
  const original=globalThis.document;
  t.after(()=>{ if (original===undefined) delete globalThis.document; else globalThis.document=original; });
  globalThis.document={createElement:()=>Object.assign(new EventTarget(),{setAttribute(name,value){this[name]=value;}})};
  installReader(dialog);
  const button=toggle;
  installReader(dialog);
  assert.equal(toggle,button);
  assert.equal(button["aria-controls"],slot.id);
  button.dispatchEvent(new Event("click"));
  assert.equal(expanded,true);
  assert.equal(button["aria-label"],"Réduire le lecteur");
  dialog.dispatchEvent(new Event("close"));
  assert.equal(pauses+clears,0);
  dialog.open=false;
  dialog.dispatchEvent(new Event("close"));
  assert.equal(expanded,false);
  assert.equal(button["aria-label"],"Agrandir le lecteur");
  assert.equal(pauses,1);
  assert.equal(clears,1);
});
