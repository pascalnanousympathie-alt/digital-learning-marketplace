## Audit noms de secrets Cloudflare Preview — 10 décembre 2026, 08:34 UTC

- Preview secret names/types confirmed without reading values: `B2_KEY_ID`, `B2_APPLICATION_KEY`, `MEDIA_SCAN_CALLBACK_SECRET`, `TURNSTILE_SECRET_KEY`; plain vars `B2_BUCKET`, `B2_S3_ENDPOINT`.
- `MEDIA_SCAN_RUNNER_SECRET` is absent from Preview configuration. The existing B2 application keys' permissions were not inspected and must not be reused as the scanner key.
- GitHub Actions secrets/variables cannot be inspected with the available connection; dedicated B2 `readFiles` key and runner/callback secrets on Actions remain unconfirmed.
- Preview Pages has D1 binding `DB`, no R2 binding; Production has no D1 binding. No secret values read/copied/changed, no B2 object read, no D1 write or real scan.

---

## Mise à jour architecture scanner — 10 décembre 2026

PR #142 (Draft, non fusionnée) remplace l'ancien plan `MEDIA_SCAN_DISPATCH`/scanner Service Binding par un workflow GitHub Actions hosted runner éphémère. Aucun host permanent ni Service Binding dispatcher n'est requis. Le workflow est limité à `main`, schedule/manual, gated par `PRIVATE_MEDIA_SCAN_ENABLED=true`; les cinq prérequis runner/callback/B2 sont vérifiés avant claim. B2 accepte exactement `readFiles`, un bucket privé et le préfixe `products/`. Un callback HMAC libère le lease si l'installation ClamAV/FFprobe échoue. `scan clean` ne publie pas le produit.

L'origine active du scanner est `https://feat-github-actions-private.academie-numerique-preview.pages.dev`, alias de la branche PR #142. L'ancien alias `preview.academie-numerique-preview.pages.dev` correspond à la branche `preview` (HEAD `66f59f8d...`, 8 décembre). La comparaison GitHub avec le code scanner est `diverged` : la branche preview contient 23 commits absents du scanner branch, et le scanner branch contient 180 commits absents de preview. Ne pas fast-forward, reset, force-push ou écraser l'une des branches. Le scanner utilise son propre alias; ne pas supprimer sa branche. L'OAuth client existant est confirmé pour l'ancien Preview origin; ne pas créer un nouveau client ni demander un origin change. Admin E2E sur le nouvel alias reste non vérifié et exige une décision du propriétaire sur l'alignement Preview. Cloudflare metadata confirme l'alias; HTTP smoke reste non vérifié à cause du Browser Rendering 429 et Opera timeout.

CI sur le code PR #142 : Linux push/PR #1927/#1928, **341/341 PASS**; Cloudflare Preview deployment `d1df8370-9bc8-4e68-814a-6026c325895e` SUCCESS. Aucun job D1, objet B2 ou média privé transféré; aucun scan réel. Secrets, seller consent, privacy/processor review et activation restent BLOCKED.

Les anciennes mentions historiques ci-dessous de `MEDIA_SCAN_DISPATCH`/host scanner décrivent les audits antérieurs; elles ne sont plus des exigences de l'architecture retenue. La migration 0009 D1 drift reste séparée et non réconciliée; ne pas re-appliquer ni supprimer une migration.

---

# Checkpoint vérifié — 10 décembre 2026, 04:50 UTC

- Main inchangé : `a9c68a2b68b5a4a496521a391a5f84148ff53881`; PR #140 reste Draft; dernier commit documentaire observé `3218f185907804e2106ee384eb3f680f1e0d95dd`.
- Instructions anti-duplication sauvegardées sur la branche PR #140. OAuth settings déjà confirmés par l'utilisateur (Issue #38, 7 décembre) : Web Client existant, External, Published/In production, Preview origins configurés. Ne pas redemander de réglage OAuth ni créer un client.
- CI #1788 / run `48474600756` sur le code inchangé : 322/322 PASS, 0 fail; schema/ledger, JS syntax, build SUCCESS. Les derniers commits sont des mises à jour documentaires uniquement.
- Dernier Preview confirmé SUCCESS : `227dffdc-9e75-450b-b1e5-9dbef14e192a` (commit `700e318...`). Le déploiement du dernier checkpoint documentaire était encore `active` au dernier relevé.
- Turnstile implementation is already in main (login + seller widgets, public sitekey only, server-side Siteverify/action/hostname fail-closed). Issue #41 remains open only for human challenge, Google sign-in and authenticated RBAC E2E.
- Preview contains `GOOGLE_CLIENT_ID` and existing Turnstile configuration; no Papi Sandbox credentials. No duplicate Turnstile widget or OAuth origin.
- D1 migration 0009 drift remains documented; no rollback/write. No approved product, no live scan service/B2 read-only key; KYC/payout not configured.
- PR #5 seller billing remains Draft/unapproved. Production, live payment, wallet transfer, payout and paid services untouched.

---


# Audit D1 — 9 décembre 2026, 21:07 UTC

- Cloudflare audit log : 7 D1 `database.query` POST réussis dans la fenêtre du 5 décembre 15:10–15:30 UTC, actor context OAuth/user.
- Une requête à 15:19:55.792 UTC précède de 0,729 s l'enregistrement de migration 0009. Le log ne contient pas le SQL/body; l'acteur exact n'a pas été consulté. Corrélation forte, pas attribution définitive.
- CI GitHub ne lance pas de migration D1 distante; son vérificateur travaille sur SQLite local.
- PR #140 head `3617212...`: CI #1772, 322/322 PASS. Preview `5dbc0cec`: cinq étapes success.
- Voir `PROJECT_STATUS.md` pour les détails, les limites de preuve et les gates.

---

# Vérification Preview — 9 décembre 2026, 21:00 UTC

