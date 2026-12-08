# Plateforme de formation numérique

Prototype autonome, sans Replit Agent ni dépendance de build externe.

## État vérifié — 8 décembre 2026, 15:15 UTC

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`.
- `main` reste `73e749a54ac12cd52834965e624cf9f22b243ef8`; stable `preview` reste `01e4219a843567716b5fb0c50e15200d7ff77bd4`. Tsy nisy PR #114 merge na stable Preview/Production sync natao.
- PR #114 `Draft` (`feat/papi-sandbox-hosted-checkout-20261208`), HEAD `25b46b42e35a8398045b781b429a3415532dd9dc`, 23 fichiers. GitHub Actions CI #1417 SUCCESS, **296/296 tests PASS**, 0 échec; migrations SQLite 0015–0017, foreign keys, ledger/reversal invariants, JS syntax et build PASS.
- Cloudflare Pages PR Preview `4c711cb0-729c-4bef-9c68-742fa800b551` sur HEAD `25b46b42`, cinq étapes SUCCESS; URL `https://4c711cb0.academie-numerique-preview.pages.dev/`. Smoke HTTP direct: homepage/health/config/products 200, member/admin non authentifiés 401, webhook Papi POST 503 tant que les secrets sandbox sont absents.
- Production deployments `production_deployments_enabled=false`; tsy misy config Production DB/B2/AI na secrets, ary tsy nisy Production deployment.
- Preview D1 `digital-learning-marketplace-preview` (`8ff2703d-da67-41ff-8b3d-a933c74fe809`) mbola misy migrations `0001`–`0014` ihany: 25 application tables; 2 users, 1 rejected product, 1 rejected media, 0 inspections, 0 scan jobs, 0 multipart uploads, 0 purchases, 0 wallet transactions, 0 withdrawals. Migrations `0015`–`0017` dia notsapaina tamin’ny isolated SQLite CI ihany, tsy nampiharina tamin’ny D1 lavitra.
- Preview environment: tsy misy `PAPI_SANDBOX_ONLY`, `PAPI_SANDBOX_API_KEY`, na `PAPI_SANDBOX_SIGNING_SECRET`; `BSC_CHECKOUT_ENABLED=false`; withdrawal limit variables absent. Tsy nisy secret values novakiana.
- Papi Hosted Checkout code dia manohana MVola, Orange Money, Airtel Money ary BRED; authenticated buyer, idempotency, HMAC raw-body verification, replay window, status read-back `isTestMode=true`, provider fees misaraka, net-paid commission settlement ary owner-only purchase recovery. Ny callback/success/failure URLs dia avy amin’ny request origin voamarina ho an’ny active Pages Preview deployment. Tsy misy Papi sandbox credentials, ka tsy misy lien aseho na paiement azo tanterahina amin’ny Preview.
- Refund/chargeback Papi: admin-reviewed external evidence ihany; migration 0017 mitaky commission ledger total = net paid sy reversal row isaky ny commission alohan’ny hanovana purchase ho refunded/chargeback. Tsy misy Papi refund API call, payout na transfer ataon’ny endpoint.
- BNB checkout mbola disabled; legacy MVola/Orange/Airtel webhook endpoint taloha mbola miverina 404 (Papi dia endpoint misaraka). Tsy nisy payment, wallet transfer, refund, withdrawal na payout tena izy.
- Termux/B2 evidence voarakitra tao amin’ny commit `271a2bb`: Master Application Key access was detected without showing key material; read-only `b2 bucket list` returned `academie-numerique-private` as `allPrivate`. Tsy nisy B2 object read/write/delete na scanner-scoped key creation.
- ClamAV 1.5.5 / daily signatures (~83 MiB) no napetraka tao Termux; ny 45-second EICAR scan voalohany timeout (124), ary ny andrana lava kokoa dia nahita `Eicar-Test-Signature FOUND` tao amin’ny log, saingy tsy voarakitra ny exit code. `clamd`/`sv`/`termux-services` installed, fa tsy mbola natomboka ny daemon, tsy voamarina ny Termux:Boot, ary tsy nisy B2 media scan.
- Resource snapshot tao amin’ilay Termux record: total RAM 5.84 GiB, free RAM ~1.1–1.6 GiB, swap free ~0.75–0.96 GiB, free disk 6.4 GiB. Desktop Commander amin’ny kaonty Mercia ankehitriny Offline (last seen 986h); tsy afaka manao test service persistence amin’ity session ity.
- Scanner end-to-end mbola tsy misy: tsy misy `MEDIA_SCANNER`/`MEDIA_SCAN_DISPATCH`, callback secret na dedicated B2 read-only scanner key; upload envelope 600 GiB raha 2 GiB ny scan job limit. Pending/rejected media tsy azo approved ary mijanona private.
- Google OIDC/RBAC sy Turnstile settings ao Preview, fa Google login, Siteverify, authenticated `/api/me` sy RBAC role scenarios mbola tsy vita E2E. Opera Browser Connector timed out/tsy namoaka tabs.
- PR #5 seller-storage billing mbola Draft ary unapproved; migration 0009 dia efa hita ao amin’ny Preview D1 fa tsy nisy seller-storage rows/invoices na automatic charge. Aza activate billing.
- `PARALLEL_ORCHESTRATION_RUNBOOK.md` tsy hita ao amin’ny repo. Local Termux worktree current status tsy azo hamarinina satria DC offline.

