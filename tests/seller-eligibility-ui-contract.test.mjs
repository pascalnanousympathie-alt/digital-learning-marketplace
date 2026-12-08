import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");

test("seller eligibility UI uses the server's approved-course purchase count", () => {
  assert.match(app, /currentUser\?\.canSubmitFormation/);
  assert.match(app, /currentUser\.eligibleCoursePurchaseCount/);
  assert.match(app, /formation vidéo approuvée achetée/);
  assert.match(app, /Un e-book ou document seul ne suffit pas/);
  assert.match(app, /button\.disabled = !eligible/);
});

test("seller eligibility UI does not infer permission from total paid purchases", () => {
  const eligibilityBlock = app.slice(app.indexOf("function renderEligibility()"), app.indexOf("function renderModeration()"));
  assert.doesNotMatch(eligibilityBlock, /paidPurchaseCount\s*>=?\s*1/);
  assert.doesNotMatch(eligibilityBlock, /Boolean\(currentUser\?\.paidPurchaseCount\)/);
});