- Preview PR #140 `d7d4aecc` : cinq étapes Cloudflare success. Opera Browser Connector a confirmé le titre, l'UI française, `NON CONNECTÉ` et un catalogue vide.
- `/api/health` : ok, D1/B2 configured, scanner/dispatch not-configured, payments disabled.
- `/api/products` : items vides. `/api/me` et `/api/admin/moderation` demandent une authentification. `/api/config` indique Papi Sandbox et BSC désactivés.
- Le widget Turnstile affiche « Verification failed » dans le navigateur automatisé; aucun code d'erreur n'a été capturé. Ne pas contourner le challenge; test humain requis.
- Les onglets Google Cloud Console Credentials et Papi Dashboard login sont ouverts dans Opera pour les actions de l'utilisateur. Aucun login/OTP/secret lu.
- Voir `PROJECT_STATUS.md` pour le constat D1 migration 0009, les limites et les références officielles.

---

# Checkpoint opérationnel — 9 décembre 2026, 20:52 UTC

> Voir `PROJECT_STATUS.md` pour le détail et les preuves du constat D1 Preview.

- GitHub `main` : `a9c68a2b68b5a4a496521a391a5f84148ff53881`; CI #1764 / run `48394694835` : succès sur ce SHA, 322/322 tests PASS selon le relevé de cette série.
- PR #5 reste Draft/non-mergeable et non approuvée : aucun débit automatique MGA, diversion de commission, cron ou Worker de facturation activé.
- Cloudflare Pages Preview : dernier deployment API `54709465` en succès; son HTTP smoke n'a pas été revalidé car Browser Rendering a renvoyé 429 et Retry-After 11 117 s. Le précédent smoke vérifié reste `be565a61`.
- **D1 Preview drift :** migration `0009_seller_storage_billing.sql` enregistrée appliquée le 5 décembre, mais absente de `main`; tables accounts=0, invoices=0, policy_settings=1 (effective_at 2026-12-05T15:19:56.521Z). Aucune écriture ou correction DB effectuée. Voir le checkpoint supérieur de `PROJECT_STATUS.md`.
- D1 autres données : users=2, product=1 rejeté, media=1 rejeté; aucun achat, scan, tentative Papi, transaction wallet ou retrait.
- BLOCKED : Auth E2E, Papi Sandbox E2E, KYC/compliance/payout, scanner privé et catalogue approuvé.
- Aucun secret lu, aucun fichier privé transféré, aucune opération financière, paid plan ou modification Production.

---

# Checkpoint opérationnel — 9 décembre 2026, 20:06 UTC

> Les preuves détaillées et les gates restent dans PROJECT_STATUS.md.

- Main au début du checkpoint : 1c275fd7f32dec9d916045aa6fe8aa5262363d09; PR #137 et #138 fusionnées.
- CI main #1758 / 48393264536 : 322/322 PASS, 0 fail; migrations/ledger, JS syntax, build OK.
- Preview applicatif réellement smoke-testé avec Cloudflare Browser Run : https://be565a61.academie-numerique-preview.pages.dev. Home 200; /api/health 200 (D1/B2 configured, scanner/dispatch not-configured, payments disabled); /api/products 200 mais items=[]; /api/me 401; /api/admin/moderation 401; /api/config 200 (Papi Sandbox false, BSC false).
- Main commit n'a pas de Preview success confirmé; main deployment entry b163e7ff marquée environment=production reste queued/idle avec production_deployments_enabled=false. L'ancien da1f1528 est toujours non-configuré et intouché.
- D1 Preview migrations 0001–0019; users=2 KYC not_started; product/media 1 rejected chacun; aucune inspection/scan/purchase/Papi attempt/wallet transaction/withdrawal. SELECT-only, changed_db=false, rows_written=0.
- BLOCKED : Auth E2E (Google consent/Turnstile non terminé), Papi Sandbox E2E (credentials absentes + aucun produit approved), KYC/payout (dossier/provider/limites absents), scanner privé (binding/service ClamAV+FFprobe/B2 readonly key absents).
- Live View Browser Run éphémère créé avec allowlist de domaines Académie Numérique + Google Identity + Turnstile, 5 min; token non stocké. Human sign-in/challenge non effectué.
- PR #5 seller storage billing reste Draft/non-mergeable et non approuvée; pas de merge/cron/auto-debit.
- Aucun secret lu, fichier privé transféré à un runner, paiement réel, mouvement wallet, payout, plan payant ou Production config changé.

---
# Checkpoint opérationnel — 9 décembre 2026, 20:00 UTC

> Ce checkpoint remplace le résumé précédent. Les détails E2E, les preuves et les blocages se trouvent dans PROJECT_STATUS.md.

- GitHub main : c82d110924c512ec94c212c1358bdfe2f62acc10; PR #137 fusionnée.
- GitHub Actions #1750 / 48391687303 sur ce SHA : 322/322 tests PASS, 0 fail; migration/ledger, JS syntax et build SUCCESS.
- Dernier Preview véritablement déployé avec succès : https://be565a61.academie-numerique-preview.pages.dev (ancienne branche documentaire, commit 0ed9208...). Aucun Preview réussi confirmé pour main c82d110.
- Cloudflare a créé l'entrée main b163e7ff... comme environment=production, mais stage queued/idle; production_deployments_enabled=false. Ce n'est pas un déploiement exécuté. L'ancien da1f1528 reste non configuré et intouché.
- D1 Preview migrations 0001–0019; users=2 KYC not_started, product=1 rejected, media=1 rejected; 0 inspections, scan jobs, purchases, Papi attempts, wallet transactions et withdrawals. Audit SELECT-only, changed_db=false, rows_written=0.
- Gates BLOCKED : Auth E2E (human Google consent/Turnstile non effectué), Papi Sandbox E2E (credentials Sandbox absentes et aucun produit approved), KYC/compliance/payout (KYC/provider/risk limits non définis), scanner privé (Service Binding, ClamAV/FFprobe privé et clé B2 read-only absents).
- PR #5 seller storage fee reste Draft/non mergeable; misy auto-debit MGA wallet sy diversion de commission tsy mbola nekena. Tsy atao deploy/cron/activation.
- Tsy misy secrets novakiana, media privé nafindra tamin'ny runner, real payment, wallet movement, payout, paid plan, na Production config novaina.
- Custom Cloudflare Agent tsy noforonina: tsy manala Google consent/Papi app prerequisites/KYC legal decisions na scanner host; raha hatsangana any aoriana, secrets Worker bindings ihany, tool allowlist sy audit.
- Mada Commander personal plugin exists but not installed in ChatGPT; Desktop Commander Pascal online device is Android/Termux and not used; Opera content/screenshot timed out.

