import {WorkflowEntrypoint} from "cloudflare:workers";
import {denyHttp,runManagedVerification} from "./workflow-check.js";

export class ANQAVerificationWorkflow extends WorkflowEntrypoint {
  async run(event, step) {
    return runManagedVerification(event, step, this.env);
  }
}

// No HTTP invocation, including from another Worker or a misconfigured route.
export default { fetch: denyHttp };
