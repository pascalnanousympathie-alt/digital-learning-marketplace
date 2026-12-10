# Académie Numérique — Operations Agent (Preview)

## Scope of phase 1

This is a small, deterministic operations agent built as a separate Cloudflare Worker with a SQLite-backed Durable Object. It does **not** replace the Pages application and does not use an LLM or call arbitrary tools.

The first allowlisted task performs read-only HTTP checks against exactly one host:

`https://preview.academie-numerique-preview.pages.dev`

It requests only:

- `GET /api/health`
- `GET /api/config`
- `GET /api/products?limit=1&offset=0`

It stores a sanitized report and the last 25 audit records in Durable Object storage. It does not persist response bodies, product details, identity data, credentials, cookies or secrets.

## Security boundaries

- Worker name explicitly ends in `-preview`.
- `workers_dev = false`; no public `workers.dev` hostname, custom domain, route or cron trigger.
- The intended invocation path is a Cloudflare Pages **Preview-only Service Binding**.
- The Pages-facing API must be added behind the existing Admin authentication/RBAC check before enabling the binding. That integration is a separate step; this Worker must not be exposed as a public endpoint.
- Only the predefined paths, HTTP GET requests and one fixed HTTPS origin are allowed.
- No D1, R2, KV, AI, external wallet, payment or scanner binding is present.
- No arbitrary SQL, shell, browser control, GitHub write, wallet action, moderation decision, KYC approval, payout or Production operation exists.
- Failures are sanitized; response bodies and provider error strings are not copied into the audit history.

## Internal API (Service Binding only)

- `POST /internal/readiness-audit` — run the fixed read-only Preview checks.
- `GET /internal/runs` — retrieve at most 25 sanitized prior records.

These paths are not intended for public HTTP routing. Keep `workers_dev = false` and do not add a route or custom domain.

## Local checks

From the repository root:

```sh
node --check ops-agent/src/index.js
node --check ops-agent/src/readiness-audit.js
node --test ops-agent/tests/*.test.js
python3 ops-agent/scripts/verify-config.py
```

The CI workflow also runs a Wrangler dry-run bundle. It does not deploy any Worker.

## Free-tier constraints

This uses a SQLite-backed Durable Object and makes only three outbound GET requests per audit. Keep its use within the currently documented Workers Free and Durable Objects Free daily quotas. Exceeding Free quotas can cause operations to be rejected; do not enable a Paid plan, paid Containers, auto-recharge or overage billing for this project.

## Not yet activated

No Worker or Durable Object has been deployed from this branch. No Pages Service Binding has been added. The Pages admin route and its RBAC test must be implemented before enabling the Preview binding. Production remains out of scope.
