# PROJECT_STATUS — Académie Numérique

## Snapshot (2026-12-02 — current)
- GitHub: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace (private).
- Active local branch: work/commission-ledger-bsc; HEAD: d9243563535b49d746620dde412f548ab305bfac.
- The branch is local and has not been pushed. The working tree contains the financial settlement, BNB checkout, catalogue, tests, local Wrangler configuration, and local smoke-test changes; preserve them and do not reset/clean/stash.
- Backup patch: ~/learning-marketplace-wip-2026-12-02.patch (SHA-256 d83e2ae14506764a9a26fad48e92869ca2e57c00f9bc762aa5de61c05e53d6d8).
- Local source path: ~/learning-marketplace on Android/Termux. Android is not a supported Workerd runtime; use a separate Linux x86_64 environment for Pages Functions tests.
- Vercel Hobby project learning-marketplace-linux-lab is separate, not connected to Git, has no deployment, and its non-persistent sandbox sessions are stopped after testing.
- No Cloudflare Preview or Production deployment has been performed.

## Implemented locally (not deployed)
- Marketplace UI, server-backed approved catalogue, search/filter and pagination; no fake seed products shown as purchasable.
- Google OIDC verification, D1-backed member provisioning, roles and access guards are implemented in Pages Functions; the production OAuth Client ID is still blank.
- Private seller-media multipart upload APIs, authenticated buyer library/download/stream access, and moderator-only media review endpoints are implemented; real private Cloudflare R2 storage is not configured.
- BNB Smart Chain BSC-USD checkout quote, on-chain transfer verification and 12-confirmation gate are implemented; the browser prepares the transfer and accepts a transaction hash, but does not call eth_sendTransaction.
- Referral attribution, commission split, double-entry MGA ledger, available/pending wallet commissions, idempotency, and full reversal/chargeback ledger logic are implemented with migration 0006 and regression tests.
- Commission rules: admin product plus external affiliate 50/50; third-party seller plus external affiliate 50/25/25; seller self-referral or no affiliate 50/50; admin product without external affiliate 100% admin.
- Refund verification expects an exact merchant-to-buyer BSC-USD transfer with 12 confirmations. Chargeback handling is an admin-recorded ledger reversal, not a native BNB Chain chargeback.
- Mobile-money webhook is disabled. BSC checkout remains disabled by default (BSC_CHECKOUT_ENABLED=false); no live transaction, payout, KYC, custody or production settlement is enabled.

## Initial prototype verification baseline (historical)
- Git: branch main, HEAD d25a75f before project documentation; working tree was clean before documentation additions.
- JavaScript syntax checks: PASS (public/assets/domain.js, public/assets/app.js, functions/api/health.js, functions/api/products.js).
- npm test: 10 tests, 10 pass, 0 fail, exit 0.
- npm run build: PASS; public/ copied to dist/.
- SQLite in-memory migrations: PASS for 0001_initial_schema.sql and 0002_payments_referrals_audit.sql; 14 tables created; no production database was modified.
- Local preview: http://127.0.0.1:4173/ returned HTTP 200 during verification.
- Public Cloudflare Quick Tunnel: https://dawn-consortium-swing-transactions.trycloudflare.com/ returned HTTP 200 on 2026-12-02 at 07:53 local time. This URL is ephemeral, not a production deployment and has no uptime guarantee.
- These checks do not prove production deployment or full E2E/auth/payment readiness.

## Current runtime and limits
- Source repository and current working tree remain on Android/Termux at ~/learning-marketplace; Android is not a supported Workerd execution environment.
- The repeatable Pages Functions test is scripts/smoke-pages-local.sh. Run it only on Linux with Wrangler 4.170.0 and Workerd available; on Android it stops safely with exit code 2 before build/install.
- Latest isolated Linux verification: Ubuntu 26.04 x86_64, Node 24.22.3, Wrangler 4.170.0, Workerd 2026-11-29. The non-persistent Vercel Hobby Sandbox was explicitly stopped; no Linux session is currently running.
- The Linux smoke test exercised D1/R2 local emulator bindings and HTTP access controls. It did not connect to Cloudflare remote resources.
- No Cloudflare Preview/Production project or bindings were verified or changed. No Cloudflare connector was available in the connected integrations during this session.