---
# Checkpoint opérationnel — 9 décembre 2026, 19:35 UTC

> Ce checkpoint remplace les résumés plus anciens de ce README. Le détail des blocages, des ressources et des preuves figure dans `PROJECT_STATUS.md`.

- GitHub `main` reste au HEAD `93c8f2c8b270af7a9725f396244026976278fa26`; la documentation mise à jour est dans PR #137 (Draft, non fusionnée), branche `docs/chatgpt-project-instructions-refresh-20261209`, HEAD `6b5a7d143a66424355a74aeb9b9e49aefcfbd475`.
- GitHub Actions #1745 sur le HEAD PR : **322/322 tests PASS, 0 fail**; migrations/ledger, JS syntax et build SUCCESS.
- Cloudflare Pages Preview pour ce HEAD : `https://452dee4f.academie-numerique-preview.pages.dev`, deployment `452dee4f-610a-403b-878a-b2d924c374df`, toutes les étapes SUCCESS à 19:37:01 UTC. Le smoke HTTP/browser de ce deployment n'est pas encore confirmé. Smoke HTTP/browser du nouveau deployment non confirmé.
- D1 Preview migrations 0001–0019; users=2 KYC `not_started`, product=1 rejected, media=1 rejected; zéro achat/Papi attempt/scan job/wallet transaction/withdrawal. Contrôles D1 SELECT-only, `changed_db=false`, `rows_written=0`.
- Gates encore BLOCKED : Auth E2E (consentement + challenge humain), Papi Sandbox E2E (credentials Sandbox absents et aucun produit approved), KYC/compliance/payout (provider/règles/limites absents), scanner privé (Service Binding, service ClamAV/FFprobe et clé B2 read-only absents).
- Pas de téléphone/Termux, données privées transférées, secrets lus, paiements réels, mouvements wallet, plan payant ou modification Production.
- Le déploiement historique étiqueté Production `da1f1528` demeure non configuré et inchangé; `production_deployments_enabled=false`.

---

# Académie Numérique — état opérationnel le plus récent (9 décembre 2026, 18:30 UTC)

> **Correction Production (9 décembre, 18:36 UTC) :** Cloudflare a un ancien déploiement ad_hoc marqué `production`, créé le 8 décembre depuis le commit `3dba2b9...`: `https://da1f1528.academie-numerique-preview.pages.dev`. GET vérifié : homepage 200, health 200 mais D1/B2 `not-configured`, products 503 (DB binding absent), routes auth 503. `production_deployments_enabled=false` bloque les nouveaux déploiements automatiques; cela ne supprime pas ce déploiement historique. Il n'est pas prêt à la production et n'a pas été modifié. Voir `PROJECT_STATUS.md`.

> Ce checkpoint prévaut sur les anciens snapshots conservés plus bas. Source de vérité : dépôt GitHub privé, code/migrations, CI, configuration Cloudflare Preview et vérifications D1/HTTP datées.

- Dépôt : `pascalnanousympathie-alt/digital-learning-marketplace`; branche `main`; HEAD contrôlé `b868bcf65c4a38444868903cd7c9652dcf7b56ab`.
- PR #121 (lease recovery), #122 (UI premium), #125 (PWA/responsive) et #134 (upload média universel/callback scanner) fusionnées. PR #134 : merge `b16f8e5...`, 27 fichiers, 75 commits.
- CI main #1720 / run `48371189320` sur le HEAD exact : **322/322 tests PASS, 0 fail**; migrations/ledger, syntaxe JS et build PASS; `Build OK`.
- Pages Preview : `https://62e5b883.academie-numerique-preview.pages.dev`, cinq étapes Cloudflare SUCCESS. Smoke HTTP Termux le 9 décembre à 18:30 UTC : home 200, health 200, products 200 (`items=[]`), routes privées sans identité 401. Ce n'est pas un E2E authentifié.
- Cloudflare project `academie-numerique-preview` : source GitHub correcte, Preview activé, `production_deployments_enabled=false`. Aucun déploiement Production autorisé.
- D1 Preview `digital-learning-marketplace-preview`, migrations 0001–0019. 2 users (KYC not_started), 1 product rejected, 1 media rejected; 0 inspections, scan jobs, multipart uploads, purchases, Papi attempts, wallet transactions et withdrawals. Foreign-key check vide; SELECT-only, 0 écritures.
- Scanner réel : PR #142 implémente une queue GitHub Actions éphémère sans binding `MEDIA_SCAN_DISPATCH` ni host ClamAV permanent. Activation **BLOCKED** par les secrets runner/callback/B2 read-only, la Preview runner secret, le repository gate et privacy/seller consent. Aucun scan B2 réel; pending/rejected restent privés.
- Auth E2E **BLOCKED** : code OIDC/Turnstile testé, mais login/consentement/challenge humain non exécuté.
- Paiement E2E **BLOCKED** : intégration Papi Sandbox et tests synthétiques présents, mais compte/credentials sandbox manquants; BNB désactivé, paiements réels désactivés.
- Retraits **BLOCKED** : KYC non commencé, limites/compliance/payout sandbox absents; aucun payout automatique ou réel.
- Seule PR ouverte : #5 seller-storage billing, Draft/non activée. Ne pas activer cette facturation.
- Checkout Termux local toujours sur `work/commission-ledger-bsc`, HEAD `1863d565...`, clean; checkout distinct de GitHub `main`, laissé intact.
- Aucun secret lu, aucun média privé envoyé à un tiers, aucun mouvement financier, aucune offre payante ni changement Production durant cette session. Un ancien déploiement ad_hoc marqué Production existe, mais son D1/B2/auth sont non configurés; il n'est pas prêt et reste inchangé.

