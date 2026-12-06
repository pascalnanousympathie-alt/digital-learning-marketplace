# PROJECT_STATUS — Académie Numérique

## Snapshot (2026-12-06 — current)

- GitHub repository: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace (PRIVATE; visibility rechecked after authorized change); default branch main, last verified main HEAD 6b49e1f20dba1070f97421cb8a8d8d655b1680c7 (unchanged).
- Active implementation branch: feat/admin-first-formation-bootstrap; HEAD 86589233b71cb28dd692e4ba2602fd4c4e0726cd; PR #6 OPEN/Draft/mergeable after syncing PR #5 base 36a86ae01d5b414df1c5fa0fc3a7487da354b8e8. PRs #2–#6 remain open; #2 is ready-for-review and #3–#6 remain Draft.
- PR #6 contains the D1-admin bootstrap path: only the role loaded from D1 can bypass the paid-purchase rule, and every new product is written as `pending` with an audit event.
- Cloudflare Pages project `academie-numerique-preview` exists and is connected to this GitHub repository. The `main` branch is configured as Production, but automatic Production deployments are disabled; branch previews are enabled.
- Preview-only Pages configuration includes D1 binding DB, Google Web Client ID, B2_BUCKET and B2_S3_ENDPOINT plain-text variables, plus B2_KEY_ID and B2_APPLICATION_KEY secrets. Only names/types were inspected; secret values were not read. Controlled Preview multipart create/part/abort passed; complete/get/admin-review/buyer-download remain unverified.
- D1 Preview database `digital-learning-marketplace-preview` (UUID `8ff2703d-da67-41ff-8b3d-a933c74fe809`) has migrations `0001` through `0009` applied in order. A fresh `PRAGMA foreign_key_check` returned no violations.
- Current D1 counts after cleanup of the temporary Preview upload test: 2 users (1 admin, 1 member), 0 products, 0 media assets, 0 multipart uploads, 0 purchases, 0 commission entries, 0 wallet transactions/entries, 0 seller storage accounts and 0 seller storage invoices. Foreign-key check returned no violations.
- Unauthenticated Preview routes `/api/health`, `/api/config`, and `/api/products` returned HTTP 200. Protected routes return HTTP 401 without a bearer token, as expected; the authenticated Preview app session successfully loaded `/api/admin/moderation` with HTTP 200.
- Latest verified PR #6 CI on commit 86589233b71cb28dd692e4ba2602fd4c4e0726cd: GitHub Actions runs 47639654315 and 47639658736 succeeded. Local full suite 132/132 PASS; npm run build PASS; JS syntax PASS; verify-purchase-reversal-schema.py PASS; verify-seller-storage-schema.py PASS; git diff --check PASS. PR #5 CI runs 47639032111 and 47639036573 also succeeded on 36a86ae.
- Latest successful Pages Preview deployment for PR #6 commit 86589233: deployment 9523e7df-3edf-43c7-81c0-9fc752493914; unique URL https://9523e7df.academie-numerique-preview.pages.dev; stable branch alias https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev.
- BNB checkout remains fail-closed: `BSC_CHECKOUT_ENABLED=false`. No live payment, wallet transfer, external refund, Production deployment, or merge has been performed.
- Local Git state was inspected without reset/clean/stash/rebase/pull. work/commission-ledger-bsc at 1863d565 and work/commission-ledger-integration at e1306d5 remain clean. A separate PR #6 sync worktree is clean at 86589233 (detached HEAD for the pushed PR branch).

## Implemented prototype
- Static HTML/CSS/JavaScript marketplace UI and local demo data.
- Catalogue/search and product cards.
- Media statistics derived from metadata: video count, document/PDF count, total duration, total bytes.
- Seller submission eligibility helper (at least one completed purchase) and approval visibility helpers.
- Global referral URL helper.
- Commission split helpers for 50/50 and 50/25/25 policies, net of discount with provider fees separate.
- Wallet D1 schema/migrations; last commit adds triggers requiring pending same-currency transactions and balanced debit/credit entries before posting.
- Cloudflare Pages Functions include health, public product-read, Google-authenticated member, paid-purchase-gated seller submission and reviewer-only moderation endpoints with invalid-body and refusal-reason validation (Preview bindings configured; Production remains unconfigured and disabled).
- Real payments, withdrawals, KYC, custody and external-wallet signing are not enabled.

## Verified on 2026-12-02 in Termux
- Git: branch main, HEAD d25a75f before project documentation; working tree was clean before documentation additions.
- Historical Termux checks below are an early prototype baseline, not the current test count. Latest GitHub Actions evidence is recorded in the final checkpoint below.
- npm run build: PASS; public/ copied to dist/.
- SQLite in-memory migrations: PASS for 0001_initial_schema.sql and 0002_payments_referrals_audit.sql; 14 tables created; no production database was modified.
- Local preview: http://127.0.0.1:4173/ returned HTTP 200 during verification.
- Public Cloudflare Quick Tunnel: https://dawn-consortium-swing-transactions.trycloudflare.com/ returned HTTP 200 on 2026-12-02 at 07:53 local time. This URL is ephemeral, not a production deployment and has no uptime guarantee.
- These checks do not prove production deployment or full E2E/auth/payment readiness.

## Current runtime and limits
- Local preview process observed at port 4173: python3 -m http.server 4173 --bind 127.0.0.1 --directory public.
- Cloudflare Quick Tunnel process observed running at PID 14870 for the local preview. Keep in mind the URL changes if the tunnel process is restarted.
- Opera DevTools endpoint observed on localhost:9247. noVNC uses Xvnc display :1 (1280x800). Do not restart noVNC or unrelated service processes as a shortcut.
- ChatGPT account was signed in within Opera, but the Projects/Recents sidebar remained in a skeleton/loading state; a fresh ChatGPT tab remained at Loading. Browser clicks did not respond and Opera Browser Connector reported the tab not ready within 10 seconds. This runtime snapshot predates the dedicated ChatGPT Project setup; see the verified setup section below.

## Current remaining production gaps

- Google admin sign-in has now succeeded in Preview using the stable branch alias. The seller UI reports `Administrateur — première formation autorisée`, the submit control is enabled, and the authenticated moderation API returns HTTP 200. No first formation has been submitted yet; when submitted it must remain `pending` until reviewed and approved.
- Non-admin sellers still need at least one paid purchase. Since BNB checkout is intentionally disabled, this eligibility path cannot be completed by a real member purchase yet.
- Preview B2 multipart initiate, one-part upload and abort were exercised through the authenticated app: HTTP 200 for create, PUT part and DELETE abort. The temporary product was deleted; D1 confirms no product/media/multipart rows remain. Multipart completion, completed-object GET, moderation stream and buyer download remain unverified.
- Malware/content inspection and automated cleanup of abandoned multipart uploads remain outstanding before accepting untrusted customer files at scale.
- The Preview Google sign-in flow was exercised through the branch alias and returned `Connexion réussie`; the app shows `CONNECTÉ`, admin eligibility, and a successful authenticated moderation request. The unique deployment URL returned Google `origin_mismatch`, so use the stable branch alias. The bearer ID token remains in page memory and must not be extracted or shared.
- There is a separate Workers Builds configuration for the same repository whose deploy command targets a Worker even though the primary application is Pages. Its previous build failed with a missing Worker entry point. This does not block the verified Pages Preview deployment; do not confuse the two pipelines or deploy a Worker as a workaround.
- Keep Production deployments disabled, `BSC_CHECKOUT_ENABLED=false`, and all payment/withdrawal/wallet-transfer operations off until separately reviewed and authorized.

