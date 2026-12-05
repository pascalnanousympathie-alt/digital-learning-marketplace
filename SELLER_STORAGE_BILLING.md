# Seller storage billing (Preview-ready code; not deployed)

## Policy
- For sellers already active when the policy migration is applied, the one-calendar-month free period starts at policy activation (no retroactive charge). For new sellers, the first approved listing starts that free period.
- Storage is measured in decimal bytes: 1 MB = 1,000,000 bytes and 1 GB = 1,000,000,000 bytes.
- Up to and including 100,000,000 bytes is free. Above that threshold, the fee is $0.10 per decimal GB per month, prorated against the full stored size (not only the excess over 100 MB).
- USD amounts are snapshotted in micro-dollars. MGA conversion uses the official weekly USD/MGA average published by the Malagasy Customs Directorate from rates supplied by BFM. The invoice stores the rate, publication date, source label and URL. MGA is rounded up to the next whole Ariary.
- The worker attempts automatic debit from the seller's active MGA wallet. An insufficient balance leaves the invoice unpaid; it is retried daily.
- While any invoice is unpaid, or a billing period is due but its invoice has not yet been generated, the seller's share on new sales is credited to the admin. The affiliate's share is unchanged. Sales, checkout, downloads and buyer access are not blocked. Commissions already credited to the admin are never clawed back.
- Invoice snapshots and wallet ledger entries are immutable/auditable; invoice and wallet transaction identifiers are idempotent.

## Seller invoice history API
Authenticated sellers can read their own storage snapshot and the latest 50 invoices, including the locked USD/MGA rate and settlement timestamps, at `GET /api/me/storage-invoices`. The endpoint scopes every query to the authenticated user.

## Official exchange-rate source
The worker reads https://www.douanes.gov.mg/cours-de-change/. The official page states that its weekly rate is calculated from the average rates supplied by Banque Centrale de Madagascar during the preceding week. The worker rejects a missing, malformed, future-dated or older-than-14-days publication. It does not silently fall back to a commercial converter or a manually invented rate.

## Cloudflare scheduled Worker setup (separate from Pages)
This repository adds the Worker source at `workers/seller-storage-billing/index.js`. It is deliberately not deployed by this change. After the code is reviewed and merged, create a separate Worker with:
- entry point: `workers/seller-storage-billing/index.js`
- D1 binding name: `DB`, pointing to the intended database (Preview first; do not point it at Production before explicit approval)
- Cron trigger: `0 2 * * *` (daily at 02:00 UTC)

A Wrangler configuration for the selected environment must define that D1 binding and the cron trigger. Do not reuse a Preview database ID for Production. Apply migration `0009_seller_storage_billing.sql` to the same environment before enabling the cron trigger.

## Operational checks before enabling
1. Verify the migration against a disposable D1 database.
2. Run the repository test suite and build.
3. Run one scheduled invocation against Preview with seeded sellers and test wallets.
4. Verify one-month-free behavior, invoice snapshots, one debit per invoice, insufficient-balance retry, and commission diversion/resumption.
5. Only then configure Production, after explicit approval.
