import { authenticateRequest, authErrorResponse } from "../_shared/rbac.js";

export async function onRequestGet({ request, env }) {
  try {
    const user = await authenticateRequest(request, env);
    return Response.json({ user }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
