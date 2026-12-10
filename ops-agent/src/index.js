import { DurableObject } from "cloudflare:workers";
import { runReadinessAudit, PREVIEW_ORIGIN } from "./readiness-audit.js";

const HISTORY_KEY = "readiness-audit-history";
const MAX_HISTORY = 25;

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

export class OperationsAgent extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/readiness-audit") {
      const run = await this.runReadinessAudit();
      return json(run, run.status === "error" ? 503 : 200);
    }

    if (request.method === "GET" && url.pathname === "/runs") {
      const history = await this.ctx.storage.get(HISTORY_KEY);
      return json({
        items: Array.isArray(history) ? history.slice(0, MAX_HISTORY) : []
      });
    }

    return json({ error: "Route interne indisponible." }, 404);
  }

  async runReadinessAudit() {
    if (
      this.env.AGENT_MODE !== "preview" ||
      this.env.APP_PREVIEW_ORIGIN !== PREVIEW_ORIGIN
    ) {
      return {
        id: crypto.randomUUID(),
        checkedAt: new Date().toISOString(),
        status: "error",
        blockers: ["preview_agent_configuration_invalid"]
      };
    }

    const report = await runReadinessAudit({
      origin: this.env.APP_PREVIEW_ORIGIN
    });
    const record = {
      id: crypto.randomUUID(),
      createdAt: report.checkedAt,
      status: report.status,
      report
    };

    try {
      const existing = await this.ctx.storage.get(HISTORY_KEY);
      const history = Array.isArray(existing) ? existing : [];
      await this.ctx.storage.put(HISTORY_KEY, [record, ...history].slice(0, MAX_HISTORY));
      return record;
    } catch {
      // Report failure without exposing Durable Object storage details.
      return {
        id: record.id,
        createdAt: record.createdAt,
        status: "error",
        blockers: ["audit_history_persistence_failed"]
      };
    }
  }
}

export default {
  async fetch(request, env) {
    if (
      env.AGENT_MODE !== "preview" ||
      env.APP_PREVIEW_ORIGIN !== PREVIEW_ORIGIN
    ) {
      return json({ error: "Preview Agent tsy voa-configurer." }, 503);
    }

    const url = new URL(request.url);
    const isAudit = request.method === "POST" && url.pathname === "/internal/readiness-audit";
    const isHistory = request.method === "GET" && url.pathname === "/internal/runs";
    if (!isAudit && !isHistory) {
      return json({ error: "Route interne tsy misy." }, 404);
    }

    if (!env.OPERATIONS_AGENT) {
      return json({ error: "Durable Object binding tsy voa-configurer." }, 503);
    }

    // Only the Pages Preview service binding should call this Worker.
    // Its public workers.dev hostname and custom routes are disabled in wrangler.toml.
    const id = env.OPERATIONS_AGENT.idFromName("preview-singleton");
    const agent = env.OPERATIONS_AGENT.get(id);
    const internalPath = isAudit ? "/readiness-audit" : "/runs";
    return agent.fetch(new Request(`https://operations-agent.internal${internalPath}`, {
      method: isAudit ? "POST" : "GET"
    }));
  }
};