## Next engineering steps

1. Use the Preview Google sign-in with the existing D1 admin account. Confirm `/api/me` returns the D1-backed admin role and the UI enables the first-formation form.
2. Submit the first formation from the admin account. Verify D1 creates a `pending` product and an `admin_bootstrap_product_created` audit event; do not bypass moderation.
3. Review the submission and its private files in the moderation UI. Approve only after checking title, category, content type and file integrity.
4. Run a controlled Preview-only B2 multipart upload/read/abort test with a harmless test file, verifying that no public object URL or private object key is exposed.
5. Implement file-content inspection and safe cleanup for abandoned multipart sessions, with regression tests.
6. Revisit the separate Workers Builds configuration as a distinct task; keep Pages as the intended deployment path and Production untouched.

## ChatGPT Project setup — 2026-12-02
- Created the dedicated ChatGPT Project named Académie Numérique; it appears in the Projects sidebar.
- Project instructions were populated from CHATGPT_PROJECT_INSTRUCTIONS.md, saved, and verified by closing/reopening Project settings: 5,482 characters persisted and the repository reference remained present.
- PROJECT_STATUS.md was uploaded and is visible in the Project's Sources tab.
- Project memory setting remains Default (shared memory), not Project-only.
- No starter chat was successfully submitted inside the Project; the draft composer remained unsent. The Project itself, instructions and status source are in place.

## Earlier prototype verification baseline — 2026-12-02
- Work was continued after reconnecting the Android/Termux device to Desktop Commander account Pascal (`nhmireille@gmail.com`); the Nanou account was logged out. The device is online under Pascal.
- Fixed SQL product search wildcard handling: `LIKE` patterns now explicitly use `ESCAPE '\\'`, and the helper escapes literal backslash, `%`, and `_` characters.
- Fixed demo moderation consistency: approving or rejecting a product also propagates the matching review status to its media metadata; the helper validates statuses and does not mutate the input array.
- Regression tests added for both fixes.
- Latest full verification: JavaScript syntax PASS; 12/12 Node tests PASS (0 failures, 0 cancellations); `npm run build` PASS; both SQL migrations PASS in a fresh in-memory SQLite DB (15 tables); SQL `LIKE ... ESCAPE` assertions PASS for literal `%`, `_`, and backslash; `git diff --check` PASS; local Preview HTTP 200; public Quick Tunnel HTTP 200.
- These are prototype checks only. Google OIDC and D1-backed seller/moderation APIs have since been added below, but browser login, Cloudflare bindings, private R2 media, order entitlements, payment webhooks/providers, refund reversals and controlled withdrawals remain unimplemented or unconfigured.

## Backend authentication and seller/moderation increment — 2026-12-02

- Added Google OpenID Connect ID-token verification: RS256 signature, Google issuer, configured audience, signing-key ID lookup, expiry/issued-at checks and verified-email requirement. Google signing keys are cached according to the provider cache-control header.
- GET /api/me provisions a first-time D1 account with role member; returning accounts keep their database role. Token claims never assign admin/moderator privileges.
- POST /api/products requires a verified identity and at least one paid purchase, validates server-side fields, persists a pending product and writes its audit event in one D1 batch.
- GET /api/admin/moderation is limited to moderator/admin, returns pending-product and media metadata without private object keys. POST /api/admin/moderation updates product/media states and writes a moderation event in one D1 batch; refusal requires a reason.
- Targeted regression coverage includes valid/invalid Google tokens, role-spoofing denial, reviewer-only queue access and paid-purchase seller eligibility.
- Latest full checks after adding seller-submission and moderation-action regression coverage: 30/30 Node tests PASS; JavaScript syntax PASS across Functions/assets/tests; npm run build PASS; both migrations PASS in an in-memory SQLite database (14 tables); git diff --check PASS; local static preview HTTP 200.
- This remains a backend prototype, not a production deployment: GOOGLE_CLIENT_ID and the D1 binding are not configured in Cloudflare; browser Google sign-in has not been wired; R2 uploads/private review, orders/entitlements, payments and withdrawals remain incomplete.


## Browser authentication and API wiring — 2026-12-02

- Replaced the demo profile header with Google Identity Services sign-in UI. Historical implementation initially read a blank Client ID from `public/assets/config.js`; this has been superseded by the 2026-12-03 runtime config endpoint `GET /api/config`.
- Google ID token is held only in page memory and sent as a Bearer token to `GET /api/me`; it is not persisted in localStorage/sessionStorage.
- Seller form now submits title/description/category/price to `POST /api/products`; the server performs the paid-purchase eligibility check. Local fake purchase eligibility and localStorage seller submissions were removed.
- Moderation queue and approve/reject actions now call the protected moderation API. Rejection requires a reason in the UI; server-side role checks remain authoritative.
- At the earlier browser-wiring checkpoint, selected media metadata was read locally only; the seller upload workflow was subsequently implemented in the 2026-12-02 section below. Seed catalogue remains explicitly prototype/demo data; the Python static preview does not execute Pages Functions.
- OAuth Client ID and Cloudflare Pages bindings are not configured here. No live login, D1 operation, production deployment or payment action has been claimed or performed.


## Cloudflare deployment preparation — 2026-12-02

- Added `CLOUDFLARE_SETUP.md` with Google OAuth, D1 binding/migration, Pages Preview deployment and private R2 prerequisites. It explicitly does not deploy or enable billing.
- Corrected README to reflect that browser Google Sign-In and protected seller/moderation API wiring now exist; actual OAuth/D1 runtime remains unconfigured.
- `wrangler.toml` contains Pages build output only. No D1 database ID or R2 bucket binding is available in this workspace; no placeholder IDs or secrets were added.
- Cloudflare Pages deployment remains BLOCKED pending authorized account configuration: OAuth Client ID, D1 database/binding, and Preview environment. No Wrangler CLI or authenticated Cloudflare session was established during this step.
- Build PASS; Node tests 30/30 PASS; `git diff --check` PASS.


## Private media upload API — 2026-12-02

