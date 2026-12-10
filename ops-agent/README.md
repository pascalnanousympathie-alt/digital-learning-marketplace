# Académie Numérique — Operations Agent (Preview)

## Scope of phase 1

This is a small, deterministic operations agent built as a separate Cloudflare Worker with a SQLite-backed Durable Object. It does **not** replace the Pages application and does not use an LLM or call arbitrary tools.

The first allowlisted task performs read-only HTTP checks against exactly one active scanner Preview branch alias:

`https://feat-github-actions-private.academie-numerique-preview.pages.dev`

It requests only:

- `GET /api/health`
- `GET /api/config`
- `GET /api/products?limit=1&offset=0`

It stores a sanitized report and the last 25 audit records in Durable Object storage. It does not persist response bodies, product details, identity data, credentials, cookies or secrets.

## Security boundaries

- Worker name explicitly ends in `-preview`.
- `workers_dev = false`; no public `workers.dev` hostname, custom domain, route or cron trigger.
- The Pages Service Binding `OPERATIONS_AGENT` is configured under `env.preview` only.
- `GET /api/admin/operations` reads audit history; `POST /api/admin/operations` triggers the fixed audit.
- Both routes use the marketplace's existing Google identity verification and Admin-only D1 RBAC. No caller-supplied URL, path, task, method or body is accepted.
- Only the predefined paths, HTTP GET requests and one fixed HTTPS origin are allowed by the Worker.
- No D1, R2, KV, AI, payment, external wallet or scanner binding exists in the Agent Worker. The marketplace health endpoint reports scanner readiness through `mediaScanDispatch`; `github-actions-queue` is the expected valid mode, so no `MEDIA_SCAN_DISPATCH` Service Binding is required. The readiness report also states that GitHub Actions B2 secrets/preflight are not observable from Pages health; `reachable` does not mean a real scan has passed.
- No arbitrary SQL, shell, browser control, GitHub write, wallet action, moderation decision, KYC approval, payout or Production operation exists.
- Failures are sanitized; response bodies and provider error strings are not copied into the audit history.

## Internal API (Service Binding only)

- `POST /internal/readiness-audit` — run the fixed read-only Preview checks.
- `GET /internal/runs` — retrieve at most 25 sanitized prior records.

These paths are not intended for public HTTP routing. Keep `workers_dev = false` and do not add a route or custom domain.

## Admin UI and API (Pages Preview only)

The Moderation page displays an Admin-only Operations Agent panel with two manual actions: load the last 25 audit records, or trigger a read-only Preview audit. It never starts an audit automatically on page load.

- `GET /api/admin/operations`
- `POST /api/admin/operations` with an empty body only

The Page Function checks the Google ID token and then verifies the user's role in D1. Admin is required. Unauthorized requests fail before the Service Binding is called. The Service Binding is private; the Agent has no public workers.dev hostname.

## Local checks

From the repository root:

```sh
node --check ops-agent/src/index.js
node --check ops-agent/src/readiness-audit.js
node --check functions/api/admin/operations.js
node --test ops-agent/tests/*.test.js
node --test tests/admin-operations.test.mjs
python3 ops-agent/scripts/verify-config.py
```

CI also runs the root application suite, SQLite invariants, build, plus a Wrangler dry-run bundle. It does not deploy the Worker.

## Free-tier constraints

This uses a SQLite-backed Durable Object and makes only three outbound GET requests per audit. Keep its use within currently documented Workers Free and Durable Objects Free daily quotas. Exceeding Free quotas can cause operations to be rejected; do not enable a Paid plan, paid Containers, auto-recharge or overage billing for this project.

## Deployment state — 10 December 2026

- Dedicated Worker `academie-numerique-ops-agent-preview` is deployed and has a SQLite Durable Object namespace binding for `OperationsAgent`.
- Cloudflare confirms both `workers.dev` and Worker preview subdomains are disabled. No public custom route or cron trigger was added.
- Pages Preview deployment for commit `02e9d9cc29b988a0de7d8b33e97edab6329fab52` completed successfully. The Cloudflare Pages project configuration confirms the `OPERATIONS_AGENT` Service Binding points to this dedicated Worker under Preview, alongside the existing `DB` and `AI` bindings.
- The Admin-only route and Moderation-page panel are included in that Preview deployment. GitHub tests/build and the Agent dry-run CI are green. A direct HTTP/browser end-to-end request to the Preview route has not yet been independently completed in this session; owner login and Admin authorization remain required for the authenticated UI test.

No Production Worker, Production Pages settings, D1 data, payments, wallet balances, seller billing or withdrawal settings were changed.