## Important production gaps (must not be hidden)
- public/assets/config.js still has an empty googleClientId. The local smoke script uses only a fake test binding; real Google sign-in requires the correct public Client ID and authorized JavaScript origins for the deployed domain.
- Cloudflare Pages Preview remains unverified. Real D1 database and private R2 bucket resources/bindings, Preview variables and the deployed Functions have not been provisioned or verified in this work. The root wrangler.toml is intentionally not populated with invented resource IDs.
- Local R2/D1 emulation passes, but real private R2 storage and Cloudflare D1 are not yet connected. Antivirus/content inspection and automated cleanup of abandoned multipart uploads remain production hardening tasks.
- BSC checkout remains disabled (BSC_CHECKOUT_ENABLED=false). Merchant wallet, BSC RPC and MGA_PER_USDT must be reviewed/configured in the correct Preview environment before a non-live verification; this implementation targets BNB Smart Chain mainnet.
- The browser prepares a quote and accepts an external transfer hash; it does not send BEP-20 transactions automatically. No payouts, withdrawals, KYC, crypto custody or provider-native chargeback integration exist.
- Commission settlement, wallet accounting and reversal logic are implemented and locally tested, but no remote D1 migrations, live transfers or actual financial settlement have been performed.
- A green local build/test/smoke run is not equivalent to an authenticated Cloudflare Preview or production readiness.

## Next engineering steps
1. Set the correct Google OAuth Client ID and authorized origins for the actual Preview domain; keep the Client Secret out of the browser/repository.
2. Provision or identify the intended Cloudflare Preview D1 database and private R2 bucket, then configure bindings DB and MEDIA_BUCKET plus GOOGLE_CLIENT_ID. Inspect the remote database state and make a backup before any remote migration.
3. Publish the working branch only after reviewing and preserving its uncommitted changes; then create a Preview deployment (not Production) and run the real authenticated sign-in, seller upload, moderation review, paid-library download and media-access checks.
4. Keep BSC_CHECKOUT_ENABLED=false until Preview authentication, storage and financial review are complete. Configure/verify the merchant wallet, BSC RPC and MGA conversion rate before any approved payment test.
5. Complete upload scanning and abandoned multipart cleanup, review rate limits/observability, and document evidence. Production, payout, wallet transfer and live settlement remain disabled pending explicit authorization.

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

- Replaced the demo profile header with Google Identity Services sign-in UI. The public client ID is read from `public/assets/config.js`; the initial value is intentionally empty and must be set to the authorized OAuth web client ID.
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

## 2026-12-02 — Audit ciblé commissions et wallet (lecture seule)

- Vérification du dépôt avant audit: `main`, HEAD `d9243563535b49d746620dde412f548ab305bfac`, égal à `origin/main`; arbre de travail propre.
- Recherche exhaustive des écritures `commission_ledger`: aucune instruction `INSERT` ou `UPDATE` dans `functions/`; le ledger de commissions n'est donc pas alimenté par le paiement BNB.
- `POST /api/crypto/confirm` confirme actuellement la tentative et l'achat, puis écrit l'audit; son batch contient 3 instructions et aucune écriture de commission ou wallet.
- `GET /api/me/wallet` est en lecture seule: il agrège le wallet double-entry `posted`, les commissions `pending` et les retraits réservés. Il ne crédite pas les commissions `available` dans le solde.
- Aucun endpoint de remboursement/chargeback ni écriture `refunded`/`chargeback` n'a été trouvé dans `functions/`; la réversion des commissions n'est donc pas implémentée.
- Schéma actuel: `commission_ledger` n'a pas de contrainte unique empêchant plusieurs commissions originales pour un même achat/bénéficiaire/rôle. `wallet_transactions.idempotency_key` est unique; les triggers exigent des écritures wallet équilibrées avant le passage à `posted` et rendent les lignes wallet immuables.
- Règle d'intégration à respecter: résoudre le produit, son propriétaire, l'attribution de parrainage et l'administrateur depuis D1; calculer sur `net_paid_mga`; créer les lignes de commission et les écritures wallet dans la même transaction atomique que le passage de l'achat à `paid`; empêcher le replay par contraintes uniques/idempotence; prévoir les écritures inverses immuables pour remboursement/chargeback.
- Limite: cette étape est un audit sans modification fonctionnelle. L'intégration financière reste bloquée et aucun solde ne doit être présenté comme crédité sur la seule base de la confirmation blockchain.