## Exécution restante
1. Utiliser `docs/CLOUDFLARE_AGENT_PROMPT.md` pour le diagnostic Preview et l'étude scanner privé réellement gratuit.
2. Effectuer OAuth/Turnstile manuellement via le propriétaire, puis finir le smoke authentifié.
3. Configurer Papi Sandbox et terminer les tests de checkout sans argent réel.
4. Fermer les gates KYC/compliance/risk/limits avant toute phase de retrait.
5. Garder les médias non inspectés privés et toute action financière/Production désactivée jusqu'à revue/autorisation distincte.

---

## État vérifié — 9 décembre 2026, après fusion UI #122 et PWA #125

- `main` = `886600cd5cebe018494c7e69d0d95ece915bf9f4`. PR #119 (documentation), #121 (lease recovery), #122 (UI premium) et #125 (PWA + responsive header) sont fusionnées. PR #118 et #120 sont fermées comme remplacées. PR #123 est le présent checkpoint documentaire; PR #5 seller-storage billing reste Draft.
- CI pré-merge PR #122 #1549 : 308/308 PASS, build OK; CI pré-merge PR #125 #1575 : 310/310 PASS, build OK, migrations/foreign keys, Papi sandbox settlement/reversal et financial invariants PASS. CI post-merge main #1551 pour #122 : 308/308 PASS. Le run post-merge #125 n'était pas encore visible au moment de ce snapshot.
- Preview UI #122 : `https://77fb5c93.academie-numerique-preview.pages.dev/`, deployment `77fb5c93-5f14-42a0-b2f4-8254f0f516fa`, cinq stages SUCCESS.
- Preview PWA #125 : `https://ca6dfba0.academie-numerique-preview.pages.dev/`, deployment `ca6dfba0-0b90-48f7-a0d4-5b67353693a4`, cinq stages SUCCESS.
- UI/PWA : thème clair/sombre, navigation mobile accessible, manifest, icônes SVG/PNG 192/512, bouton d'installation conditionnel, sans service worker ni cache offline. Le breakpoint header/menu est maintenant 980 px avec un test à 950 px. Le hero/catalogue de main est conservé.
- D1 Preview relu en SELECT-only : migrations 0001–0017; users=2, products=1 rejected, media_assets=1 rejected, purchases=0, wallet_transactions=0, withdrawal_requests=0, Papi attempts=0, media_scan_jobs=0. Les deux utilisateurs ont KYC `not_started`; aucune écriture D1.
- Scanner : callback HMAC secret présent par nom/type, valeur non lue; binding `MEDIA_SCAN_DISPATCH`, service scanner privé et clé B2 scanner `listFiles/readFiles` dédiés absents. Aucun objet B2 scanné/transféré.
- Authentification : Google Client ID et Turnstile sitekey présents par métadonnées; aucun consentement/login/CAPTCHA réel ni E2E authentifié confirmé.
- Paiements : Papi Sandbox app/credentials absents; aucune transaction sandbox; BNB désactivé. Ledger/refund invariants couverts par CI mais aucun achat sandbox E2E.
- Retraits : KYC non commencé, limites non configurées, payout sandbox absent; aucun payout réel.
- Catalogue : aucun produit approuvé/public. Il faut du contenu autorisé et une inspection complète avant publication.
- Browser Connector : `list_tabs` a expiré deux fois après 30 s; les outils exposés ne permettent pas click/type/upload. Desktop Commander Pascal est Online, mais `list_processes` a timeout et le diagnostic shell est resté pending. Aucun restart n'a été fait.
- Aucun secret lu, aucun fichier privé transmis à un runner/tiers, aucun objet B2 modifié, aucun paiement/wallet/retrait/payout, et aucun déploiement Production.

---

# Plateforme de formation numérique

## État vérifié — 9 décembre 2026

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; `main` = `f041d24d8fc5e63b72a64a48e503b40c4936422e` au checkpoint. PR #117, #121 et #119 sont merged; PR #118 (UI premium) reste ouverte; PR #120 (logo/manifest PWA) reste ouverte et empilée sur #118.
- PR #121 : CI préalable **301/301 tests PASS**; check-run post-merge #48330405862 `completed/success` avec suite, invariants SQLite/ledger, syntaxe JS et build terminés avec succès.
- D1 Preview migrations 0001–0017; lecture seule : users=2, product=1 rejeté, media=1 rejeté, purchases=0, wallet transactions=0, withdrawals=0, Papi attempts=0, scan jobs=0. Les deux utilisateurs ont KYC `not_started`.
- Preview : Google Client ID et Turnstile sitekey configurés par métadonnées; aucun `PAPI_*` ni limite de retrait configurés. Aucun service binding `MEDIA_SCANNER`/`MEDIA_SCAN_DISPATCH`; le secret callback est présent par nom/type, valeur non lue; clé B2 scanner read-only dédiée absente.
- Opera Browser Connector : list_tabs, navigation et history ont expiré après 30 s. Les outils disponibles ne permettent pas click/type/upload. Les tests d'authentification interactive et d'upload B2 restent donc non vérifiés.

> Ce résumé vérifié du 9 décembre prévaut sur les snapshots historiques conservés plus bas.

---

Prototype autonome, sans Replit Agent ni dépendance de build externe.