- Initial implementation of `POST /api/products/:id/media` used a single streamed request and a 25 MiB cap. This version was superseded on 2026-12-02 by the multipart upload implementation documented below.
- The current implementation uses R2 multipart with 8–64 MiB adaptive parts and D1 upload state; it retains the 30-media quota, ownership/status checks, MIME/signature validation, private object keys and audit logging.
- Uses server-generated object keys; on D1 batch failure, attempts to delete the staged R2 object. No public object URL or private key is returned.
- Added 9 isolated upload tests: 9/9 PASS (valid upload, auth, signature, MIME, ownership, product state, quota, D1 rollback).
- Runtime remains BLOCKED until Cloudflare Pages binds a private R2 bucket as `MEDIA_BUCKET` and D1 as `DB`. Moderator media review/download, signed short-lived URLs and deeper file inspection remain to implement; do not expose uploads publicly.

## Accès privé des médias pour la modération — 2026-12-02
- Ajout de `GET /api/admin/media/:id`: authentification Google existante + rôle D1 `moderator`/`admin`, média limité au statut `pending`, types PDF/MP4/WebM en liste blanche, lecture en flux depuis `MEDIA_BUCKET` privé.
- La réponse ne révèle jamais `private_object_key`; nom de fichier généré côté serveur, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` et CSP restrictive.
- 7 tests dédiés ajoutés. Vérifications complètes: 46/46 tests PASS, syntaxe JS PASS, `npm run build` PASS, `git diff --check` PASS.
- Toujours non opérationnel en environnement Cloudflare tant que les bindings D1 `DB`, R2 privé `MEDIA_BUCKET`, OAuth et déploiement Pages ne sont pas configurés. Le flux de revue est prêt côté API, mais l'interface de modération n'a pas encore été reliée à cet endpoint.


## Interface de prévisualisation des médias de modération — 2026-12-02
- Vérification de départ: branche `main`, HEAD `66d9e3e`, worktree propre et synchronisé avec `origin/main`.
- L'interface de modération affiche les médias attachés avec type, nom, taille et statut. Les boutons de prévisualisation n'apparaissent que pour les médias `pending` dont le MIME est PDF, MP4 ou WebM.
- Le navigateur récupère le contenu via `fetch` avec l'en-tête Bearer Google en mémoire; le serveur vérifie le rôle D1 et diffuse depuis R2 privé. PDF dans iframe, vidéo avec contrôles natifs. Aucun lien R2 ni object key n'est envoyé au navigateur.
- La prévisualisation utilise une Blob URL locale temporaire, révoquée à la fermeture de la boîte de dialogue.
- Vérifications après modification: `npm test` 46/46 PASS; `npm run build` PASS; `node --check public/assets/app.js` PASS; `git diff --check` PASS.
- Aucun test E2E navigateur ni déploiement Cloudflare n'a été effectué. L'aperçu réel reste bloqué tant que `DB`, `MEDIA_BUCKET` privé, `GOOGLE_CLIENT_ID` et Pages Functions ne sont pas configurés dans Cloudflare.


## Formulaire vendeur et upload privé multipart — 2026-12-02
- Le formulaire crée la proposition via `POST /api/products`, récupère l'ID produit, puis transfère les fichiers PDF/MP4/WebM en multipart vers `/api/products/:id/media`.
- Actions API: `POST action=create`, `PUT action=part`, `GET` état des blocs, `POST action=complete`, `DELETE` annulation. Le serveur vérifie le JWT Google, le propriétaire, le statut du produit, MIME/extension et signature binaire du premier bloc. Aucun lien public ni objet-key R2 n'est renvoyé.
- Aucun plafond fixe de 25 MiB. Blocs adaptatifs de 8 à 64 MiB et maximum de 10 000 blocs (625 GiB théoriques); les limites Cloudflare par requête, mémoire, durée et plan restent applicables.
- La migration `0003_media_multipart_uploads.sql` conserve l'état de reprise, les ETags et la taille des blocs dans D1. Les médias ne sont insérés dans `media_assets` qu'après finalisation, avec statut `pending` et audit.
- En cas d'échec après création, l'ID du transfert et les fichiers sélectionnés restent en mémoire de page; une nouvelle soumission reprend les blocs manquants sans créer de produit doublon. Un rechargement de page n'est pas encore pris en charge comme reprise automatique.
- Tests ciblés multipart: 9 cas couvrant création, fichier >25 MiB, adaptation gros fichiers, signature, reprise, finalisation, annulation, authentification, MIME, propriété, statut produit, quota et rollback D1/R2. La suite complète et le build restent à confirmer.
- Runtime BLOCKED jusqu'à application de la migration 0003 et configuration des bindings privés Cloudflare `DB` et `MEDIA_BUCKET`, OAuth et Pages Functions. Aucun déploiement n'a été réalisé.

## 2026-12-02 — Bibliothèque des achats débloqués
- Ajout de `GET /api/me/purchases`: liste privée des achats payés du membre, regroupés par produit, avec uniquement les médias approuvés.
- Ajout de `GET /api/purchases/:purchaseId/media/:mediaId`: vérification serveur du propriétaire de l'achat, statut `paid`, statut `approved` du produit et du média, type MIME et stockage R2 privé. Réponse inline pour consultation et `?download=1` pour téléchargement.
- Espace membre: compteur réel d'achats payés, bibliothèque, lecteur PDF/vidéo et téléchargement.
- Limitation restante: aucun webhook/provider de paiement ne crée ou ne confirme encore le statut `paid`; la bibliothèque ne se débloquera qu'après une confirmation fiable enregistrée côté serveur. Paiements toujours désactivés; aucun déploiement réalisé.


## 2026-12-02 — Checkout idempotent et récepteur webhook normalisé
- Migration `0004_payment_attempts.sql`: tentatives rattachées à l'acheteur et à la commande, prestataire MGA, montant attendu, référence marchand unique, expiration, idempotency key unique par acheteur, transaction prestataire unique.
- `POST /api/checkout`: authentification Google, validation produit approuvé, interdiction auto-achat, montant calculé serveur, création atomique commande + tentative + audit, idempotence. Aucun montant venant du navigateur n'est accepté.
- `POST /api/webhooks/payments/:provider`: HMAC-SHA256, timestamp anti-rejeu ±5 min, contrôle provider/référence/montant/MGA/expiration/transaction unique, événement idempotent, confirmation du statut `paid` uniquement sur succès signé.
- Tests ciblés du webhook: 7/7 PASS (signature invalide, timestamp expiré, provider/type invalides, montant incohérent, succès, replay identique, réutilisation d'event ID).
- Limitation: aucun appel API MVola/Orange Money/Airtel Money et aucun adaptateur de callback natif n'est connecté. `paymentInitiation=provider_adapter_required`; paiement réel désactivé. Il faut intégrer et vérifier les formats/signatures officiels de chaque prestataire, configurer secrets Cloudflare et tester sandbox avant toute activation. Migration D1 distante non appliquée, aucun déploiement effectué.


## 2026-12-02 — BNB Chain crypto checkout (préparation)
- Checkout modifié pour n'accepter que les paiements crypto; mobile money rejeté et webhook mobile money désactivé (404).
- Migration `0005_bsc_crypto_payments.sql`: tentatives BNB Chain, Binance-Peg BSC-USD, 18 décimales, cotation MGA figée, idempotence et expiration.
- `POST /api/checkout` calcule le montant USDT depuis le prix MGA et le taux serveur `MGA_PER_USDT`; adresse de réception `BSC_PAYMENT_WALLET`.
- À cette étape initiale, le flux de confirmation on-chain et Connect Wallet n’étaient pas encore implémentés; voir le checkpoint suivant pour leur ajout. Migration distante non appliquée, aucun déploiement ni transaction réelle.


## 2026-12-02 — Vérification on-chain BNB et Connect Wallet
- Ajout `POST /api/crypto/confirm`: vérifie chain ID 56, receipt status, événement Transfer du contrat exact, wallet expéditeur, wallet destinataire, montant en unités exactes, 12 confirmations et hash non réutilisé. Mise à jour de l'achat + tentative via batch D1 et audit.
- Ajout UI Connect Wallet EIP-1193: demande l'accès au compte, demande le réseau BNB Chain et peut ajouter le réseau; adresse gardée uniquement en mémoire de page.
- Limitation: pas encore de bouton d'achat relié au catalogue réel ni d'envoi BEP-20 automatisé; les produits seed sont des exemples. Pas de migration D1 distante, paiement live ou déploiement.
- Vérification locale après ces changements: suite complète 62/62 PASS; build `npm run build` PASS; syntax checks JS PASS; `git diff --check` PASS; 5 migrations SQL appliquées sur SQLite mémoire PASS (sans toucher à D1 distant).

## 2026-12-02 — Affichage du wallet interne MGA

- `GET /api/me/wallet` fournit au membre connecté le solde MGA calculé depuis le ledger double-écriture `posted`, les commissions encore `pending`, les retraits réservés et les 20 derniers mouvements comptabilisés. Les chiffres simulés du tableau de bord ont été supprimés. Cette API est en lecture seule hors création d’identité par le middleware d’authentification; elle ne crédite aucun fonds et n’active ni dépôt, ni transfert, ni retrait.


## 2026-12-02 — GitHub Actions Linux CI
- Added .github/workflows/linux-ci.yml to main through PR #1 (squash commit 6b49e1f20dba1070f97421cb8a8d8d655b1680c7).
- Ubuntu 26.04 / Node.js 24.22.3; actions/checkout@v6 with persisted credentials disabled; actions/setup-node@v5; read-only contents: read; no deployment, secrets, remote migrations or payment activation.
- Verified run: 65/65 tests PASS, 0 failures; npm run build PASS.
- Evidence: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/46933212437

## 2026-12-02 — API-backed catalogue and BNB checkout safety gate (PR #2)
- Branch: feature/live-catalogue-api; PR #2 remains open and is not merged.
- Catalogue UI now requests approved records from GET /api/products in 50-item pages, with server-side search, category filtering and load-more pagination, maps server-provided video/document counts, duration and byte size, and labels online catalogue versus local demo fallback. The fallback remains for environments without configured Pages Functions/D1.
- Added pure normalization and regression tests for valid API rows, aggregate statistics, malformed counters, invalid price and unsupported category.
- Added a strict default-off gate to POST /api/checkout: BNB checkout returns 503 unless BSC_CHECKOUT_ENABLED is exactly true, even if rate and receiving address exist. Existing positive checkout tests explicitly opt into the flag; a regression test checks false/missing flag behavior.
- Updated README and Cloudflare setup guide; migration 0005 is optional and must not be applied blindly.
- Latest successful CI checkpoint before pagination changes, PR #2 head 8be48682d919734538b5a1fb1a7d7b2bc5f94670: 68/68 tests PASS, 0 failures; npm run build PASS; check conclusion success, 0 annotations. Evidence: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/46933862026
- Server-side pagination/search and the browser-script syntax-check step were added afterward. GitHub currently returns no check-run for latest head 512ae501737c01f8387d2ad884b3173925489312; these newest changes are therefore not yet verified by CI. A clean clone/test attempt was blocked because this execution environment cannot resolve github.com.
- No production settings, remote D1/R2 resources, wallet signatures, payments, or deployments were changed.
- Remaining: catalogue pagination/detail and checkout UI; order-to-commission posting and refund reversal; Cloudflare OAuth/D1/R2 configuration and Preview E2E. BNB checkout remains disabled by default.

- Latest hardening on PR #2: `POST /api/crypto/confirm` now also requires `BSC_CHECKOUT_ENABLED === "true"`; when the flag is absent/false, confirmation returns 503 before querying payment attempts or calling the BNB RPC. Regression coverage added; not yet CI-verified because GitHub reports no workflow run for the latest commits.

- PR #2 adds `GET /api/products/:id` for approved product details and approved media metadata only. The route never returns private R2 object keys. Catalogue `Découvrir` now opens a responsive product detail dialog. The payment CTA remains disabled in the UI; BNB checkout and confirmation are server-side fail-closed unless explicitly enabled. New product-detail tests are present but await a fresh CI run.

## Product detail and commission posting increment — PR #2
- Added public `GET /api/products/:id`; only approved products and approved media metadata are returned. Private R2 object keys are excluded. The catalogue **Découvrir** action opens a responsive detail dialog; the purchase CTA remains disabled in the UI.
- Added `functions/_shared/commission-posting.js`: server-side split calculation (50/25/25 seller/affiliate/admin, 50/50 without affiliate, seller-as-affiliate 50/50, admin-owned content 50/50 affiliate/admin), balanced MGA wallet postings and idempotency keys.
- BNB confirmation now prepares commission rows and wallet ledger entries in the same D1 batch as the paid transition. Every commission, wallet-account, transaction and ledger-entry insert is gated on the purchase actually being `paid` at the exact confirmation timestamp. Frozen/closed beneficiary accounts and missing clearing-account migration fail closed.
- Added optional migration `0006_commission_wallet_posting.sql` for a non-login system clearing identity, frozen MGA clearing wallet, and unique commission idempotency index. It is not applied remotely. A real admin user is still required for admin commission allocation.
- Added product detail and commission posting regression tests. GitHub Actions currently exposes no run/status for the latest branch head, so all changes after the earlier 68/68 checkpoint remain unverified. No payment flag, migration, wallet signature, merge or deployment was activated.
- Remaining: CI validation; Cloudflare OAuth/D1/R2 Preview integration and end-to-end sandbox verification. The checkout UI/transaction/confirmation path is implemented but not CI-verified. Product detail, referral attribution and accounting-only refund/chargeback reversal are present in PR #2. BNB checkout stays disabled by default. Product detail, referral attribution and accounting-only refund/chargeback reversal code are now present in PR #2 but not CI-verified. BNB checkout stays disabled by default.
- Referral increment: `GET /api/me` now provisions a unique code in `referral_codes`; `POST /api/checkout` validates an optional referral code, rejects unknown/self-referrals, and records `referral_attributions` in the same D1 batch as the pending purchase. This makes the affiliate recipient available to the commission posting calculation. New member-referral and checkout regression tests were added; CI has not yet run on this branch head.

## Accounting reversal increment — PR #2
- Added admin-only `POST /api/admin/purchases/:id/reverse` for `refund`/`chargeback` decisions with a required reason. It updates purchase entitlement state, reverses original commission rows and posts balanced wallet debit/credit reversals atomically.
- It refuses reserved commissions and insufficient unreserved MGA; migration `0006` adds a database-level active-wallet no-overdraft trigger and a unique `reversal_of` index for concurrency/idempotence. The route explicitly reports `externalRefund: false`: no on-chain refund or external transfer is sent.
- Added six route regression tests for admin RBAC, insufficient funds, reserved commissions, idempotence and reason validation. Not CI-verified; no remote migration applied.
- Payment expiry safety: confirmation now reads the mined block timestamp. An exact matching transfer is not discarded solely because confirmations arrive after quote expiry; late confirmations are marked in the audit and surfaced to the member. The UI prevents starting a new transfer from an expired quote. Regression cases were added; CI still pending.

## Validation evidence — 2026-12-03
- Latest PR head: `f7745a3b8845e5804b57df51a52e9acc31ef1fa6`; branch `feature/live-catalogue-api`; PR #2 open, not merged.
- GitHub Actions PR run #110 / ID `47019318060`: **96/96 Node tests PASS**, 0 failures; `node --check public/assets/app.js` PASS; `npm run build` PASS. Run #104 / ID `47018937931` also passed on the immediately preceding application-code commit.
- Root causes fixed during this validation:
  - Checkout returned 503 because its audit metadata referenced an undefined exchange-rate identifier; it now explicitly records the validated `rate` value.
  - Refund-route test mock omitted the SQL text from prepared-statement objects; the mock now records it so the assertions inspect the real prepared SQL.
  - Crypto-confirmation tests matched the generic `FROM users` substring inside a commission query before matching the purchase query; the purchase matcher now runs first. Production confirmation logic was not weakened.
- Ledger/schema review: migration 0005 has a unique transaction-hash constraint; migration 0006 has unique original commission-per-beneficiary-role and unique reversal references, plus a wallet no-overdraft trigger that subtracts pending/compliance-hold/approved withdrawal reservations.
- These checks are CI/unit/build evidence only. There has been no Cloudflare deployment, D1 remote migration, R2 live upload, live wallet signature, BNB payment, or external refund.
- Operational blocker: OAuth Client ID and Cloudflare D1/R2 bindings/Preview remain unconfigured; BNB checkout stays disabled by default.


## 2026-12-03 — Reprise durable du checkout BNB (PR #2)
- Ajout de la migration facultative `0007_checkout_resume.sql` pour conserver l'adresse publique du wallet expéditeur avec le hash de transaction.
- `POST /api/crypto/confirm` enregistre maintenant le hash et l'adresse wallet sur la tentative D1 avant toute interrogation RPC. Une reprise ultérieure accepte uniquement le même hash et la même adresse; une seconde transaction ne peut pas remplacer la première.
- Ajout de `GET /api/me/checkouts`, authentifié par Google, limité aux commandes pending du membre courant. Il renvoie uniquement les données nécessaires à la reprise, sans unités internes exactes ni clé d'idempotence.
- Après réception du hash EIP-1193, l'interface appelle immédiatement l'API de confirmation pour enregistrer le suivi. L'espace membre recharge les paiements en attente depuis D1 après une nouvelle authentification et propose **Reprendre** / **Vérifier à nouveau**.
- Le Google ID token reste uniquement en mémoire de page; aucune clé privée, seed phrase ou token n'est écrit dans localStorage/sessionStorage. Seuls le hash de transaction et l'adresse publique expéditeur sont persistés côté serveur, liés à l'acheteur authentifié.
- Pré-requis avant Preview: appliquer les migrations 0001 à 0007 dans D1 Preview, configurer Google OAuth Client ID et les bindings; conserver `BSC_CHECKOUT_ENABLED` absent/faux. Aucune migration distante, aucun paiement et aucun déploiement n'a été effectué.
- CI spécifique à ce changement: en attente du run associé au nouveau HEAD; le run #123 (96/96, syntaxe et build PASS) porte sur le commit précédent et ne certifie pas cette reprise.


## Validation finale — reprise checkout — 2026-12-03
- HEAD vérifié: `2ab50db7855e83e76d7f403084e5d26d22d0efd8`, PR #2 toujours ouverte et non mergée.
- GitHub Actions push run #144 (`47021059202`) et PR run #145 (`47021064667`): **101/101 tests PASS**, 0 échec; `node --check public/assets/app.js` PASS; `npm run build` PASS.
- Échec intermédiaire run #143: 3 assertions de tests vérifiant l'enregistrement du hash/sender comptaient également l'`INSERT` d'authentification Google dans le mock DB. La fixture a été corrigée pour ne comptabiliser que l'`UPDATE crypto_payment_attempts`; les 3 tests passent ensuite. Aucun assouplissement du code de sécurité production.
- Les tests couvrent la conservation du hash/sender avant le polling RPC, le refus du changement de hash, le refus du changement de wallet, l'authentification/scoping de la récupération checkout et l'absence de métadonnées internes dans la réponse.
- La migration `0007_checkout_resume.sql` est ajoutée mais non appliquée à Cloudflare D1. La fonction de reprise requiert les migrations 0005 et 0007 sur la même base Preview que les autres tables d'achat.
- Aucun déploiement, migration distante, paiement réel, signature wallet, ni activation de `BSC_CHECKOUT_ENABLED` n'a été effectué. OAuth Client ID, bindings D1/R2 et Preview restent des prérequis externes.

## 2026-12-03 — Configuration OAuth Google centralisée
- Suppression du Client ID vide codé dans `public/assets/config.js`; le navigateur lit désormais `GET /api/config`.
- La même variable Cloudflare Pages `GOOGLE_CLIENT_ID` est utilisée côté navigateur et Pages Functions pour vérifier l'audience. L'endpoint public ne retourne que ce Client ID, jamais un Client Secret, un token ou d'autres variables.
- Le flux GIS actuel nécessite un OAuth Client ID de type Web application, sans Google API Key, sans Client Secret et sans redirect URI pour le callback JavaScript.
- Tests ajoutés pour vérifier que l'endpoint ne retourne que le Client ID et reste sûr lorsque la variable n'est pas configurée.
- Origines Google à autoriser: domaine Preview stable/alias de branche et domaine Production, en HTTPS, sans chemin; configurer Preview en premier. Les variables et bindings Cloudflare doivent être configurés séparément pour Preview et Production.
- Aucun identifiant réel, secret, credential ou domaine supposé n'a été ajouté au dépôt.


## CI validation — Google OAuth runtime config + Preview guide — 2026-12-03
- Latest HEAD: `717f1e03de161fea3289e28f1736bb16c29429b7`; GitHub PR #2 remains open and unmerged.
- PR run #166 (`47022610151`) and push run #165 (`47022605411`): **103/103 tests PASS**, 0 failures; `node --check public/assets/app.js` PASS; `npm run build` PASS.
- Added public `GET /api/config` that returns only `GOOGLE_CLIENT_ID`; regression tests verify that client secrets, wallet address and unrelated environment values are never returned and that an unset variable produces an empty safe configuration.
- Browser sign-in now fetches this endpoint. The duplicate blank static config file was removed, so the same Cloudflare variable feeds the Google GIS button and backend token-audience verification.
- Updated Google/Cloudflare instructions with exact Preview OAuth origin, D1 Preview database name, D1/R2 binding locations and migration order 0001–0007. No real credential or infrastructure identifier was added.
- Cloudflare account authorization, Google Client ID creation, Preview bindings/deployment and D1 remote migrations remain BLOCKED pending operator setup. No production change or billing action occurred.


## Diagnostic Cloudflare/Opera — 2026-12-03
- Browser Connector itself responds: `list_tabs`, `screenshot` and `tab_content` work on a simple same-origin API JSON page. The failure is specific to the Cloudflare Dashboard SPA route: it stays at `Loading dashboard` or shows `Timeout — Request timed out`; `tab_content` on the SPA times out.
- Resource pressure was observed during the diagnosis: 15 renderer processes against the launcher's soft limit of 4; `MemAvailable` fell to about 142 MB and `SwapFree` to about 0. A renderer used about 32% CPU and about 551 MB RSS. Closing only the test/debug tabs removed that renderer and raised `MemAvailable` to about 921 MB. The Dashboard SPA still timed out after cleanup, so memory pressure contributed but is not the only cause.
- Authenticated read-only same-origin API checks succeeded: `GET /api/v4/accounts/{account_id}/pages/projects` returned `success: true`, `total_count: 0`; `GET /api/v4/accounts/{account_id}/d1/database` returned `success: true`, `total_count: 0`.
- `GET /api/v4/accounts/{account_id}/r2/buckets` returned `success: false`, error 10042: `Please enable R2 through the Cloudflare Dashboard`.
- One attempted D1 Preview create (`digital-learning-marketplace-preview`) returned HTTP 403. A fresh GET confirmed the database list remained empty. No repeated POST was sent.
- No Cloudflare Pages project, D1 database, R2 bucket, binding, migration, deployment, production change, or payment was created/performed. Do not infer a Pages project from the repository name or an assumed Pages URL.
- Current practical workaround: use read-only same-origin API JSON routes through the authenticated Opera session when possible; avoid the Dashboard SPA while it is timing out. Write operations need a valid Cloudflare authorization with the specific D1/R2 write permissions; no API token is present in Termux and no secret was requested or copied.


## 2026-12-05 — Isolated PR #2 reversal integration candidate
- Created a separate worktree and branch `work/commission-ledger-integration` from PR #2 head `2760e875d88604f5d1f30e21012bf7171b6d583a`; the previously pushed `work/commission-ledger-bsc` branch remains untouched.
- Added `0008_purchase_reversals.sql` rather than duplicating migration 0006/0007. It uses the existing frozen clearing user `00000000-0000-4000-8000-000000000006` and adds immutable purchase-reversal records plus SQL guards for paid purchases, commission reversal provenance and valid wallet accounts.
- Replaced the preliminary reversal endpoint in this candidate with the stricter BSC refund/chargeback flow: refunds require a full matching return transfer on BNB Smart Chain with 12 confirmations; chargebacks require an external reference. The server never sends a transfer or holds a private key.
- Adapted reversal settlement to PR #2's wallet posting model (`purchase_commission` transaction type and `purchase-commission:<purchase>:<role>:<beneficiary>` idempotency key) and the frozen clearing wallet. It does not create the WIP branch's second clearing identity.
- Added a SQLite migration/ledger verification script and an additional Linux CI step. The script applies migrations 0001–0008 in an in-memory DB and checks balanced settlement/reversal, immutable audit records, no-overdraft protection and foreign keys.
- Local checks on this candidate so far: all migrations 0001–0008 apply in SQLite; foreign-key check clean; wallet balances return to zero after settlement and reversal; targeted tests cover checkout/referrals, commission posting, refund/chargeback and BNB confirmation. Full test/build and GitHub CI are still pending.
- This remains an isolated integration candidate: it has not been pushed, opened as a PR, merged, or deployed. No remote D1 migration or Production change has been made. Keep `BSC_CHECKOUT_ENABLED` absent/false.
- Cloudflare Pages wizard is reachable, but GitHub connection currently stops at GitHub sign-in; OAuth authorization has not been accepted. The account owner must complete that authorization locally.

## Superseding operational checkpoint — 2026-12-05 (PR #4 integration worktree)

This section supersedes older Cloudflare/Pages and validation statements above where they conflict.

### Repository and code verification
- Worktree: `work/commission-ledger-integration`; HEAD before this status-only update: `158d3bc6d38b46d852fd80e3fa846dbc142a39dc`; tracking branch synchronized and clean before update.
- Local Termux verification on this exact code: `npm test` **106/106 PASS**, 0 failures, 0 skipped; `npm run build` PASS (`public/` copied to `dist/`); the Git status was clean immediately before this status-only documentation edit.
- PR #2 is OPEN, not merged, base `main`, head `2760e875d88604f5d1f30e21012bf7171b6d583a`; Linux CI PR run #175 / ID `47036102594` SUCCESS.
- PR #3 is OPEN and Draft, not merged, base `feature/live-catalogue-api`. Its current head from GitHub is `cb8077c275b17463b103e2343a4d05f727a23a58`; CI push run #292 / ID `47425538305` and PR run #293 / ID `47425549108` SUCCESS.
- PR #4 is OPEN and Draft, not merged, base `feature/live-catalogue-api`, head `158d3bc6d38b46d852fd80e3fa846dbc142a39dc`; CI push run #295 / ID `47482176768` and PR run #296 / ID `47482221156` SUCCESS. It adds migration 0008 and a guarded, auditable refund/chargeback reversal. A refund requires a separately submitted, exact matching BSC return transfer with 12 confirmations; the server never sends funds or holds a private key.
- PR #2 → PR #3/PR #4 dependency order remains important. Do not merge PR #3 or #4 before their base PR #2. No PR has been merged.

### Cloudflare and Backblaze infrastructure
- Cloudflare account is signed in in Opera. GitHub login for the Cloudflare Workers and Pages OAuth flow has succeeded, but the explicit GitHub OAuth consent is STILL PENDING in tab `555746982` (GitHub page title: `Authorize Cloudflare Workers and Pages`). The account owner must click Authorize. Do not click it on the owner's behalf.
- D1 Preview database `digital-learning-marketplace-preview`, ID `8ff2703d-da67-41ff-8b3d-a933c74fe809`, is recorded in PR #3 as existing with migrations 0001–0007 applied, 17 application tables, and a clean foreign-key check. Do not reapply migrations 0001–0007. Migration 0008 is local/PR #4 only and has NOT been applied remotely.
- Backblaze B2 private bucket `academie-numerique-private` (ID `2862564770e34b0ead230917`) is recorded as encrypted. A bucket/prefix-scoped restricted application key for `products/` exists; a read-only SigV4 smoke test against the repository adapter returned the expected 404 for a nonexistent object, and the restricted-prefix inventory returned zero objects. No upload/delete test was performed. Never read or print the local key file.
- Cloudflare Pages project and GitHub repository selection are NOT completed. No Pages bindings, Preview secrets or deployment exist. The Dashboard account home currently renders, but the GitHub OAuth consent screen is still open in the other tab.
- Google OAuth Web Client ID was supplied by the operator, but `GOOGLE_CLIENT_ID` is not yet configured in Cloudflare Pages Preview. B2 Preview variables/secrets are not yet configured in Pages.
- BNB checkout/confirmation remain fail-closed; keep `BSC_CHECKOUT_ENABLED` absent/false. No real payment, wallet signature, external refund, Production deployment/configuration, or Production migration has occurred.

### Documentation and orchestration
- `PARALLEL_ORCHESTRATION_RUNBOOK.md` was searched for under the project parent directory and was not found. No replacement runbook was fabricated. Use this status checkpoint and the PR/CI evidence above as the current operational record until the canonical runbook is restored.
- Earlier entries in this file contain historical snapshots and are not current when contradicted by this superseding checkpoint.


## Superseding checkpoint — Preview B2 adapter integration (2026-12-05 18:00 UTC)

- Active working branch: `feat/seller-storage-fees-mga-wallet`. The seller-storage free-month correction and B2 integration are on this branch only; PRs remain unmerged and Production remains untouched.
- Integrated the previously isolated `feature/backblaze-b2-private-storage` adapter into the active branch without merging that branch wholesale.
- Media storage selection: use Cloudflare R2 `MEDIA_BUCKET` when present; otherwise use the private Backblaze B2 S3-compatible adapter when `B2_BUCKET`, `B2_S3_ENDPOINT`, `B2_KEY_ID` and `B2_APPLICATION_KEY` are available.
- B2 adapter uses AWS SigV4 and supports private multipart create/upload/complete/abort, object read and delete. Object keys are restricted to `products/<uuid>/<uuid>.(pdf|mp4|webm)`; media API continues to enforce authenticated seller ownership and reviewer roles.
- Preview currently has plaintext settings `B2_BUCKET=academie-numerique-private` and `B2_S3_ENDPOINT=https://s3.us-east-005.backblazeb2.com`. Cloudflare Pages Preview config inspection showed only those settings plus existing non-secret variables; it did not show `B2_KEY_ID` or `B2_APPLICATION_KEY`. The adapter therefore cannot authenticate to B2 yet. Do not request or commit the key material; add both values only as encrypted Preview secrets using the operator's secure Dashboard flow.
- Added mocked SigV4/multipart lifecycle tests. Linux CI run #347 / ID `47551023279` on code commit `6e806c0ef9a0fcd695b0673a2cc9c38f4bc45b18`: full test suite, SQLite reversal invariants, seller-storage/MGA-wallet invariants, browser JS syntax and build all SUCCESS.
- Preview deployment of the final documentation commit `c7c52e86adcb6a34741daf1f85b816ca0d732e4c` was created as `db70e8c2-2a89-4b9f-a261-45f0c0bbd7a2`; last observed stage was `queued`. Recheck before claiming deployment success.
- No real B2 upload/read/delete was run in this checkpoint because Preview credentials are not configured. Mock tests do not prove live storage access. Do not enable public bucket access.
- Production remains intentionally unconfigured for both B2 and R2. Future Production target is private Cloudflare R2 after account activation, object migration, count/SHA-256 verification and rollback testing. Keep B2 as backup until recovery is proven.