## Dingana mbola tsy vita sy fepetra hanakatonana

1. Scanner: avereno idirana ny Termux, hamarinina memory/boot, atombohy sy andramo ClamAV daemon amin’ny EICAR; avy eo ampifandraiso amin’ny read-only B2 scanner key sy HMAC callback. Tsy maintsy voavaha ny 600 GiB upload / 2 GiB scan envelope, na ferana ara-dalàna ny upload envelope amin’ny server. Tsy azo mark clean avy amin’ny log EICAR irery.
2. Auth: tena Google Sign-In + Turnstile Siteverify + `/api/me` session sy RBAC Admin/Moderator/Member amin’ny browser.
3. B2: authenticated upload→GET/checksum/size→admin private preview→scan callback→approve/reject→paid buyer download; 403/404 an’ny non-owner sy tsy nandoa.
4. Papi: mamorona dedicated sandbox application ao amin’ny Papi dashboard, mametraka ny API key sy signing secret ao amin’ny Preview secrets ihany (tsy alefa ato amin’ny chat), avy eo review PR #114, apply migrations 0015–0017 amin’ny Preview, ary manao test payment/callback/resend/status/reversal E2E. Papi checkout mijanona disabled mandra-pahavitan’izany.
5. Orders/ledger: test purchase sandbox amin’ny users synthetic, verify commission splits, provider fee, wallet double-entry, reversal/refund/chargeback sy reconciliation. Tsy misy vola tena izy.
6. Retraits: mametraka limits, KYC/compliance/risk, manual review sy payout sandbox, nefa tsy alefa ny actual payout.
7. Seller billing: mila fanapahan-kevitra momba storage quota, fee, cycle, dispute ary debit; PR #5 mijanona Draft.
8. Production: mijanona disabled hatramin’ny fanamarinana rehetra sy review farany; tsy misy live payments, custody, auto-payout na billing.

## Fonctionnalités implémentées


- Catalogue connecté à GET /api/products pour afficher les produits approuvés et leurs statistiques agrégées côté serveur (pagination par pages de 50, avec recherche et filtres côté serveur); mode de démonstration local explicitement signalé si Pages Functions/D1 ne répond pas.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission vendeur via API D1 et profil membre, après au moins un achat payé d'un produit approuvé comprenant une vidéo approuvée (nécessite Pages Functions + D1 configurés); un e-book/document seul ne suffit pas.
- Modération via API protégée, rôles attribués depuis D1. Formulaire vendeur relié à la création de proposition et à l’upload privé multipart PDF/MP4/WebM (blocs adaptatifs 8–64 MiB, jusqu’à 10 000 blocs); nécessite D1 Preview et la migration 0003. Le Preview courant utilise l’adaptateur S3 privé Backblaze B2; le binding R2 reste une compatibilité de code, mais R2 n'est pas activé sur le compte Cloudflare. Voir BACKBLAZE_B2_SETUP.md.
- Un code de parrainage unique créé côté serveur par membre; les codes valides sont associés à une commande crypto au moment du checkout, avec rejet du code inconnu ou de l'auto-parrainage.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet MGA consultable en lecture seule via le ledger D1. Les commissions 50/50 et 50/25/25 sont calculées sur le net payé, les frais prestataire restent séparés et les reversals BSC/Papi sont audités. Le support Papi sandbox est en Draft PR #114; il reste désactivé sans credentials d'une application sandbox et sans migrations 0015–0017 appliquées à Preview. La dernière CI du PR valide 296/296 tests, mais ne prouve pas une transaction sandbox réelle, un scan privé B2, Google Sign-In ou la readiness Production.
- Paiements reels, retraits, KYC et custody desactives.
- Schéma D1 et Pages Functions pour Google OIDC, catalogue public, soumissions vendeur et modération.