## État vérifié — 8 décembre 2026, après CI #1446

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`.
- Main `f8ed9b95124e18bce8079fa5137863c9389cc9f8`; PR #114 Papi Hosted Checkout fusionnée le 8 décembre à 15:27:44 UTC.
- CI main #1427 SUCCESS. PR #114 #1425/#1426 : 296/296 tests PASS. PR #115 (sync Preview) et PR #116 (docs) restent open/mergeable, CI #1428/#1438 SUCCESS. PR #117 (alignement upload/scan) reste open/mergeable; CI #1446 : **298/298 tests PASS**, invariants migration/ledger, syntaxe JS et build SUCCESS. Aucun PR n'est fusionné pour l'instant.
- Branche preview : `01e4219a843567716b5fb0c50e15200d7ff77bd4`, encore en retard sur les changements Papi. Le dernier PR Preview Papi vérifié `fe72ac66-80ab-497a-b3bf-66e4ccc3b100` a toutes ses étapes de déploiement SUCCESS, mais le test HTTP direct n'a pas été confirmé.
- Production deployments désactivés. Aucun déploiement ou configuration Production.
- Smoke navigateur PR Preview : homepage chargée; `/api/health` = `ok:true`, D1/B2 configured, scanner/dispatch not-configured, payments disabled; `/api/config` confirme Papi/BSC désactivés; `/api/products` renvoie `items:[]`; `/api/me`, `/api/admin/moderation`, `/api/me/wallet` sans token demandent l'authentification. Google Sign-In et Turnstile sont visibles mais aucun login/CAPTCHA réel n'a été effectué. 0 produit approuvé dans le catalogue.
- D1 Preview : migrations `0001`–`0014` appliquées; `0015`–`0017` testées en SQLite CI seulement, pas encore appliquées à D1. Comptes read-only : 2 users, 1 product, 1 media asset, 0 inspections/jobs/uploads/achats/wallet transactions/retraits, 1 referral code, 0 seller-storage invoices.
- Papi Hosted Checkout est fusionné dans main pour MVola, Orange Money, Airtel Money et BRED. Il reste désactivé : aucune application Papi Sandbox dédiée ni secrets Preview requis (`PAPI_SANDBOX_ONLY`, `PAPI_SANDBOX_API_KEY`, `PAPI_SANDBOX_SIGNING_SECRET`). Aucun achat sandbox E2E ou paiement réel. Le code impose signature HMAC/replay, read-back provider, idempotence, commissions sur net payé et frais provider séparés.
- Refund/chargeback Papi : réconciliation admin sur preuves externes; pas de remboursement API ou de transfert automatique.
- BNB désactivé (`BSC_CHECKOUT_ENABLED=false`); retrait/KYC/risk/payout non configurés; seller billing PR #5 Draft/non approuvée.
- Bucket Preview `academie-numerique-private` précédemment listé `allPrivate`; secrets non lus. Aucune opération B2 sur objets pendant cette vérification.
- Scanner média non opérationnel : le scan-job/callback HMAC et migration 0013 existent déjà (PR #50 fusionnée); PR #117 a aligné upload/scan à 2 GiB; PR #121 corrige les leases expirés (301/301 CI PASS, PR ouverte). Le secret `MEDIA_SCAN_CALLBACK_SECRET` est présent dans Preview (type `secret_text`, valeur non lue). Manque encore le Service Binding `MEDIA_SCAN_DISPATCH`, le service scanner privé et la clé B2 read-only dédiée. Le test GitHub Actions EICAR de PR #37 a déjà réussi mais ne scanne pas un objet B2; ne pas le répéter comme solution ni transférer des médias privés à un runner/tiers sans consentement explicite.
- Google OIDC/RBAC/Turnstile sont codés mais login réel, Siteverify et tests navigateur authentifiés ne sont pas prouvés.
- Desktop Commander Pascal est Online. Le worktree Termux `~/learning-marketplace` est sur `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, propre et synchronisé avec son upstream local; il est toutefois distinct du `main` GitHub. La consommation mensuelle Desktop Commander est à 82 %. `PARALLEL_ORCHESTRATION_RUNBOOK.md` reste absent du dépôt (404).
- Aucun mouvement financier, paiement réel, retrait, payout, seller billing, migration distante 0015–0017, changement Production ou secret affiché.

## Prochaines phases

1. Scanner privé fiable : clamd EICAR/exit code, limites 2 GiB, service persistent, B2 read-only key, dispatcher et callback HMAC.
2. E2E Google Sign-In, Turnstile, `/api/me` et matrice RBAC.
3. E2E multipart B2, scan complet, modération et accès acheteur.
4. Application Papi Sandbox dédiée, secrets saisis directement dans Cloudflare Preview, merge/sync PR #115 puis migrations 0015–0017 et E2E sandbox.
5. Vérification ledger/commissions/reversal avec transactions synthétiques.
6. Définir gates KYC/compliance/risk/limits et payout sandbox.
7. Définir seller-storage pricing/quota/disputes avant PR #5.
8. Revue sécurité finale; Production uniquement après accord explicite et fermeture des gates.

## Fonctionnalités implémentées


- Catalogue connecté à GET /api/products pour afficher les produits approuvés et leurs statistiques agrégées côté serveur (pagination par pages de 50, avec recherche et filtres côté serveur); mode de démonstration local explicitement signalé si Pages Functions/D1 ne répond pas.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission vendeur via API D1 et profil membre, après au moins un achat payé d'un produit approuvé comprenant une vidéo approuvée (nécessite Pages Functions + D1 configurés); un e-book/document seul ne suffit pas.
- Modération via API protégée, rôles attribués depuis D1. Formulaire vendeur relié à la création de proposition et à l’upload privé multipart de tous formats (blocs adaptatifs 8–64 MiB, jusqu’à 10 000 blocs, plafond de 2 Gio); le serveur déduit le MIME des signatures binaires, et les formats inconnus sont stockés comme `application/octet-stream`. Les nouveaux objets utilisent des clés UUID sans extension fournie par le client; nécessite D1 Preview et les migrations 0003/0018/0019. Le Preview courant utilise l’adaptateur S3 privé Backblaze B2; le binding R2 reste une compatibilité de code, mais R2 n'est pas activé sur le compte Cloudflare. Voir BACKBLAZE_B2_SETUP.md.
- Un code de parrainage unique créé côté serveur par membre; les codes valides sont associés à une commande crypto au moment du checkout, avec rejet du code inconnu ou de l'auto-parrainage.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet MGA consultable en lecture seule via le ledger D1. Les commissions 50/50 et 50/25/25 sont calculées sur le net payé, les frais prestataire restent séparés et les reversals BSC/Papi sont audités. Le support Papi sandbox est en Draft PR #114; il reste désactivé sans credentials d'une application sandbox et sans migrations 0015–0017 appliquées à Preview. La dernière CI du PR valide 296/296 tests, mais ne prouve pas une transaction sandbox réelle, un scan privé B2, Google Sign-In ou la readiness Production.
- Paiements reels, retraits, KYC et custody desactives.
- Schéma D1 et Pages Functions pour Google OIDC, catalogue public, soumissions vendeur et modération.