## 2026-12-02 — Commission ledger, wallet MGA et reversals BNB (branche locale)
- Travail effectué sur la branche isolée `work/commission-ledger-bsc`, créée depuis `d9243563535b49d746620dde412f548ab305bfac`. Les modifications de la note d'audit précédente dans `PROJECT_STATUS.md` ont été conservées. Aucune modification de `main` ni de `origin/main`.
- Migration additive `0006_commission_settlement.sql`: ajout du wallet interne clearing MGA, adresse wallet expéditeur stockée sur la tentative crypto, unicité partielle des commissions originales par achat/bénéficiaire/rôle et des reversals, table `purchase_reversals`, triggers de validation des reversals, équilibre double-entry, devise/compte actif et interdiction de solde MGA négatif.
- `GET /api/me`: crée un code referral stable par membre. `POST /api/checkout`: résout le code depuis D1, refuse le code inconnu ou l'auto-parrainage et écrit `referral_attributions` avec l'achat.
- `POST /api/crypto/confirm`: idempotence sur le hash du paiement; refuse le replay sur une autre commande ou un autre hash; lit propriétaire, rôle admin, parrainage et montant net dans D1. Le batch de confirmation écrit l'achat, la tentative, les commissions et les entrées wallet double-entry avant de poster. Le montant admin prend le reliquat d'arrondi.
- Répartition appliquée: produit admin + affilié externe 50/50; vendeur tiers + affilié externe 50/25/25; vendeur auto-affilié ou sans affilié 50/50; produit admin sans affilié 100% admin.
- `GET /api/me/wallet` expose solde MGA posté, commission disponible, commission pending, réserves et historique. Le solde disponible inclut les commissions effectivement postées; la commission disponible est affichée séparément pour détail.
- `POST /api/admin/purchases/:id/reverse`: admin seulement. Refund complet vérifié sur BSC par transfert exact merchant→acheteur et 12 confirmations; chargeback enregistré par référence externe et raison approuvées par admin (pas d'intégration provider; BNB Chain n'a pas de chargeback natif). Les lignes originales passent à `reversed`, une ligne inverse unique est ajoutée et les écritures MGA sont inversées. Si le wallet ne couvre plus la commission, le trigger provoque un rollback de tout le batch.
- Vérifications locales: suite complète Node **89/89 PASS**; `npm run build` PASS; toutes les migrations 0001–0006 appliquées en SQLite mémoire; `scripts/verify-financial-ledger.py` PASS (journal équilibré, unicité doublons, reversal et rollback sur solde insuffisant); `git diff --check` PASS; syntaxe JS vérifiée.
- Hors périmètre/non activé: aucun bouton d'achat réel relié à Connect Wallet ni envoi BEP-20 depuis l'interface; aucun retrait/payout, transfert wallet, refund partiel ou provider externe de chargeback. Le compte clearing est technique.
- Aucun accès ou changement D1 distant, aucune clé/secret ajoutée, aucun paiement/refund live, aucun déploiement, commit, push ou merge effectué. Les variables `GOOGLE_CLIENT_ID`, `MGA_PER_USDT`, `BSC_PAYMENT_WALLET`, `BSC_RPC_URL`, bindings Cloudflare et revue des migrations distantes restent à configurer/vérifier avant toute activation.


