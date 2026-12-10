# Académie Numérique — Operations Agent (Preview)

## Scope of phase 1

This is a small, deterministic operations agent built as a separate Cloudflare Worker with a SQLite-backed Durable Object. It does **not** replace the Pages application and does not use an LLM or call arbitrary tools.

The first allowlisted task performs read-only HTTP checks against exactly one active scanner Preview branch alias:

`https://scan-mainline-preview.academie-numerique-preview.pages.dev`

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

- Dedicated Worker `academie-numerique-ops-agent-preview` is deployed; Cloudflare confirms the SQLite Durable Object `OperationsAgent` and `workers.dev=false`.
- The Pages Preview project has the `OPERATIONS_AGENT` service binding in Preview configuration only. Deployment `c3d819bb-7c0c-43ec-bfbe-60637211a6ab` for commit `33a77fb87df45012d3dd4274e55254f4979ef72b` completed all five stages successfully; alias: `https://feat-ops-agent-preview-integ.academie-numerique-preview.pages.dev`.
- The binding and Worker are not configured in Production. No public Worker route, custom domain, or cron trigger is enabled.
- Authenticated Admin HTTP/browser E2E remains unverified; the existing Google sign-in and Turnstile flow must succeed before testing the Admin panel.

No Production Worker, Production Pages settings, D1 data, payments, wallet balances, seller billing or withdrawal settings were changed.

## Autonomous Preview operations cycle — phase 2

The scheduled GitHub Actions workflow `.github/workflows/operations-agent.yml` runs twice daily on `main` and can also be started manually. It runs the regression suite and build, then executes `scripts/operations-agent.mjs` against the one canonical Preview origin.

The deterministic cycle:
- Runs a lightweight HTTP end-to-end smoke: `GET /` must return HTML 200, while unauthenticated `GET /api/me` and `GET /api/admin/moderation` must return 401. This validates the public entry point and anonymous authentication boundary; it is not a logged-in browser E2E.
- Reads only `GET /api/health`, `GET /api/config`, `GET /api/products?limit=1&offset=0`.
- Reads aggregate scanner counts through `GET /api/internal/media-scan-status`; the endpoint returns counts only, never job IDs, media IDs, object keys or seller data.
- Calls `POST /api/internal/media-scan-status` only to expire pending/running scan jobs whose lease has already expired, clear the corresponding expired inspection leases, and append an audit record. It does not delete media, change review status, publish products or create retries.
- Dispatches the existing private scanner workflow only when there is a pending job, no scanner run is already queued/in progress, all dedicated scanner secrets exist, and all six governance variables are exactly `true`: `PRIVATE_MEDIA_SCAN_ENABLED`, `PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED`, `PRIVATE_MEDIA_SCAN_CONSENT_APPROVED`, `PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED`, `PRIVATE_MEDIA_SCAN_OWNER_APPROVED`, `PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED`.
- The scanner claim script independently rechecks the same three gates before it claims a job. The scanner workflow itself is also gated, so manual dispatch cannot bypass them.

### Required configuration

Create a dedicated random `MEDIA_SCAN_STATUS_SECRET` (at least 32 characters) and store the same value as:
- Cloudflare Pages Preview secret `MEDIA_SCAN_STATUS_SECRET`.
- GitHub Actions repository secret `MEDIA_SCAN_STATUS_SECRET`.

Do not reuse the runner or callback secret. The Preview status/recovery route also requires the existing Preview-only `OPERATIONS_AGENT` service binding, so it fails closed in Production.

The existing scanner secrets remain required:
`MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET`, `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, `B2_READONLY_BUCKET_NAME`.

All six governance variables must remain unset/false until the privacy notice and seller consent are in force, per-file consent is enforced, GitHub-hosted runner processor review is complete, and the owner explicitly approves processing. This Agent never performs OAuth consent, bypasses Turnstile/CAPTCHA, retrieves passwords/OTPs, or opens Production. It uses no browser session and no arbitrary shell commands.

### Recovery limits

Recovery is intentionally narrow and idempotent: only already-expired queue jobs/leases are reconciled. A new scan retry still requires a separate Admin action; a clean scan never publishes a product. Failed or infected media stays private/pending for moderation. No paid plan, paid runner, overage, auto-recharge or Production deployment is permitted.


## Central private-media scan policy manifest

- Single source of policy metadata and governance drafts: `config/private-media-scan-policy.js`.
- Authenticated Pages Preview API: `GET /api/internal/media-scan-readiness`; it returns the manifest, B2 target/scope, draft privacy notice, draft seller consent, processor-review checklist, owner-approval requirements, evidence references and machine-readable blockers.
- The endpoint requires `Authorization: Bearer MEDIA_SCAN_STATUS_SECRET` and the Preview-only `OPERATIONS_AGENT` binding. It returns no secret values and uses `Cache-Control: no-store`.
- The Operations Agent reads this API before it reads the scanner queue. It rejects a changed bucket, prefix, permission set or policy identity.
- The private scanner workflow and claim script independently enforce the same governance gates. Manual workflow dispatch cannot bypass them.
- Current policy is deliberately `draft_pending_approvals`. Seller consent is not yet persisted/enforced per file; therefore readiness remains blocked and no scanner dispatch is eligible. The privacy/consent text is a draft and must be completed and approved before publication.


## 10 Dec 2026 — current privacy gate state

- Per-file seller consent is now persisted in D1 by the upload API and checked by scan-job database triggers and the claim endpoint.
- The notice and consent text remain draft versions. The GitHub processor review and Madagascar cross-border transfer review are not approved; see `docs/PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md`.
- The claim endpoint requires the central policy and every governance record to be approved, six environment approvals, evidence references and the exact Preview B2 scope. It returns 503 while any prerequisite is missing.
- No scan is dispatched while the policy is draft. Do not change approval variables merely to make the agent green.


### Production scanner limitation

The GitHub Actions scanner workflow is not approved for production seller uploads under the current public GitHub Additional Product Terms, which restrict Actions to development and testing. The central policy marks processor review as `blocked`; do not dispatch scans of real seller files unless GitHub confirms this use in writing or a permitted alternative processor is implemented.
