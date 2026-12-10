import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");

test("catalogue does not substitute fictitious demo products when API fails", () => {
  assert.doesNotMatch(source, /seedProducts|Démonstration locale/);
  assert.match(source, /let catalogueProducts = \[\];/);
  assert.match(source, /catalogueSource = "unavailable"/);
  assert.match(source, /Catalogue temporairement indisponible\. Aucun contenu fictif n’est affiché\./);
});