**Validation CI actuelle (2026-12-08)** — Main run #1218 et Preview run #1220: SUCCESS; 246/246 tests sur chaque branche, migrations 0001–0014, invariants SQLite/ledger/media-scan, syntaxe JavaScript et build PASS. Preview HTTP Smoke run #3 SUCCESS. Les tests B2/RPC utilisent des réponses mockées; ils ne prouvent pas l'accès réel au bucket ni une transaction on-chain. La CI ne prouve ni le scanner privé, ni Google Sign-In/Turnstile, ni une commande acheteur sandbox, ni la readiness Production.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hébergement actuel et limites de coût

Le déploiement de Preview utilise Cloudflare Pages + Pages Functions + D1 + un bucket privé Backblaze B2. L'adaptateur Cloudflare R2 existe, mais R2 n'est pas activé sur le compte; ne pas l'activer uniquement pour suivre une ancienne cible documentaire. Les offres gratuites ont des quotas/limites susceptibles d'évoluer. Aucun plan payant ni auto-recharge n'est configuré; vérifier les limites officielles avant d'ajouter un service.

## Sécurité

Ce projet n’est pas prêt pour la production. Le checkout BNB reste désactivé par défaut. Sa confirmation RPC exige HTTPS, timeout 10 s, réponses JSON bornées à 256 KiB et validation JSON-RPC stricte; les gates `BSC_CHECKOUT_ENABLED` et `BSC_LIVE_PAYMENTS_APPROVED` restent obligatoires. Aucun paiement réel, retrait, wallet movement, migration Production, billing activation ou publication Production n'est autorisé.

Le cycle média comprend un nettoyage multipart admin borné avec leases/retry/orphan review, une purge admin explicitement confirmée des médias rejetés avec contrôle des achats et audit/retry, et une inspection asynchrone fail-closed. Les migrations 0010–0013 sont appliquées uniquement au D1 Preview. La migration 0012 exige une attestation de scan complet (bytes_scanned égal à la taille exacte, scan_complete=true, limits_exceeded=false); la migration 0013 ajoute les jobs asynchrones immuables et le callback HMAC à usage unique. Les bindings `MEDIA_SCANNER` et `MEDIA_SCAN_DISPATCH`, le secret callback et une clé B2 dédiée read-only pour le scanner ne sont pas configurés. L'inspection échoue donc fermée et les médias restent privés/pending; la migration 0013 n'est pas un moteur antivirus. Aucun fichier réel n'a été soumis au scanner et aucune purge B2 réelle n'a été exécutée.