**Validation technique du PR #114 (2026-12-08)** — CI #1422/#1423 SUCCESS, 296/296 tests. Ces tests/SQLite migrations sont isolés et ne signifient pas que les migrations 0015–0017 sont appliquées à D1, ni qu’un paiement sandbox réel, un scan privé B2, Google Sign-In/Turnstile ou la readiness Production sont validés.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hébergement actuel et limites de coût

Le déploiement de Preview utilise Cloudflare Pages + Pages Functions + D1 + un bucket privé Backblaze B2. L'adaptateur Cloudflare R2 existe, mais R2 n'est pas activé sur le compte; ne pas l'activer uniquement pour suivre une ancienne cible documentaire. Les offres gratuites ont des quotas/limites susceptibles d'évoluer. Aucun plan payant ni auto-recharge n'est configuré; vérifier les limites officielles avant d'ajouter un service.

## Sécurité

Ce projet n’est pas prêt pour la production. Le checkout BNB reste désactivé par défaut. Sa confirmation RPC exige HTTPS, timeout 10 s, réponses JSON bornées à 256 KiB et validation JSON-RPC stricte; les gates `BSC_CHECKOUT_ENABLED` et `BSC_LIVE_PAYMENTS_APPROVED` restent obligatoires. Aucun paiement réel, retrait, wallet movement, migration Production, billing activation ou publication Production n'est autorisé.

Le cycle média comprend un nettoyage multipart admin borné avec leases/retry/orphan review, une purge admin explicitement confirmée des médias rejetés avec contrôle des achats et audit/retry, et une inspection asynchrone fail-closed. Les migrations 0010–0013 sont appliquées uniquement au D1 Preview. La migration 0012 exige une attestation de scan complet (bytes_scanned égal à la taille exacte, scan_complete=true, limits_exceeded=false); la migration 0013 ajoute les jobs asynchrones immuables et le callback HMAC à usage unique. Les bindings `MEDIA_SCANNER` et `MEDIA_SCAN_DISPATCH`, le service scanner et une clé B2 dédiée read-only pour le scanner ne sont pas configurés. Le secret callback `MEDIA_SCAN_CALLBACK_SECRET` est présent dans Preview (type `secret_text`, valeur non lue). L'inspection échoue donc fermée et les médias restent privés/pending; la migration 0013 n'est pas un moteur antivirus. Aucun fichier réel n'a été soumis au scanner et aucune purge B2 réelle n'a été exécutée.

Voir [MEDIA_SECURITY_OPERATIONS.md](MEDIA_SECURITY_OPERATIONS.md) et [PRIVATE_MEDIA_LIFECYCLE_PLAN.md](PRIVATE_MEDIA_LIFECYCLE_PLAN.md) avant toute ouverture des uploads vendeurs. Ne jamais stocker les mots de passe en clair, les seed phrases, les clés privées, les OTP ou les secrets.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée. Un membre doit avoir au moins un achat `paid` d'un produit `approved` contenant une vidéo `approved` dans D1; seul le rôle `admin` attribué dans D1 peut soumettre un contenu sans achat. Toute proposition, y compris le bootstrap admin, reste `pending` et reçoit une entrée d'audit distincte (`admin_bootstrap_product_created`); le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Le rôle admin provient de D1 après validation du jeton Google; les claims du navigateur ne peuvent pas accorder ce rôle. Le Client ID OAuth est public, tandis que l'ID token reste en mémoire et doit être renouvelé après un rechargement. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation privée est implémentée côté API et interface. Le Preview dispose du binding D1 `DB` et de secrets B2 chiffrés; leur authentification réelle et le cycle upload→lecture→modération→téléchargement restent à valider. Le Client ID OAuth Web public et la configuration Turnstile sont présents en Preview. Le login Google réel, le challenge Turnstile réellement validé et la session authentifiée restent toutefois non testés; leur présence en configuration ne prouve pas leur fonctionnement. Ne jamais présenter ce socle comme une authentification de production, et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
- `GET /api/admin/media/:id` permet uniquement aux rôles `moderator` et `admin` de lire en flux un média encore `pending` depuis le stockage privé B2 S3-compatible du Preview. Le serveur ne renvoie jamais la clé de l’objet privé; PDF/MP4/WebM peuvent être prévisualisés, les autres formats sont servis comme pièces jointes `application/octet-stream` avec `nosniff` et une politique CSP restrictive.
- L’interface de modération affiche chaque média en attente avec une prévisualisation réservée aux PDF/vidéos sûrs et un téléchargement protégé pour les autres formats. Le navigateur utilise `fetch` avec le jeton Google en mémoire, affiche le Blob dans une boîte de dialogue et révoque l’URL locale à la fermeture. Le bouton n’est disponible que pour les médias `pending` dont le MIME est autorisé.
- Le formulaire vendeur crée d’abord la proposition puis transfère les fichiers un par un vers `POST /api/products/:id/media`. Tous les formats sont acceptés jusqu’à 2 Gio; le MIME déclaré par le navigateur n’est jamais considéré comme fiable. Les échecs conservent l’identifiant du dépôt et la progression en mémoire pour reprendre sans créer de proposition doublon; le navigateur n’enregistre ni jeton ni fichier dans le stockage persistant.