## Superseding operational checkpoint — 2026-12-06 03:23 UTC (Preview B2 readiness)

This checkpoint supersedes the older Cloudflare/Preview/B2 statements above where they conflict.

### Verified Preview infrastructure (read-only Cloudflare API)
- Pages project: `academie-numerique-preview`; latest checked deployment `1a620e0c-30bf-46b1-9f02-317c992f3c13` (`1a620e0c`), URL https://1a620e0c.academie-numerique-preview.pages.dev.
- Deployment source: branch `feat/seller-storage-fees-mga-wallet`, commit `1bbd11093af5deef0a2b019e3381dd2948edd4fa`; all Pages stages queued/initialize/clone/build/deploy succeeded.
- Preview Pages Functions are enabled. D1 binding `DB` points to `digital-learning-marketplace-preview`, database ID `8ff2703d-da67-41ff-8b3d-a933c74fe809`.
- Preview config has `B2_BUCKET=academie-numerique-private`, `B2_S3_ENDPOINT=https://s3.us-east-005.backblazeb2.com`, `GOOGLE_CLIENT_ID`, and both `B2_KEY_ID` and `B2_APPLICATION_KEY` represented as Cloudflare `secret_text` (encrypted). Secret values are write-only/redacted by the API; the redaction is not evidence they are unset. The Dashboard also showed both B2 secrets as Encrypted. This proves the config entries exist, but does not prove the credentials authenticate successfully against B2.
- Production deployments are disabled in this Pages project's source settings. No Production configuration or deployment was changed.