## 2026-12-02 — Catalogue réel et interface de préparation checkout BNB (branche locale)
- Travail poursuivi sur `work/commission-ledger-bsc`; la base reste `d9243563535b49d746620dde412f548ab305bfac`. Aucun changement sur `main` ou `origin/main`.
- Le catalogue frontend n'utilise plus les produits seed de démonstration. Il charge `GET /api/products?limit=50&offset=0`, normalise les résultats D1, filtre par catégorie/recherche et n'affiche que les produits approuvés renvoyés par l'API. Une erreur d'API est montrée sans retomber sur de faux produits.
- Le bouton « Acheter » ouvre une préparation de checkout réservée à un membre connecté. Le formulaire utilise Connect Wallet EIP-1193 sur BNB Chain, code referral optionnel, clé idempotente, cotation serveur MGA→BSC-USD, montant MGA/token, réseau 56, contrat BEP-20, adresse marchand, expiration et identifiant de commande.
- Après un transfert manuel réalisé hors du site, le membre peut coller le hash. Le frontend appelle `POST /api/crypto/confirm`; le serveur revalide le reçu, le contrat, le montant, le wallet source et les 12 confirmations avant de débloquer la bibliothèque. Le frontend n'appelle jamais `eth_sendTransaction`; aucune phrase de récupération ni clé privée n'est demandée.
- Les cotations expirées ne sont plus réutilisées comme commandes actives: l'API renvoie 409 et le frontend renouvelle la clé d'idempotence à la prochaine demande.
- Protection renforcée: `BSC_CHECKOUT_ENABLED` doit être exactement `true` pour autoriser checkout et confirmation. Si variable absente ou différente, les endpoints renvoient 503 sans créer de commande ni régler le paiement. La variable n'a pas été activée; garder désactivée. Le réseau ciblé est BNB Smart Chain mainnet, pas un testnet; ne pas effectuer d'essai avec un wallet financé.
- Vérifications: tests ciblés 27/27 PASS; suite complète **99/99 PASS**; `npm run build` PASS; migrations 0001–0006 + script ledger SQLite PASS; `git diff --check` PASS; scan confirme absence de `eth_sendTransaction` dans `public/assets`; vérification DOM 57 IDs HTML/52 sélecteurs JS sans ID manquant, 20 IDs checkout/19 références; preview statique local index et module catalogue HTTP 200 (sans exécution Pages Functions).
- Limites restantes: l'interface ne signe/envoie pas le transfert automatiquement; aucun test E2E Cloudflare Pages/D1 réel, aucune migration distante, aucun vrai wallet payé, aucune transaction ou déploiement. Le catalogue demande 50 produits au maximum sur cette première version; pagination à ajouter si le catalogue dépasse cette limite.


## 2026-12-02 — Pagination catalogue et recherche serveur (branche locale)
- Pagination du catalogue terminée sur `work/commission-ledger-bsc`: récupération par pages de 50 via `limit`/`offset`; les pages suivantes s'ajoutent sans doublons, et le bouton « Charger plus » apparaît lorsque la page reçue est pleine.
- La recherche et les filtres de catégorie sont transmis à `GET /api/products` pour que les résultats correspondent à l'ensemble du catalogue, pas uniquement aux 50 premiers produits. Les changements de filtre/recherche réinitialisent la pagination; les requêtes précédentes sont annulées et les réponses obsolètes ignorées. En cas d'échec d'une page suivante, un bouton de reprise est affiché sans perdre les produits déjà chargés.
- Tests ajoutés pour la construction des URLs paginées, l'encodage catégorie/recherche, la fusion dédoublonnée, le reset de catalogue, la détection de page suivante, l'échappement SQL des jokers et les bornes `limit`/`offset`.
- Vérifications locales: suite Node complète **104/104 PASS** en série; `npm run build` PASS; migrations 0001–0006 et vérificateur financier SQLite PASS; `node --check` pour les deux modules JS PASS; `git diff --check` PASS; DOM: 58 IDs HTML, 52 sélecteurs JS statiques, aucun ID manquant; aperçu statique `index.html` et modules catalogue HTTP 200.
- Limites inchangées: l'aperçu HTTP ne lance pas les Cloudflare Pages Functions; aucun test E2E Cloudflare/D1, aucune migration distante et aucun déploiement. `BSC_CHECKOUT_ENABLED` reste désactivé; aucun paiement ou transfert live effectué.
- Git: branche `work/commission-ledger-bsc`; HEAD et `origin/main` restent `d9243563535b49d746620dde412f548ab305bfac`; aucune commit, push, merge ou modification de `main`.


