import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../_shared/rbac.js";
import {
  callProvider,
  providerOrder,
  reserveProviderAttempt
} from "../../_shared/ai-router.js";

const MAX_BODY_BYTES = 24 * 1024;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 12000;
const MAX_TOTAL_CHARS = 20000;
const TASKS = new Set(["reasoning", "coding", "quick", "review"]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    }
  });
}

function validatePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  if (!TASKS.has(body.task) || !Array.isArray(body.messages) ||
      body.messages.length < 1 || body.messages.length > MAX_MESSAGES) return null;

  let total = 0;
  const messages = [];
  for (const item of body.messages) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        !["user", "assistant"].includes(item.role) ||
        typeof item.content !== "string" ||
        !item.content.trim() ||
        item.content.length > MAX_MESSAGE_CHARS) return null;
    total += item.content.length;
    if (total > MAX_TOTAL_CHARS) return null;
    messages.push({ role: item.role, content: item.content });
  }
  if (messages[messages.length - 1].role !== "user") return null;
  return { task: body.task, messages };
}

export async function onRequestPost({ request, env }) {
  let admin;
  try {
    admin = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    return json({ error: "Service IA indisponible: base de données non configurée." }, 503);
  }
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "Content-Type application/json requis." }, 415);
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null &&
      (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_BODY_BYTES)) {
    return json({ error: "Requête trop volumineuse ou Content-Length invalide." }, 413);
  }

  let rawBody;
  let body;
  try {
    rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return json({ error: "Requête trop volumineuse." }, 413);
    }
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: "Corps JSON invalide." }, 400);
  }

  const input = validatePayload(body);
  if (!input) return json({
    error: "Paramètres invalides: tâche ou messages non conformes."
  }, 400);

  const providers = providerOrder(input.task, env);
  if (providers.length === 0) {
    return json({
      error: "Aucun fournisseur gratuit activé. Configurez les secrets serveur et les bindings requis."
    }, 503);
  }

  const attempted = [];
  for (const provider of providers) {
    const model = provider === "groq"
      ? ({ reasoning: "openai/gpt-oss-120b", coding: "qwen/qwen3.8-27b",
          quick: "openai/gpt-oss-20b", review: "openai/gpt-oss-120b" })[input.task]
      : provider === "gemini" ? "gemini-3.5-flash-lite" : "@cf/qwen/qwen3.8-27b";

    let reserved;
    try {
      reserved = await reserveProviderAttempt(env.DB, admin.id, provider, input.task, model);
    } catch {
      return json({ error: "Contrôle de quota indisponible; aucune requête IA envoyée." }, 503);
    }
    if (!reserved) {
      attempted.push({ provider, status: "daily_limit" });
      continue;
    }

    try {
      const result = await callProvider(env, provider, input.task, input.messages);
      return json({
        ok: true,
        task: input.task,
        provider,
        model: result.model,
        fallback: attempted.length > 0,
        attemptedProviders: attempted,
        text: result.text,
        usage: result.usage
      });
    } catch {
      attempted.push({ provider, status: "unavailable" });
    }
  }

  return json({
    error: "Tsy nisy mpamaly AI afaka namita ny fangatahana. Tsy nisy provider afaka namaly.",
    attemptedProviders: attempted
  }, 503);
}