### D1 Preview and seller upload prerequisites
- D1 Preview metadata reports 22 tables. Read-only inspection of `d1_migrations` reports 9 migration records.
- Read-only row counts: `users=1`, `products=0`, `media_assets=0`, `media_multipart_uploads=0`; the only existing user is role `member`. No seller test product or upload session exists.
- All diagnostic D1 queries were SELECT-only; Cloudflare query metadata reports `rows_written=0` and `changed_db=false`.
- `functions/api/products.js` requires at least one completed `paid` purchase for the authenticated user before creating a seller product (HTTP 403 otherwise). `functions/api/products/[id]/media.js` also requires a Google Bearer ID token, product ownership, and a `draft` or `pending` product.
- The current Preview browser has no authenticated app Bearer token: the protected `/api/me/storage-invoices` request returned HTTP 401. The front end holds its Google ID token in page memory after the Google Sign-In callback; it is not a persistent cookie or local-storage value.
- Therefore a live seller upload/download/delete test is still BLOCKED by app authentication and the lack of a paid purchase/product, not by evidence of missing B2 secret entries. Do not fabricate a user role, purchase, or seller product to bypass the business rule.

### Test evidence and remaining gaps
- GitHub Actions Linux CI push run #352 (`47551140739`) and PR run #353 (`47551147801`) both completed successfully on commit `1bbd11093af5deef0a2b019e3381dd2948edd4fa`. Their job steps passed: Node test suite, SQLite migrations and financial reversal invariants, seller storage billing/MGA wallet invariants, browser JavaScript syntax, and asset build.
- Mocked `tests/b2-storage.test.mjs` covers SigV4 request signing and multipart create/upload/complete/get/delete/abort, but a mocked fetch is not a live B2 credential or bucket test.
- `functions/api/health.js` currently returns a hardcoded `storage: "not-configured"`; this endpoint does not inspect B2 credentials and is not a valid B2 health check.
- A separate Cloudflare Workers Builds check for the standalone Worker script `digital-learning-marketplace` failed; this is not the Pages deployment. The Worker build config targets branch `main` and uses `npx wrangler deploy`, while the Pages Preview deployment above independently succeeded. The failed check's build UUID was not found in the current Worker build history (GET returned 404), and no root-cause log was available. Do not retry or alter this separate Worker build without a specific need and authorization.
- No live B2 upload, download, checksum comparison, or delete was performed in this checkpoint. No secret values were read or changed, no D1 rows were inserted/updated/deleted, no B2 objects were written/deleted, and no Production change, merge, payment, or wallet action occurred.
- Next safe step: the operator signs in with Google on the Preview site; the normal seller eligibility condition must be met through the intended product flow before an owned draft/pending product exists. Then perform a temporary private PDF lifecycle test and verify its checksum before deleting the test object and metadata.