## 2026-12-02 — Préparation Cloudflare Pages local / Preview
- Audit réalisé sur `work/commission-ledger-bsc`: `wrangler.toml` racine ne déclare intentionnellement ni binding D1 ni binding R2, car aucun ID de ressource Cloudflare n'est présent dans l'environnement; aucun fichier `.dev.vars`, `.env`, `.env.local` ou `.env.production` trouvé. L'audit n'a affiché aucune valeur de secret.
- `wrangler` n'est pas disponible sur le PATH ni dans les binaires du projet/cache npm. La requête de métadonnées `npm view wrangler version` n'a pas répondu; elle a été arrêtée sans installer de package et sans modifier `package.json`/lockfile. Stockage observé: 92% utilisé, environ 10 GiB libres.
- Le tableau Cloudflare `https://dash.cloudflare.com/` ne s'est pas initialisé via Opera Browser Connector (tab not ready après 10 s); aucune configuration Dashboard Preview ni aucune identité Cloudflare n'a été lue ou changée.
- Configuration séparée `wrangler.local.toml` ajoutée pour émulation locale uniquement: placeholder D1 `DB`, bucket R2 local `MEDIA_BUCKET`, migrations `./migrations`, et `BSC_CHECKOUT_ENABLED=false`. Ne pas utiliser ce fichier pour `pages deploy` ni avec `--remote`; `wrangler.toml` racine est conservé inchangé.
- `GET /api/health` existait déjà et demeure inchangé. Tests dédiés ajoutés pour son statut 200, `Cache-Control: no-store`, et absence de réflexion de valeurs d'environnement sensibles. Le endpoint est un contrôle de liveness uniquement; le contrôle D1 se fait par `GET /api/products`, et R2 par le flux média authentifié local.
- `CLOUDFLARE_SETUP.md` décrit désormais les commandes locales `npx wrangler d1 migrations apply digital-learning-marketplace-local --local --config wrangler.local.toml` et `npx wrangler pages dev --config wrangler.local.toml`, distinctes du serveur statique `npm run dev`.
- Blocage pour le vrai Cloudflare Preview E2E: accès Dashboard/CLI absent, bindings Preview `DB` et `MEDIA_BUCKET` non vérifiés, variables Preview non vérifiées. Aucune migration distante, modification de bindings, configuration de secrets, déploiement, paiement ou accès production effectué.

## 2026-12-02 — Tentative d'exécution Pages locale sur Android/Termux
- Vérification du runtime: Node `v26.4.0` rapporte `process.platform=android`, `process.arch=arm64`; le projet est sur Android 8.1 / Termux.
- Tentative isolée `npx --yes wrangler@4.55.0 --version`: installation du CLI interrompue avec code 1 au script `workerd@1.20251213.0 postinstall` (code 1). Le journal npm confirme que `sharp` et `esbuild` ont terminé, mais pas `workerd`; Wrangler Pages Dev ne peut donc pas être déclaré opérationnel dans ce runtime Android.
- Test de contournement via Debian `proot-distro login debian`: le runtime proot échoue avant démarrage avec `tracee/event.c:714 ... IS_IN_SYSENTER(tracee)` et signal 6. Aucun paquet système ni projet n'a été modifié par cette tentative.
- Le registre npm répond et les métadonnées Wrangler 4.55.0 sont accessibles; la limitation observée est le runtime natif Workerd / compatibilité Android, pas une panne générale du réseau.
- Conséquence: ne pas prétendre que Pages Functions ont été lancées localement. Les handlers restent couverts par les tests Node avec bindings simulés; les migrations et le ledger restent validés sur SQLite isolée. Le vrai Preview Cloudflare demeure BLOCKED tant que les bindings et l'accès au compte Cloudflare ne sont pas vérifiés.
- Sécurité: `BSC_CHECKOUT_ENABLED=false`; aucune migration distante, modification D1/R2, configuration de secret, connexion wallet, paiement, déploiement ou opération de production n'a été effectuée.

