import { test } from "node:test";
import assert from "node:assert/strict";
import { filterLoadedTitles } from "../public/assets/premium-spaces.js";

function card(title,hidden=false) {
  return {
    hidden,
    selected:true,
    querySelector(selector) {
      assert.equal(selector,"h3");
      return {textContent:title};
    },
    classList: {
      toggle(name,flag) {
        assert.equal(name,"space-filtered-out");
        this.excluded=flag;
      }
    }
  };
}

test("private title search matches accents and words, without modifying visibility permissions",()=>{
  const cards=[card("Dessiner à l’école"),card("Gérer une boutique"),card("Présentation",true)];
  assert.equal(filterLoadedTitles(cards,"h3","  ECOLE  dessiner "),1);
  assert.deepEqual(cards.map(item=>item.classList.excluded),[false,true,true]);
  assert.equal(filterLoadedTitles(cards,"h3","("),0);
  assert.equal(filterLoadedTitles(cards,"h3","  "),3);
  assert.equal(cards[2].hidden,true);
});

test("loaded title filters cover added rows without keeping a previous query result",()=>{
  const cards=[card("Document de formation")];
  assert.equal(filterLoadedTitles(cards,"h3","Formation"),1);
  cards.push(card("FORMATION en ligne"));
  assert.equal(filterLoadedTitles(cards,"h3","Formation"),2);
  assert.equal(filterLoadedTitles([],"h3","Formation"),0);
});