## Superseding operational checkpoint — 2026-12-06 09:58 UTC (Google admin sign-in)

This checkpoint supersedes earlier Preview authentication and deployment notes above where they conflict.

- Working Preview origin: https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev/. Google Identity Services accepted this branch alias. The unique deployment origin https://b48d3220.academie-numerique-preview.pages.dev produced Google error 400 `origin_mismatch`; do not use that URL for Google login unless its exact origin is added to the OAuth Web Client's allowed JavaScript origins.
- The operator completed the Google sign-in flow in Opera. The Preview UI showed `Connexion réussie`, `CONNECTÉ`, and the signed-in display name. The seller page showed `Administrateur — première formation autorisée` and an enabled submit button, which is derived from the D1-backed user returned by the app's Google callback.
- The authenticated moderation page loaded successfully. Network verification observed `GET /api/admin/moderation` returning HTTP 200; the page showed `Aucune proposition en attente`. This verifies the admin moderation gate but does not create or approve any content.
- Preview health returned `mode=application`, `database=configured`, `storage=configured`, `storageProvider=b2`, and `payments=disabled`. This is adapter/configuration readiness only, not evidence of a successful live B2 upload/read.
- No title, description, price change, file, product, media row, or moderation decision was submitted in this browser session. The first real formation still needs its actual owner-provided content and media.
- Latest code commit remains `1e869fdf724406b6cf2db703ab27e9b705a93956` at the time of this checkpoint. PR #6 remains open/Draft and unmerged. Actions runs #379 and #380 both pass 132/132 tests and build checks; Pages deploy is successful. The separate Workers Builds check remains failed and is not the Pages deployment.
- Production remains untouched; automatic Production deployment is disabled, BNB checkout remains false, and no real payments, withdrawals, or wallet transfers have been performed.


