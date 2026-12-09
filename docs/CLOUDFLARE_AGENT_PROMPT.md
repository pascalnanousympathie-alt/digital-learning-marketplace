# Cloudflare Agent task — Académie Numérique Preview audit and unblock plan

You are working ONLY on the existing private GitHub repository:
`pascalnanousympathie-alt/digital-learning-marketplace`

Project scope: the French-first digital-learning marketplace. Do not access or modify LudoMada, Nanou Browser, Mada Commander, Nanoumada, PC-Free, or any other project/account/resource.

## Verified starting point (9 December 2026)

- GitHub default branch: `main`, current verified SHA: `b868bcf65c4a38444868903cd7c9652dcf7b56ab`.
- Latest main CI run #1720 (`48371189320`): 322/322 tests pass, 0 failures; SQLite migrations/financial invariants, browser JS syntax and build pass.
- Cloudflare Pages project: `academie-numerique-preview`, linked to this repo; Preview deployments enabled, `production_deployments_enabled=false`.
- **Existing Production-labelled deployment found:** ID `da1f1528-f708-46ba-a963-1b88ab4c613f`, URL `https://da1f1528.academie-numerique-preview.pages.dev`, `environment=production`, created ad_hoc on 2026-12-08 from main commit `3dba2b9d137fa176200b96386d9702408f7da067`. Read-only GET results: homepage 200; health 200 but DB and storage not configured; products 503 because D1 binding `DB` is absent; auth/moderation/wallet 503 because auth is not configured. The setting `production_deployments_enabled=false` prevents automatic new deploys but does not remove this existing deployment. It is not production-ready. Do not delete, modify, reconfigure, replace or redeploy it; only report findings and ask the owner for a separate explicit decision.
- Latest Preview URL: `https://62e5b883.academie-numerique-preview.pages.dev`.
- Preview smoke from Termux: homepage 200; `/api/health` 200 with D1 configured, B2 storage configured, scanner and dispatch not configured, payments disabled; `/api/products` 200 with an empty catalogue; unauthenticated `/api/me`, `/api/admin/moderation`, `/api/me/wallet` return 401.
- D1 Preview database `digital-learning-marketplace-preview`: 19 migrations through 0019; 2 users (KYC not_started), one rejected product and one rejected media record; zero inspections, scanner jobs, multipart uploads, purchases, Papi attempts, wallet transactions or withdrawals.
- Current Pages Preview metadata has D1 binding `DB` and Workers AI `AI`, but no Service Binding, R2 binding, KV binding, or scanner-specific B2 read-only credential. Existing secret values must never be read or displayed.
- PR #121, #122, #125 and #134 are merged. The only open PR is #5, a Draft seller-storage billing proposal; do not activate it.

## Mission

Perform a careful, evidence-led audit of the existing Preview and report concrete work that can safely be completed without paid services or owner-only credentials. Prefer direct Cloudflare APIs and existing configuration over speculative UI steps.

### 1. Verify current environment and deployment
- Re-read the Pages project, source connection, Preview deployment list and exact latest deployment stages.
- Inspect the existing Production-labelled ad_hoc deployment above using GET/read-only requests only. Confirm whether it is stale, its exact health status and which bindings are missing. Do not modify/delete it, enable production deployments, add Production bindings/secrets, change DNS or redeploy. Report it as a distinct historical Production deployment, not a Preview deployment.
- Confirm `production_deployments_enabled=false`; do not change it.
- Verify that the latest Preview actually serves the expected current application. Report exact HTTP codes for `/`, `/api/health`, `/api/products`, and unauthenticated protected routes.
- Check the Preview configuration by variable/binding names and types only. Do not reveal values of secrets, tokens, cookies, account credentials or API keys.
- Compare actual Preview binding state with `wrangler.toml`, current Pages Functions usage and the D1 migration state. Report mismatches without guessing.

