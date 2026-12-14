// Optional CI-only adapter. Existing source-level tests keep their usual path.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const path = process.env.CANDIDATE_PURCHASE_COMPILED_WORKER;
let compiled;
if (path) {
  assert.equal(process.env.CI, "true", "Compiled purchase QA is CI-only");
  compiled = (await import(pathToFileURL(resolve(path)).href)).default;
  assert.equal(typeof compiled?.fetch, "function");
  console.log("Purchase regression tests using compiled Pages router");
}
export function compiledPurchaseHandler(sourceHandler) {
  if (!compiled) return sourceHandler;
  return ({request,env}) => compiled.fetch(request,{
    ...env, ASSETS:{fetch(){throw Error("Unexpected static asset fallback");}}
  },{waitUntil(){},passThroughOnException(){}});
}