Voir [MEDIA_SECURITY_OPERATIONS.md](MEDIA_SECURITY_OPERATIONS.md) et [PRIVATE_MEDIA_LIFECYCLE_PLAN.md](PRIVATE_MEDIA_LIFECYCLE_PLAN.md) avant toute ouverture des uploads vendeurs. Ne jamais stocker les mots de passe en clair, les seed phrases, les clés privées, les OTP ou les secrets.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée. Un membre doit avoir au moins un achat `paid` d'un produit `approved` contenant une vidéo `approved` dans D1; seul le rôle `admin` attribué dans D1 peut soumettre un contenu sans achat. Toute proposition, y compris le bootstrap admin, reste `pending` et reçoit une entrée d'audit distincte (`admin_bootstrap_product_created`); le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Le rôle admin provient de D1 après validation du jeton Google; les claims du navigateur ne peuvent pas accorder ce rôle. Le Client ID OAuth est public, tandis que l'ID token reste en mémoire et doit être renouvelé après un rechargement. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation privée est implémentée côté API et interface. Le Preview dispose du binding D1 `DB` et de secrets B2 chiffrés; leur authentification réelle et le cycle upload→lecture→modération→téléchargement restent à valider. Le Client ID OAuth Web public et la configuration Turnstile sont présents en Preview. Le login Google réel, le challenge Turnstile réellement validé et la session authentifiée restent toutefois non testés; leur présence en configuration ne prouve pas leur fonctionnement. Ne jamais présenter ce socle comme une authentification de production, et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
- `GET /api/admin/media/:id` permet uniquement aux rôles `moderator` et `admin` de lire en flux un média encore `pending` depuis le stockage privé B2 S3-compatible du Preview. Le serveur vérifie le type autorisé (PDF/MP4/WebM), ne renvoie jamais la clé de l'objet privé et applique `private, no-store`, `nosniff` et une politique CSP restrictive.
- L’interface de modération affiche désormais chaque média en attente avec un bouton de prévisualisation PDF/vidéo. Le navigateur utilise `fetch` avec le jeton Google en mémoire, affiche le Blob dans une boîte de dialogue et révoque l’URL locale à la fermeture. Le bouton n’est disponible que pour les médias `pending` dont le MIME est autorisé.
- Le formulaire vendeur crée d’abord la proposition puis transfère les fichiers un par un vers `POST /api/products/:id/media`. Les formats acceptés sont PDF, MP4 et WebM, sans plafond de taille défini par l’application. Les échecs conservent l’identifiant du dépôt et la progression en mémoire pour reprendre sans créer de proposition doublon; le navigateur n’enregistre ni jeton ni fichier dans le stockage persistant.

### Bibliothèque des achats

- `GET /api/me/wallet` fournit au membre connecté le solde MGA calculé depuis le ledger double-écriture `posted`, les commissions encore `pending`, les retraits réservés et les 20 derniers mouvements comptabilisés. Les chiffres simulés du tableau de bord ont été supprimés. Cette API est en lecture seule hors création d’identité par le middleware d’authentification; elle ne crédite aucun fonds et n’active ni dépôt, ni transfert, ni retrait.
- `GET /api/me/purchases` renvoie uniquement les achats `paid` du membre connecté, pour les produits approuvés et leurs médias approuvés.
- `GET /api/purchases/:purchaseId/media/:mediaId` vérifie côté serveur le propriétaire, l'état payé de l'achat, l'approbation du produit et du média avant de lire le fichier dans le bucket privé B2 S3-compatible du Preview. `?download=1` demande une réponse en pièce jointe.
- L'espace membre affiche les contenus débloqués avec consultation PDF/vidéo et téléchargement des fichiers autorisés. Les fichiers restent privés; aucune clé d'objet privé ou URL publique n'est exposée.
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

### Google Sign-In — état actuel (2026-12-07)
- Le Client ID précédemment configuré a été retiré de Wrangler et des variables Cloudflare Preview, car son appartenance à un projet Académie Numérique n'était pas vérifiée. Les identifiants historiques disponibles appartenaient à d'autres projets; ne pas les réutiliser.
- `GET /api/config` renvoie désormais `googleClientId` vide et l'interface affiche `OAuth à configurer`; aucun bouton Google Sign-In n'est initialisé.
- Le vérificateur Google OIDC côté serveur reste présent, mais le login ne peut pas fonctionner avant la création d'un OAuth 2.0 Client ID de type **Web application** dédié à Académie Numérique. L'origine JavaScript Preview stable vérifiée est `https://preview.academie-numerique-preview.pages.dev` (sans slash final); ajouter cette origine dans le client dédié. Le flux Google Identity Services actuel n'utilise ni Google API Key ni Client Secret; les redirect URIs ne sont pas nécessaires au callback JavaScript utilisé.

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