### Bibliothèque des achats

- `GET /api/me/wallet` fournit au membre connecté le solde MGA calculé depuis le ledger double-écriture `posted`, les commissions encore `pending`, les retraits réservés et les 20 derniers mouvements comptabilisés. Les chiffres simulés du tableau de bord ont été supprimés. Cette API est en lecture seule hors création d’identité par le middleware d’authentification; elle ne crédite aucun fonds et n’active ni dépôt, ni transfert, ni retrait.
- `GET /api/me/purchases` renvoie uniquement les achats `paid` du membre connecté, pour les produits approuvés et leurs médias approuvés.
- `GET /api/purchases/:purchaseId/media/:mediaId` vérifie côté serveur le propriétaire, l'état payé de l'achat, l'approbation du produit et du média avant de lire le fichier dans le bucket privé B2 S3-compatible du Preview. `?download=1` demande une réponse en pièce jointe.
- L’espace membre affiche les contenus débloqués avec consultation PDF/vidéo et téléchargement en pièce jointe des autres formats approuvés. Les fichiers restent privés; aucune clé d'objet privé ou URL publique n'est exposée.
- Le déblocage dépend de `purchases.status = 'paid'`. Le endpoint BNB `POST /api/crypto/confirm` vérifie le reçu on-chain et utilise les migrations `0005`/`0006` pour la comptabilisation atomique des commissions dans le ledger MGA. Ces migrations sont appliquées au D1 Preview uniquement; elles ne sont pas appliquées à Production. Les routes restent bloquées tant que `BSC_CHECKOUT_ENABLED` n'est pas exactement `true`; aucun paiement live ni migration Production n'a été effectué. Un client ne peut pas marquer son achat payé depuis le navigateur.


### Checkout crypto BNB Chain — préparation, non activée
- `POST /api/checkout` crée une commande en attente et une cotation MGA vers Binance-Peg BSC-USD sur BNB Smart Chain (chain ID 56, contrat `0x55d398326f99059fF775485246999027B3197955`, 18 décimales). Taux `MGA_PER_USDT`, adresse de réception `BSC_PAYMENT_WALLET`; cotation valide 15 minutes.
- La migration `0005_bsc_crypto_payments.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Les routes webhook mobile money sont désactivées.
- `POST /api/crypto/confirm` vérifie le reçu BSC, le contrat, l’expéditeur, le destinataire, le montant BEP-20 exact et 12 confirmations avant de marquer l’achat payé. Le frontend inclut Connect Wallet EIP-1193 et le changement vers BNB Chain.
- Le catalogue est relié au devis BNB, à l'envoi BEP-20 après clic explicite et approbation dans le wallet, puis à la confirmation on-chain manuelle. Les tests backend, la syntaxe du navigateur et le build sont CI-verified; le feature flag reste désactivé et aucune transaction réelle ni déploiement n'a eu lieu.


### Public product detail
- `GET /api/products/:id` returns only approved products and approved media metadata; private B2 object keys are never exposed.
- The catalogue's **Découvrir** action opens a product detail dialog. The dialog can request a BNB quote, prepare an explicit wallet transfer and submit the transaction hash for server confirmation. The API still rejects checkout unless `BSC_CHECKOUT_ENABLED` is exactly `true`; no transfer is initiated automatically.

### Commissions et wallet — code validé CI, activation bloquée
- La répartition serveur reprend les règles testées du domaine: vendeur/affilié/admin 50/25/25, 50/50 sans affilié, 50/50 si le vendeur est son propre affilié, et 50/50 affilié/admin pour un contenu appartenant à un admin.
- La confirmation BNB ajoute les écritures de commission et les écritures wallet débit/crédit équilibrées dans le même batch D1 que le passage de l'achat à `paid`. Chaque écriture est idempotente et conditionnée à la transition effective de l'achat.
- La migration `0006_commission_wallet_posting.sql` crée le compte de compensation système gelé et est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. La CI `main` la plus récente est le run #512 (157/157 tests). Les remboursements/chargebacks sont implémentés comme inversions comptables uniquement, sans remboursement crypto externe.

- `GET /api/me` provisionne et renvoie le code de parrainage personnel; `POST /api/checkout` peut enregistrer une attribution validée sur la commande en attente. La commission correspondante n'est comptabilisée qu'après confirmation BNB vérifiée et reste bloquée par défaut.

### Remboursement et chargeback — inversion comptable uniquement
- `POST /api/admin/purchases/:id/reverse` est réservé à l'admin, exige une décision `refund` ou `chargeback` et un motif documenté. Il révoque l'accès au contenu et inverse les commissions disponibles par écritures MGA équilibrées; l'index `reversal_of` et les clés d'idempotence empêchent les doublons.
- Les débits sont refusés si le solde disponible (après réservations) est insuffisant; un trigger D1 empêche aussi les soldes membres négatifs en cas de concurrence. Cette opération ne rembourse pas les tokens sur la blockchain et n'exécute aucun transfert externe.


### Reprise des paiements BNB
- `GET /api/me/checkouts` renvoie uniquement les commandes en attente du membre authentifié; les données sensibles de commande et les clés internes ne sont pas exposées.
- Après confirmation explicite de l'envoi dans le wallet, le navigateur soumet immédiatement le hash et l'adresse publique à `POST /api/crypto/confirm`; le serveur les enregistre dans D1 avant le polling RPC. Une reconnexion Google permet ensuite de récupérer les suivis dans **Mon espace**.
- La migration `0007_checkout_resume.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Aucun token Google, seed phrase ou clé privée n'est conservé dans le navigateur ou dans cette migration.


