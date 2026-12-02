# PROJECT_STATUS — Académie Numérique

## Snapshot (2026-12-02)
- GitHub: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace (private).
- Branch: main.
- Verified HEAD before documentation commit: d25a75f852d995879d75acd02c416bc21a8b91a1 — Enforce balanced wallet ledger postings.
- Local path on Android/Termux: ~/learning-marketplace.
- At the pre-documentation check: working tree clean; dist/ is gitignored build output.
- Replit workspace MammothInexperiencedCode returned 404 in Opera; Replit Agent quota issues are the reason this project is maintained independently.

## Implemented prototype
- Static HTML/CSS/JavaScript marketplace UI and local demo data.
- Catalogue/search and product cards.
- Media statistics derived from metadata: video count, document/PDF count, total duration, total bytes.
- Seller submission eligibility helper (at least one completed purchase) and approval visibility helpers.
- Global referral URL helper.
- Commission split helpers for 50/50 and 50/25/25 policies, net of discount with provider fees separate.
- Wallet D1 schema/migrations; last commit adds triggers requiring pending same-currency transactions and balanced debit/credit entries before posting.
- Cloudflare Pages Functions currently include health and public product-read endpoints.
- Real payments, withdrawals, KYC, custody and external-wallet signing are not enabled.

## Verified on 2026-12-02 in Termux
- Git: branch main, HEAD d25a75f before project documentation; working tree was clean before documentation additions.
- JavaScript syntax checks: PASS (public/assets/domain.js, public/assets/app.js, functions/api/health.js, functions/api/products.js).
- npm test: 10 tests, 10 pass, 0 fail, exit 0.
- npm run build: PASS; public/ copied to dist/.
- SQLite in-memory migrations: PASS for 0001_initial_schema.sql and 0002_payments_referrals_audit.sql; 14 tables created; no production database was modified.
- Local preview: http://127.0.0.1:4173/ returned HTTP 200 during verification.
- Public Cloudflare Quick Tunnel: https://dawn-consortium-swing-transactions.trycloudflare.com/ returned HTTP 200 on 2026-12-02 at 07:53 local time. This URL is ephemeral, not a production deployment and has no uptime guarantee.
- These checks do not prove production deployment or full E2E/auth/payment readiness.

## Current runtime and limits
- Local preview process observed at port 4173: python3 -m http.server 4173 --bind 127.0.0.1 --directory public.
- Cloudflare Quick Tunnel process observed running at PID 14870 for the local preview. Keep in mind the URL changes if the tunnel process is restarted.
- Opera DevTools endpoint observed on localhost:9247. noVNC uses Xvnc display :1 (1280x800). Do not restart noVNC or unrelated service processes as a shortcut.
- ChatGPT account was signed in within Opera, but the Projects/Recents sidebar remained in a skeleton/loading state; a fresh ChatGPT tab remained at Loading. Browser clicks did not respond and Opera Browser Connector reported the tab not ready within 10 seconds. No ChatGPT Project has yet been created or populated.

## Important production gaps (must not be hidden)
- Authentication and server-side RBAC not yet implemented.
- Seller submissions/moderation and the wallet UI are local/demo behavior, not a secure persistent workflow.
- Private media storage and signed admin review access are not configured.
- D1 migrations exist and pass in-memory SQLite, but D1 is not yet provisioned/connected as production storage.
- Orders, entitlements, refund/chargeback reversal, and live payment provider integrations need implementation and security tests.
- No real payouts, KYC provider, crypto custody or production payment flows are enabled.
- Build/test pass is not equivalent to production readiness.

## Next engineering steps
1. Review the existing UI and API, then plan persistent auth/RBAC + private storage without introducing paid services.
2. Implement persistent seller moderation and protected media review.
3. Add transaction/order/access workflows and double-entry wallet posting plus refund reversal tests.
4. Add payment adapters in sandbox/test mode only; keep live settlement disabled.
5. Re-run targeted tests/build, review security and document actual evidence before any production proposal.

## ChatGPT Project setup — 2026-12-02
- Created the dedicated ChatGPT Project named Académie Numérique; it appears in the Projects sidebar.
- Project instructions were populated from CHATGPT_PROJECT_INSTRUCTIONS.md, saved, and verified by closing/reopening Project settings: 5,482 characters persisted and the repository reference remained present.
- PROJECT_STATUS.md was uploaded and is visible in the Project's Sources tab.
- Project memory setting remains Default (shared memory), not Project-only.
- No starter chat was successfully submitted inside the Project; the draft composer remained unsent. The Project itself, instructions and status source are in place.

## Latest verified engineering update — 2026-12-02
- Work was continued after reconnecting the Android/Termux device to Desktop Commander account Pascal (`nhmireille@gmail.com`); the Nanou account was logged out. The device is online under Pascal.
- Fixed SQL product search wildcard handling: `LIKE` patterns now explicitly use `ESCAPE '\\'`, and the helper escapes literal backslash, `%`, and `_` characters.
- Fixed demo moderation consistency: approving or rejecting a product also propagates the matching review status to its media metadata; the helper validates statuses and does not mutate the input array.
- Regression tests added for both fixes.
- Latest full verification: JavaScript syntax PASS; 12/12 Node tests PASS (0 failures, 0 cancellations); `npm run build` PASS; both SQL migrations PASS in a fresh in-memory SQLite DB (15 tables); SQL `LIKE ... ESCAPE` assertions PASS for literal `%`, `_`, and backslash; `git diff --check` PASS; local Preview HTTP 200; public Quick Tunnel HTTP 200.
- These are prototype checks only. Authentication/RBAC, persistent seller submission/moderation, private R2 media storage, real order entitlements, payment webhooks/providers, refund reversals and controlled withdrawals remain unimplemented or unconfigured.