## Superseding operational checkpoint — 2026-12-06 (repository privacy, Preview security and B2 multipart)

This checkpoint supersedes earlier visibility, local-worktree and B2 test statements above where they conflict.

- Repository visibility was changed from public to PRIVATE with the owner's explicit authorization. GitHub API and gh api both returned private=true and visibility=private. The default branch remains main at 6b49e1f20dba1070f97421cb8a8d8d655b1680c7; no main commit was created.
- PR #5 received commit 36a86ae01d5b414df1c5fa0fc3a7487da354b8e8, adding X-Frame-Options DENY and Content-Security-Policy frame-ancestors 'none'; object-src 'none'; base-uri 'self' to static Pages responses. PR #5 CI runs 47639032111 and 47639036573 succeeded.
- PR #6 was synced with the latest PR #5 base by a normal merge commit, then received commit 86589233b71cb28dd692e4ba2602fd4c4e0726cd to add X-Content-Type-Options nosniff to 401/403/500/503 authentication and authorization error responses. PR #6 remains Draft and mergeable; no merge to main occurred.
- PR #6 CI runs 47639654315 and 47639658736 completed successfully. Local full suite: 132/132 tests passed; npm run build passed; JavaScript syntax and git diff --check passed; both financial schema scripts passed, including migrations 0001–0009, foreign-key checks, purchase reversal immutability, balanced commission reversals, seller invoice immutability and no-overdraft checks.
- Latest Pages Preview deployment is 9523e7df-3edf-43c7-81c0-9fc752493914 for commit 86589233, with stable alias https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev. It succeeded. Smoke tests: static page HTTP 200 with frame/CSP headers; health/catalogue HTTP 200; unauthenticated product submission and admin-media review returned HTTP 401 with Cache-Control no-store and X-Content-Type-Options nosniff.
- Preview B2 secrets and D1 binding names/types were verified without reading secret values. Through the authenticated Preview UI, a temporary test product was created, a one-part B2 multipart upload was initiated (HTTP 200), the part was uploaded (HTTP 200), and the multipart upload was aborted (HTTP 200). The temporary product was deleted with guarded D1 cleanup and a cleanup audit event was inserted. Final D1 inspection: 0 products, 0 media assets, 0 multipart upload rows; foreign-key check returned no violations. No completed B2 object was created or downloaded.
- A read-only heuristic scan covered 839 reachable Git objects / 273 unique blobs. It found two generic keyword-pattern matches confined to test files; no PEM private-key, GitHub token, AWS access-key, Google API-key or Slack-token patterns were found. This is not a dedicated Gitleaks/TruffleHog audit; neither scanner is installed locally, so secret-history review remains a residual risk. No .env file is tracked in the active worktree.
- GitHub branch-protection/ruleset endpoints returned HTTP 403 stating that private-repository protection requires GitHub Pro or a public repository. No paid upgrade was made; branch protection is therefore not enforced by GitHub on the current free private plan.
- PR #5 seller-storage fee policy and automatic MGA wallet debit remain unapproved and Draft. No scheduled billing Worker was deployed and no automatic seller debit was enabled. PR #6 remains stacked on PR #5 until that policy is accepted or the dependency is refactored.
- Production deployments remain disabled, BSC_CHECKOUT_ENABLED=false, and no real payments, withdrawals, external refunds, production secrets or production deployment were performed.

### Next actions
1. Review PR #2 catalogue/checkout and PR #3 B2 adapter independently; preserve dependency order with PR #4 reversals.
2. Complete Preview B2 object lifecycle testing (multipart completion, private GET, admin moderation stream and buyer-only download) with a cleanup path before accepting real customer files.
3. Decide whether seller storage fees and automatic MGA wallet debit are part of the business policy. Keep PR #5 and dependent PR #6 unmerged until resolved.
4. Add malware/content inspection and abandoned multipart cleanup before production readiness.
5. Keep Production and all real payment/withdrawal flows disabled until the separate release review.
