// Local operator preflight. No POST, no deployment, no secret output.
import {ANQA_MODE} from "../functions/_shared/candidate-workspace-mode.js";
import {verifyAnqaShop} from "../functions/_shared/papi.js";
const env={ACADEMIE_RUNTIME_MODE:ANQA_MODE,PAPI_SANDBOX_ONLY:"true",PAPI_SANDBOX_SHOP_CODE:"ANQA",
  PAPI_SANDBOX_API_KEY:process.env.PAPI_SANDBOX_API_KEY,
  PAPI_SANDBOX_SIGNING_SECRET:process.env.PAPI_SANDBOX_SIGNING_SECRET};
try {
  console.log(JSON.stringify(await verifyAnqaShop(env)));
} catch {
  console.error("BLOCKED: ANQA credentials or Sandbox receipt not verified; no checkout performed.");
  process.exitCode=1;
}
