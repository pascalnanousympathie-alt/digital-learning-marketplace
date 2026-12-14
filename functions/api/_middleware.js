import { candidateConfigSafe, candidateRouteAllowed, candidateSchemaReady, isCandidateHost } from "../_shared/candidate-workspace-mode.js";

function unavailable() {
  return Response.json({error:"Service indisponible dans cet environnement candidat."},{
    status:503,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}
  });
}

export async function onRequest(context) {
  const {env,request}=context;
  // Legacy runtime and existing synthetic QA keep their unchanged behavior.
  if (env?.ACADEMIE_RUNTIME_MODE === undefined) return isCandidateHost(request) ? unavailable() : context.next();
  // Reject unknown modes, inherited provider capabilities, other origins and
  // unapproved routes before any handler or provider request is invoked.
  if (!candidateConfigSafe(env) || !candidateRouteAllowed(request,env)) return unavailable();
  if (!await candidateSchemaReady(env.DB)) return unavailable();
  // The actual D1 UUID must ALSO be verified from deployment metadata.
  return context.next();
}