## 2026-12-02 — Runtime Pages Functions voasedra amin'ny Linux Sandbox
- Root cause voamarina: Android/Termux (android/arm64, kernel 4.4.103, Bionic) no tsy nahafahan'ny Workerd Linux ARM64 nihazakazaka; ny binaires Workerd teo aloha dia nifarana tamin'ny Bus error (code 135), ary ny proot Debian tsy tafavoaka tamin'ny IS_IN_SYSENTER. Tsy olana mila fanovana kaody izany.
- Tontolo hafa nampiasaina: Vercel Hobby Linux Sandbox misaraka, Ubuntu 26.04 x86_64, kernel 6.18.56, glibc 2.43, Node 24.22.3/npm 11.19.1. Wrangler 4.170.0 sy Workerd 2026-11-29 dia tafapetraka sy niasa.
- Nafindra tao amin'ny sandbox ny working tree 63 files, miaraka amin'ireo modifications sy untracked files. Tsy nafindra ny .git, node_modules, .env*, .dev.vars*, na private-key files. Ny source tree ao amin'ny Termux dia tsy novaina tamin'ny transfert.
- Fanamarinana ao amin'ny Linux: npm test 106/106 PASS; npm run build PASS; scripts/verify-financial-ledger.py PASS ho an'ny migrations 0001–0006, balanced double-entry, idempotence, reversal ary atomic rollback; node --check PASS; an-toerana git diff --check PASS.
- Wrangler Pages E2E local: / HTTP 200; /api/health HTTP 200; rehefa nampiharina tamin'ny SQLite local emulator ny migrations 0001–0006, /api/products HTTP 200 (items: []). Notsapaina tamin'ny endpoint vonjimaika tao amin'ny sandbox ihany koa ny tena bindings DB sy MEDIA_BUCKET: D1 query + R2 put/get/delete dia namaly HTTP 200 sy ok:true.
- Fanitsiana fampandehanana hita: Wrangler 4.170.0 pages dev dia tsy manaiky custom config path amin'ny --config wrangler.local.toml. Natao tao amin'ny sandbox ihany ny wrapper directory misy copie an'io local config io antsoina hoe wrangler.toml, miaraka amin'ny symlinks mankany amin'ny dist, functions, migrations. Tsy nosoloina na novaina ny wrangler.toml ao amin'ny repository.
- Ny migrations dia natao tamin'ny D1 --local sy --persist-to ao amin'ny sandbox ihany. Tsy nisy --remote, D1/R2 Cloudflare lavitra, deployment, payment, wallet transfer, commit, push na merge.
- Ny Vercel project learning-marketplace-linux-lab dia noforonina misaraka, tsy mifandray amin'ny Git repository, tsy manana deployment (latestDeployment=null). Hobby plan no voamarina. Ny sandbox session dia persistent=false, voafetra 20 minitra ary tapitra ho azy; consumption voarefy: 57.481 s active CPU (eo amin'ny 0.016 CPU-hour) sy 0.667 GB-hour memory. Tsy misy session mandeha intsony.
- Git ao amin'ny Android dia tsy niova: branch work/commission-ledger-bsc, HEAD d9243563535b49d746620dde412f548ab305bfac; working tree efa nisy modifications/untracked files dia mbola voatahiry. Backup patch SHA-256 d83e2ae14506764a9a26fad48e92869ca2e57c00f9bc762aa5de61c05e53d6d8; archive transfert SHA-256 62f322633d34298c8a68436c4b2bc8aa67ad496ef45f024ab4acb6e59265d293. package.json sy package-lock.json tsy novaina. BSC_CHECKOUT_ENABLED=false mbola voatahiry.

## 2026-12-02 — Correction du runbook Wrangler local
- Après vérification de Wrangler 4.170.0, CLOUDFLARE_SETUP.md a été corrigé: pages dev refuse --config avec un chemin personnalisé. Le guide utilise désormais un répertoire wrapper temporaire contenant une copie locale de wrangler.local.toml nommée wrangler.toml, avec symlinks vers dist, functions et migrations; toutes les commandes D1/Pages restent explicitement --local.
- Le commentaire d’en-tête de wrangler.local.toml a été corrigé pour décrire cette méthode et éviter l’ancienne commande invalide. Validation: bloc shell du guide passe bash -n; aucune occurrence de l’ancienne commande --config wrangler.local.toml; git diff --check PASS.