### Validation historique de la reprise checkout — 2026-12-03
- Le commit de reprise `2ab50db7855e83e76d7f403084e5d26d22d0efd8` a passé le CI GitHub Actions PR run #145: 101/101 tests, syntaxe navigateur et build PASS.
- Les tests couvrent la persistance du hash/adresse wallet expéditeur, la protection contre le remplacement de transaction/wallet et la récupération des commandes pending après ré-authentification.
- État actuel des migrations: `0007_checkout_resume.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Aucune activation BNB, transaction réelle ou publication n'a eu lieu.

### Google Sign-In — état initial du 7 décembre 2026 (historique, superseded le même jour)
- Au début de cette journée, le Client ID historique avait été retiré de Wrangler/Preview car son appartenance au projet n'était pas confirmée; `GET /api/config` renvoyait alors `googleClientId` vide. Cet état a ensuite été remplacé.
- **Mise à jour ultérieure du 7 décembre :** le Web OAuth Client existant a été réutilisé dans Preview au commit `55a945d409b60e01ac3dbc3df02e9e97810fb67f`; `GET /api/config` stable et deployment-specific a ensuite renvoyé le Client ID public attendu.
- Commentaire de confirmation de l'utilisateur dans Issue #38, 2026-12-07 19:50:39 UTC : Audience=`External`, Publishing=`Published / In production`, Preview Authorized JavaScript origins déjà configurés.
- **État retenu : OAuth settings VERIFIED_DONE.** Ne pas créer de nouveau client, ne pas redemander d'ajouter l'origine, ni modifier Audience/Publishing. Le flux Google Identity Services ID-token n'utilise ni Google API Key ni Client Secret; aucun redirect URI n'est requis pour le callback JavaScript utilisé.
- Le seul gate encore ouvert est le vrai Google GIS sign-in + Turnstile challenge et la vérification authentifiée RBAC; aucun E2E humain n'est revendiqué.

### CI verification — Google config endpoint
- PR run #166 and push run #165 on HEAD `717f1e03de161fea3289e28f1736bb16c29429b7`: 103/103 tests PASS, browser JavaScript syntax PASS, production build PASS.
- The public `GET /api/config` response exposes only the Google OAuth Web Client ID; tests verify no Client Secret or wallet environment data is returned.


### Note historique — 2026-12-04
Les observations d'infrastructure de cette date sont conservées dans `PROJECT_STATUS.md` pour la traçabilité, mais elles ont été remplacées par le checkpoint opérationnel du 2026-12-06 ci-dessous. Ne pas utiliser ces anciennes valeurs comme état actuel.


## Note historique — Infrastructure checkpoint du 2026-12-06 après PR #9 (superseded)

- Repository: PRIVATE. `main` HEAD `35ae91e5148dc4f3b7837d3598ceb9f04fd3b7c4`; PR #2, #3, #4, #7, #8, #9, #10, #11, #12, #13 et #14 sont MERGED. PR #5 et #6 restent OPEN/Draft et non fusionnées car la politique de frais de stockage et le débit automatique MGA vendeur ne sont pas approuvés.
- GitHub Actions `main` run #480: SUCCESS, 157/157 tests; vérifications SQLite/ledger, syntaxe JavaScript navigateur et build PASS.
- Cloudflare Pages project `academie-numerique-preview` reste connecté au dépôt GitHub. Preview deployments sont activés; `production_deployments_enabled=false`. Les enregistrements d'environnement `production` sur `main` sont `is_skipped=true` avec `production_deployments_disabled`; aucun déploiement Production n'a eu lieu.
- Preview du contrat scanner PR #9: `https://feat-scanner-completeness-at.academie-numerique-preview.pages.dev/` (deployment `528d9c4e-e98c-4529-b399-6032adb0d718`, commit `7f7225514b7c834980dcd9e390ab02ace540d5f2`, tous les stages SUCCESS). Smoke HTTP: `/`, `/api/health`, `/api/products`, `/api/config` = 200; `/api/me` et `/api/admin/moderation` sans authentification = 401.
- `/api/health` renvoie `database=configured`, `storage=configured`, `storageProvider=b2`, `mediaScanner=not-configured`, `payments=disabled`. Le Preview conserve le binding D1 `DB` et les secrets B2 chiffrés; leur présence ne prouve pas qu'ils s'authentifient auprès de B2. Les entrées B2 `B2_KEY_ID` et `B2_APPLICATION_KEY` ont été retirées de l'environnement Production; aucun test B2 réel upload→GET→review→buyer download n'est revendiqué.
- Audit D1 Preview en lecture seule: 24 tables; migrations `0001` à `0011` enregistrées. Attention: `0009_seller_storage_billing.sql` est présent dans Preview à cause de l'ancienne branche PR #5, mais absent de `main` et non approuvé; ne pas appliquer/coller cette migration en Production. Comptages vérifiés: 2 users, 1 produit rejeté, 1 média rejeté, 0 inspection, 0 achat, 0 wallet transaction. Toutes les requêtes SELECT ont retourné `changed_db=false`, `rows_written=0`.
- La PR #9 exige une attestation complète du scanner (`scanComplete=true`, `limitsExceeded=false`, `bytesScanned` exact, SHA-256 et versions). Le binding `MEDIA_SCANNER` est absent; l'inspection échoue fermée et les médias restent privés/pending. Aucun média privé n'a été envoyé à un scanner tiers.
- `BSC_CHECKOUT_ENABLED=false`; aucun achat réel, transfert wallet, retrait, remboursement externe, activation de facturation vendeur, migration Production ou paiement live n'a été effectué. Le login Google est désactivé en attente d'un Client ID dédié; le téléchargement après un achat réellement payé reste à valider.
- La politique de frais vendeur de PR #5 (débit automatique MGA et diversion de commission) n'est pas approuvée; ne pas fusionner #5/#6 ni activer la facturation. Voir `PROJECT_STATUS.md` et `MEDIA_SECURITY_OPERATIONS.md` pour l'historique et les preuves détaillées.
