import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");

test("seller eligibility UI uses paid course count and explains ebook-only restrictions", () => {
  assert.ok(app.includes("currentUser.paidCourseCount || 0"));
  assert.ok(app.includes("Membre actif — formation payée confirmée"));
  assert.ok(app.includes("Un achat d'ebook ou de documents seul ne suffit pas."));
  assert.equal(app.includes("currentUser.paidPurchaseCount"), false);
});