## 2026-12-02 — Smoke test Pages local et contrôle d’accès HTTP
- Ajout du script scripts/smoke-pages-local.sh (exécutable) pour répéter les vérifications Pages Functions sous Linux/Workerd. Il refuse explicitement Android/Termux (code 2), vérifie que BSC_CHECKOUT_ENABLED reste false, construit dist, crée un wrapper temporaire avec une copie locale de la configuration et des Functions, applique les six migrations D1 en mode --local, puis démarre Pages.
- Le script utilise un Client ID factice réservé au test local, sans appeler Google et sans secret réel. Il valide HTTP 200 pour /, /api/health et /api/products, exécute un D1 SELECT et un cycle R2 put/get/delete sur une clé temporaire unique, puis valide HTTP 401 sans jeton pour /api/me, /api/me/purchases, /api/me/wallet, /api/admin/moderation, les routes de média, POST /api/products, /api/checkout, /api/crypto/confirm et le reversal admin. L’endpoint de smoke temporaire est créé dans une copie de functions dans le wrapper, jamais dans le dépôt source.
- Exécution réelle du script dans le Vercel Linux Sandbox (Ubuntu 26.04 x86_64, Wrangler 4.170.0 / Workerd 2026-11-29): exit 0, tous les contrôles PASS. Migrations 0001–0006 appliquées sur D1 local uniquement. Le wrapper temporaire et le serveur sont nettoyés à la sortie du script.
- Tests re-vérifiés dans ce sandbox: npm test 106/106 PASS; npm run build PASS. bash -n scripts/smoke-pages-local.sh PASS. Test de garde sur Android/Termux: le script s’arrête avant build/installation et affiche BLOCKED avec code 2, comme attendu.
- CLOUDFLARE_SETUP.md décrit maintenant le script plutôt qu’une séquence de commandes pages dev --config qui ne fonctionne pas sous Wrangler 4.170. Le script ne fait aucun accès Cloudflare distant, ne déploie rien et n’active aucun paiement.
- L’API Google reste volontairement non configurée dans public/assets/config.js (googleClientId vide). Le binding factice n’est utilisé que dans les tests HTTP sans authentification. En test sans GOOGLE_CLIENT_ID configuré, les routes authentifiées renvoient 503 de configuration; avec le binding factice, l’absence de token est correctement refusée en 401. Il faut utiliser le vrai Client ID autorisé pour le domaine et vérifier son origine OAuth avant l’authentification réelle.
- Le sandbox Linux a été arrêté explicitement après les tests. Aucune session ne tourne; aucun secret, D1/R2 distant, déploiement, transaction, commit, push ou merge n’a été créé.

## 2026-12-02 — Fanamarinana OAuth sy Cloudflare Account
- Nohamarinin'ny Desktop Commander fa online ny fitaovana Android/Termux, ary voamarina indray fa mbola ao amin'ny branch `work/commission-ledger-bsc`, HEAD `d9243563535b49d746620dde412f548ab305bfac` ny working tree. Mbola misy modifications sy untracked files; tsy nisy reset, stash, clean, commit na push.
- Nosivanina ny rakitra OAuth JSON 4 tao amin'ny Download tamin'ny famoahana metadata tsy ahitana Client Secret. Tsy mifanaraka amin'ny Académie Numérique izy ireo: roa ho an'ny Mada Commander (`gen-lang-client-0645514427`, callback mada-commander-public-mcp.vercel.app), roa ho an'ny Nanou Cyber Defense AI (`nanou-cyber-ai-preview`, origins nanou-cyber-defense*.vercel.app). Tsy nisy Client ID azo porofoina fa an'ity repository ity; tsy nampidirina tao amin'ny source na config.
- `public/assets/config.js` dia mbola mitazona `googleClientId: ""`. Tokony hamorona na hamantatra OAuth Web Client natokana ho an'ny domaine Preview marina, miaraka amin'ny authorized JavaScript origins mifanaraka aminy; tsy tokony hampidirina ao amin'ny browser na repository ny Client Secret.
- Cloudflare Dashboard session dia voamarina fa tafiditra amin'ny account-n'ny user. Ny pejy D1 dia naneho `You have no D1 Databases`, total 0/10. Tsy mbola misy D1 resource azo ampifandraisina amin'ny binding `DB`.
- Ny fanokafana pejy R2 tao amin'ny Opera Browser Connector dia tsy namaly tao anatin'ny fe-potoana, ka tsy mbola voamarina ny fisian'ny R2 buckets. Tsy lazaina ho tsy misy izy ireo raha tsy misy porofo fanampiny.
- Tsy misy Wrangler executable ao amin'ny Termux PATH, tsy voafaritra ho dependency ao amin'ny `package.json`, ary ny `~/.config/.wrangler` dia nisy logs sy metrics ihany. Tsy nisy CLI authentication na API request natao.
- Tsy nisy Cloudflare D1/R2 resource noforonina, remote migration, Pages deployment, Google OAuth configuration, payment, wallet transfer, commit, push na merge natao. `BSC_CHECKOUT_ENABLED=false` dia mitoetra.
- Next: mamorona/hamantatra Google OAuth Web Client natokana ho an'ny Preview domain sy authorize origin marina; avy eo manamboatra D1 sy private R2 Preview resources/bindings rehefa hita amin'ny Dashboard ny antsipiriany. Atao backup sy review aloha ny migrations alohan'ny fampiharana amin'ny remote D1. Preview ihany no kendrena, tsy Production.