### 2. Investigate the private media scanner — zero additional cost only
- Determine whether there is an existing private, user-controlled, genuinely free and durable host for ClamAV + FFprobe that can process the complete allowed file size (up to 2 GiB), securely reach the private B2 bucket, and return the existing HMAC callback contract.
- Evaluate actual CPU, memory, disk, runtime, network ingress, persistence, quotas, bandwidth and sleep/expiry limitations. Do not equate a free trial, temporary credit, free CI minutes, Workers Service Binding or public antivirus endpoint with a durable private scanner.
- Do not use Cloudflare Containers if it requires a paid plan. Do not create or activate a billable resource, credit card requirement, subscription, paid add-on or auto-recharge.
- Never send private seller objects to GitHub-hosted runners, public virus scanners, public buckets or unapproved third parties. Do not use production files as test fixtures.
- Do not create or rotate B2 keys. Specify the exact least-privilege B2 permission scope needed for a dedicated scanner key (`listFiles/readFiles`, restricted to the required private bucket/prefix) and leave key creation to the owner through the secure provider UI.
- Only propose/implement the Service Binding `MEDIA_SCAN_DISPATCH` after a private free host and its isolation/security model are proven. If no such host exists, report **BLOCKED — no qualifying zero-cost private scanner host**, keep scan dispatch absent and preserve fail-closed approval gates. Do not fabricate a clean scan result.

### 3. Authentication and Turnstile
- Verify Google OIDC/Turnstile configuration metadata and relevant endpoint behavior without attempting to bypass identity, MFA, consent or human challenges.
- Do not use, extract, copy, log or request passwords, OTPs, cookies, ID tokens or secret values.
- Owner-only OAuth consent and Turnstile interactions must be left for the owner. Provide the exact screen/step needed, then continue independent read-only checks.
- Confirm expected anonymous 401 responses and role enforcement from code/tests. Do not promote any account role.

### 4. Papi Sandbox and financial flows
- Verify whether a dedicated Papi Sandbox app and Preview-only configuration exist by checking names/types only. No credentials are present in the verified starting point.
- Do not request secrets in chat, read secret values, use a Production merchant account, initiate real checkout, transfer funds or trigger refunds.
- Do not enable BNB, live payments, wallet transfers, withdrawals or payouts.
- If the Sandbox credentials are absent, report the required variable names and leave entry to the owner in the secure Cloudflare dashboard. Do not invent configuration or transaction evidence.

### 5. Withdrawals and compliance
- Verify current code gates for seller eligibility, KYC, risk review, daily limits, admin holds/rejections and disabled payout.
- Do not change KYC statuses, daily limits, role assignments, payout permissions or compliance decisions. Identify the exact remaining policy/provider inputs needed.

### 6. Safe implementation and evidence
- You may make small, non-destructive Preview-only fixes if the root cause is proven and the fix does not require a paid service, new secret, owner consent, production change or external disclosure.
- Before any code edit, inspect branch/HEAD/status and read the current README, PROJECT_STATUS, project instructions and runbook. Never reset, clean, stash, rebase, force-push or overwrite dirty work.
- Use a dedicated branch from the latest verified `main`; add targeted regression tests; run the project's full test suite, SQLite financial/migration checks, browser JS syntax check and build. Read the actual first failing step and logs.
- Re-read every edited file and verify the exact commit and CI SHA. Open a PR; do not merge unless separately approved for that specific PR.
- Do not deploy Production, change DNS, enable billing, activate paid plans, change Production secrets, or migrate Production data.

## Required report

Return a concise but complete report with:
1. Current Git HEAD, open PRs, exact CI run/SHA/result.
2. Cloudflare project/deployment ID, URL, exact stages, safe binding/variable metadata and HTTP/UX results.
3. D1 migration list, row counts and `changed_db/rows_written` evidence from read-only queries.
4. Scanner feasibility comparison with citations/official quota and price pages, including a firm free/private feasibility conclusion.
5. Auth, Papi Sandbox and withdrawal gate states.
6. Any files/commits/PRs changed, exact tests run and their actual outputs.
7. Each unresolved item labelled **BLOCKED**, the root cause, and the one exact owner/provider action required.

The application must remain fail-closed. A passing unit-test suite or successful Cloudflare build is not evidence of real malware scanning, authenticated E2E, external payment settlement, or production readiness.