## 2026-12-02 — R2 subscription sy Dashboard access
- Nohamafisina tao amin'ny Cloudflare Dashboard fa mbola eo amin'ny onboarding page "Get started with R2" ilay account; tsy mbola nisy bucket list azo jerena. Ny onboarding dia mampiseho $0.00 due now sy 10 GB/month free, nefa misy $0.015/GB/month rehefa mihoatra ny free tier ary milaza mazava fa auto-renew ny subscription ary azo billed amin'ny payment method rehefa misy usage. Tsy notsindriana ny "Add R2 subscription to my account" satria manetsika subscription misy auto-renew/usage billing izany; tsy azo heverina ho free tsy misy fepetra.
- D1 Dashboard dia mbola mampiseho 0/10 database sy "You have no D1 Databases". Nisy link mankany amin'ny Create Database, saingy tsy namaly ny Browser Connector rehefa nanokatra ny form. Tsy nisy resource noforonina.
- Opera Browser Connector dia niverina timeout 30s tamin'ny famakiana tab sy navigation amin'ny Dashboard/Preview. Tsy nampiasaina ny cookies/session token, tsy nisy credential nalaina.
- Ny D1/R2 Preview setup dia mijanona BLOCKED: mila mamorona D1 resource ao amin'ny Dashboard rehefa afaka mamaly ny UI; R2 mila manamarina ny free subscription terms sy manaiky ny auto-renew/usage billing ao amin'ny account. Tsy nampandeha izany aho.

## 2026-12-02 — Revalidation sérielle sur Termux
- Après l'échec des tentatives concurrentes sous pression mémoire, la suite Node a été relancée en série avec `node --test --test-concurrency=1 tests/*.test.mjs`.
- Résultat vérifié dans le journal local: **106 tests, 106 PASS, 0 fail, 0 skipped**, durée 141.3 s. Cette exécution sérielle évite la concurrence mémoire observée lors du premier lancement.
- `npm run build` a également terminé avec `Build OK: public/ copied to dist/` (exit code 0).
- `scripts/verify-financial-ledger.py` a validé les migrations 0001–0006, le journal double-entry équilibré, l'idempotence des commissions/reversals et le rollback atomique en cas de solde insuffisant.
- `git diff --check` PASS. Branche `work/commission-ledger-bsc`, HEAD `d9243563535b49d746620dde412f548ab305bfac`; modifications locales et fichiers non suivis préservés. Aucun commit, push, déploiement, migration distante ou paiement réel.
- Les blocages d'infrastructure restent inchangés: D1 Cloudflare absent, R2 non provisionné (abonnement à valider), OAuth Web Client propre au domaine Preview manquant. `BSC_CHECKOUT_ENABLED` reste désactivé.
