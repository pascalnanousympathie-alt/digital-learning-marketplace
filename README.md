# Plateforme de formation numerique

Prototype autonome, sans Replit Agent ni dependance de build externe.

## Etat

- Catalogue connecté à GET /api/products pour afficher les produits approuvés et leurs statistiques agrégées côté serveur (pagination par pages de 50, avec recherche et filtres côté serveur); mode de démonstration local explicitement signalé si Pages Functions/D1 ne répond pas.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission vendeur via API D1, après au moins un achat payé vérifié côté serveur (nécessite Pages Functions + D1 configurés).
- Modération via API protégée, rôles attribués depuis D1. Formulaire vendeur relié à la création de proposition et à l’upload privé multipart PDF/MP4/WebM (blocs adaptatifs 8–64 MiB, jusqu’à 10 000 blocs); nécessite D1 Preview et la migration `0003`. Le stockage peut utiliser le binding R2 privé `MEDIA_BUCKET` ou l’adaptateur S3 privé Backblaze B2 via les secrets Preview documentés dans [BACKBLAZE_B2_SETUP.md](BACKBLAZE_B2_SETUP.md).
- Un code de parrainage unique créé côté serveur par membre; les codes valides sont associés à une commande crypto au moment du checkout, avec rejet du code inconnu ou de l'auto-parrainage.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet MGA consultable en lecture seule via le ledger D1. La comptabilisation atomique des commissions et l'inversion comptable refund/chargeback sont présentes dans les branches PR #2/#4. PR #2 HEAD `cc353154ac4d8ddb8c08fb0f1f969c3aa7d0aae3`: 104/104 tests PASS (CI run `47642861999`). PR #3 ajoute le stockage privé B2; HEAD `65e466d2b397a14fa47336d7be9f585108437dca`: 112/112 tests PASS, syntaxe navigateur et build PASS (CI run `47643543083`). Ces résultats CI ne valident pas le cycle Cloudflare/B2 réel complet.
- Paiements reels, retraits, KYC et custody desactives.
- Schéma D1 et Pages Functions pour Google OIDC, catalogue public, soumissions vendeur et modération.

**Dernière validation CI (2026-12-06)** — PR #2 HEAD `cc353154ac4d8ddb8c08fb0f1f969c3aa7d0aae3`: 104/104 tests PASS, browser JavaScript syntax and build PASS (run `47642861999`). PR #3 HEAD `65e466d2b397a14fa47336d7be9f585108437dca`: 112/112 tests PASS, browser syntax and build PASS (run `47643543083`); Termux full suite 111/111 PASS. PR #4 CI `47488690703`: 106/106 tests and SQLite reversal invariants PASS. PR #2–#6 remain open and unmerged; #3–#6 are Draft. CI does not prove the full live B2 lifecycle or Production readiness.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hebergement cible gratuit

Cloudflare Pages + Pages Functions + D1 + R2. Les services gratuits ont des limites; R2 Free est limite a 10 GB-month. Aucun plan payant ni auto-recharge n'est configure.

## Sécurité

Ce projet n’est pas prêt pour la production. Le checkout BNB reste désactivé par défaut; aucun paiement réel, retrait, wallet movement, migration Production, billing activation ou publication Production n'est autorisé.

Le cycle média est renforcé dans la branche PR #7 par la migration 0010 appliquée à D1 Preview uniquement, un nettoyage multipart admin borné avec leases/retry/orphan review, une file d'inspection durable et une purge admin explicitement confirmée des médias rejetés avec contrôle des achats et audit/retry. L'approbation des produits contenant des médias exige un état antivirus `clean` enregistré par un service interne de confiance. Les migrations 0010 et 0011 sont appliquées uniquement au D1 Preview. Le binding Cloudflare `MEDIA_SCANNER` n'est pas configuré : l'inspection retourne donc 503 et les médias restent privés/pending. `GET /api/health` expose désormais `mediaScanner: configured|not-configured` selon la présence du binding `fetch` uniquement; cela ne prouve ni la disponibilité du scanner ni l'analyse d'un média. Le contrat scanner exige aussi bytesScanned égal à la taille exacte de l'objet D1; toute attestation absente ou partielle échoue fermée. Le corps de réponse scanner est lu en streaming avec une limite stricte de 4 KiB et annulation sur dépassement. Aucun scanner réel n'est revendiqué et aucun objet B2 n'a été supprimé. Le nettoyage n'a pas été exécuté sur les objets réels.

Voir [MEDIA_SECURITY_OPERATIONS.md](MEDIA_SECURITY_OPERATIONS.md) et [PRIVATE_MEDIA_LIFECYCLE_PLAN.md](PRIVATE_MEDIA_LIFECYCLE_PLAN.md) avant toute ouverture des uploads vendeurs. Ne jamais stocker les mots de passe en clair, les seed phrases, les clés privées, les OTP ou les secrets.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée. Un membre doit avoir au moins un achat `paid` dans D1; seul le rôle `admin` attribué dans D1 peut soumettre un contenu sans achat. Toute proposition, y compris le bootstrap admin, reste `pending` et reçoit une entrée d'audit distincte (`admin_bootstrap_product_created`); le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Le rôle admin provient de D1 après validation du jeton Google; les claims du navigateur ne peuvent pas accorder ce rôle. Le Client ID OAuth est public, tandis que l'ID token reste en mémoire et doit être renouvelé après un rechargement. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation privée est implémentée côté API et interface, mais elle n’est pas encore opérationnelle en ligne tant que les bindings Cloudflare `DB` et `MEDIA_BUCKET`, OAuth et le déploiement Pages ne sont pas configurés. Voir `CLOUDFLARE_SETUP.md` pour les étapes de configuration. Ne pas présenter ce socle comme une authentification de production, et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
- `GET /api/admin/media/:id` permet uniquement aux rôles `moderator` et `admin` de lire en flux un média encore `pending` depuis R2 privé. Le serveur vérifie le type autorisé (PDF/MP4/WebM), ne renvoie jamais la clé R2 et applique `private, no-store`, `nosniff` et une politique CSP restrictive.
- L’interface de modération affiche désormais chaque média en attente avec un bouton de prévisualisation PDF/vidéo. Le navigateur utilise `fetch` avec le jeton Google en mémoire, affiche le Blob dans une boîte de dialogue et révoque l’URL locale à la fermeture. Le bouton n’est disponible que pour les médias `pending` dont le MIME est autorisé.
- Le formulaire vendeur crée d’abord la proposition puis transfère les fichiers un par un vers `POST /api/products/:id/media`. Les formats acceptés sont PDF, MP4 et WebM, sans plafond de taille défini par l’application. Les échecs conservent l’identifiant du dépôt et la progression en mémoire pour reprendre sans créer de proposition doublon; le navigateur n’enregistre ni jeton ni fichier dans le stockage persistant.

### Bibliothèque des achats

- `GET /api/me/wallet` fournit au membre connecté le solde MGA calculé depuis le ledger double-écriture `posted`, les commissions encore `pending`, les retraits réservés et les 20 derniers mouvements comptabilisés. Les chiffres simulés du tableau de bord ont été supprimés. Cette API est en lecture seule hors création d’identité par le middleware d’authentification; elle ne crédite aucun fonds et n’active ni dépôt, ni transfert, ni retrait.
- `GET /api/me/purchases` renvoie uniquement les achats `paid` du membre connecté, pour les produits approuvés et leurs médias approuvés.
- `GET /api/purchases/:purchaseId/media/:mediaId` vérifie côté serveur le propriétaire, l'état payé de l'achat, l'approbation du produit et du média avant de lire le fichier dans le bucket R2 privé. `?download=1` demande une réponse en pièce jointe.
- L'espace membre affiche les contenus débloqués avec consultation PDF/vidéo et téléchargement des fichiers autorisés. Les fichiers restent privés; aucune clé R2 ou URL publique n'est exposée.
- Le déblocage dépend de `purchases.status = 'paid'`. Le endpoint BNB `POST /api/crypto/confirm` vérifie le reçu on-chain et, avec les migrations facultatives `0005`/`0006`, prépare la comptabilisation atomique des commissions dans le ledger MGA. Ces routes restent bloquées tant que `BSC_CHECKOUT_ENABLED` n'est pas exactement `true`; aucun paiement live ni migration distante n'a été effectué. Un client ne peut pas marquer son achat payé depuis le navigateur.


### Checkout crypto BNB Chain — préparation, non activée
- `POST /api/checkout` crée une commande en attente et une cotation MGA vers Binance-Peg BSC-USD sur BNB Smart Chain (chain ID 56, contrat `0x55d398326f99059fF775485246999027B3197955`, 18 décimales). Taux `MGA_PER_USDT`, adresse de réception `BSC_PAYMENT_WALLET`; cotation valide 15 minutes.
- Migration `0005_bsc_crypto_payments.sql` à appliquer après revue D1. Les routes webhook mobile money sont désactivées.
- `POST /api/crypto/confirm` vérifie le reçu BSC, le contrat, l’expéditeur, le destinataire, le montant BEP-20 exact et 12 confirmations avant de marquer l’achat payé. Le frontend inclut Connect Wallet EIP-1193 et le changement vers BNB Chain.
- Le catalogue est relié au devis BNB, à l'envoi BEP-20 après clic explicite et approbation dans le wallet, puis à la confirmation on-chain manuelle. Les tests backend, la syntaxe du navigateur et le build sont CI-verified; le feature flag reste désactivé et aucune transaction réelle ni déploiement n'a eu lieu.


### Public product detail
- `GET /api/products/:id` returns only approved products and approved media metadata; private R2 object keys are never exposed.
- The catalogue's **Découvrir** action opens a product detail dialog. The dialog can request a BNB quote, prepare an explicit wallet transfer and submit the transaction hash for server confirmation. The API still rejects checkout unless `BSC_CHECKOUT_ENABLED` is exactly `true`; no transfer is initiated automatically.

### Commissions et wallet — code validé CI, activation bloquée
- La répartition serveur reprend les règles testées du domaine: vendeur/affilié/admin 50/25/25, 50/50 sans affilié, 50/50 si le vendeur est son propre affilié, et 50/50 affilié/admin pour un contenu appartenant à un admin.
- La confirmation BNB ajoute les écritures de commission et les écritures wallet débit/crédit équilibrées dans le même batch D1 que le passage de l'achat à `paid`. Chaque écriture est idempotente et conditionnée à la transition effective de l'achat.
- La migration `0006_commission_wallet_posting.sql` crée le compte de compensation système gelé; elle n'a pas été appliquée à une base distante. Le code est CI-verified (run #104, 96/96 tests); les remboursements/chargebacks sont implémentés comme inversions comptables uniquement, sans remboursement crypto externe.

- `GET /api/me` provisionne et renvoie le code de parrainage personnel; `POST /api/checkout` peut enregistrer une attribution validée sur la commande en attente. La commission correspondante n'est comptabilisée qu'après confirmation BNB vérifiée et reste bloquée par défaut.

### Remboursement et chargeback — inversion comptable uniquement
- `POST /api/admin/purchases/:id/reverse` est réservé à l'admin, exige une décision `refund` ou `chargeback` et un motif documenté. Il révoque l'accès au contenu et inverse les commissions disponibles par écritures MGA équilibrées; l'index `reversal_of` et les clés d'idempotence empêchent les doublons.
- Les débits sont refusés si le solde disponible (après réservations) est insuffisant; un trigger D1 empêche aussi les soldes membres négatifs en cas de concurrence. Cette opération ne rembourse pas les tokens sur la blockchain et n'exécute aucun transfert externe.


### Reprise des paiements BNB
- `GET /api/me/checkouts` renvoie uniquement les commandes en attente du membre authentifié; les données sensibles de commande et les clés internes ne sont pas exposées.
- Après confirmation explicite de l'envoi dans le wallet, le navigateur soumet immédiatement le hash et l'adresse publique à `POST /api/crypto/confirm`; le serveur les enregistre dans D1 avant le polling RPC. Une reconnexion Google permet ensuite de récupérer les suivis dans **Mon espace**.
- Appliquer la migration facultative `0007_checkout_resume.sql` après revue de D1 Preview. Aucun token Google, seed phrase ou clé privée n'est conservé dans le navigateur ou dans cette migration.


### Validation de la reprise checkout — 2026-12-03
- Le commit de reprise `2ab50db7855e83e76d7f403084e5d26d22d0efd8` a passé le CI GitHub Actions PR run #145: 101/101 tests, syntaxe navigateur et build PASS.
- Les tests couvrent la persistance du hash/adresse wallet expéditeur, la protection contre le remplacement de transaction/wallet et la récupération des commandes pending après ré-authentification.
- La migration 0007 reste facultative et non appliquée à D1 distant; aucune activation BNB, transaction réelle ou publication n'a eu lieu.

### Google Sign-In — configuration actuelle
- Le navigateur récupère le Client ID via `GET /api/config`; le serveur valide le jeton Google avec la même variable Pages `GOOGLE_CLIENT_ID`.
- Seul un OAuth 2.0 Client ID de type **Web application** est nécessaire. Aucun Google API Key ni Client Secret n'est utilisé par le flux Google Identity Services actuel.
- Ajouter les origines JavaScript autorisées exactes pour le domaine Preview et, séparément, le domaine de Production. Le Client ID est public; les ID tokens restent en mémoire seulement.

### CI verification — Google config endpoint
- PR run #166 and push run #165 on HEAD `717f1e03de161fea3289e28f1736bb16c29429b7`: 103/103 tests PASS, browser JavaScript syntax PASS, production build PASS.
- The public `GET /api/config` response exposes only the Google OAuth Web Client ID; tests verify no Client Secret or wallet environment data is returned.


### Infrastructure checkpoint — 2026-12-04
- Le dépôt est actuellement public; aucun changement de visibilité n'a été effectué.
- La base D1 Preview digital-learning-marketplace-preview est visible dans le Dashboard, mais son schéma n'est pas encore vérifié et aucune migration distante n'a été appliquée.
- Le bucket B2 privé academie-numerique-private existe déjà, mais l'accès API est bloqué par l'état du compte et la vérification du téléphone. Aucune Application Key restreinte n'est active.
- Pages Preview, bindings, Google OAuth runtime et tests E2E restent à terminer. Garder BSC_CHECKOUT_ENABLED absent/faux.


## Infrastructure checkpoint — 2026-12-06 (supersedes the operational state above)

- GitHub repository visibility: **private**. Verified `main` HEAD: `6b49e1f20dba1070f97421cb8a8d8d655b1680c7`.
- Cloudflare Pages stable Preview alias: `https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev/`. Root and public products API return HTTP 200. Health returns HTTP 200 and reports D1 configured, B2 configured (`storageProvider=b2`), payments disabled. Unauthenticated admin-media access returns HTTP 401 with `no-store` and `nosniff` headers.
- This is configuration/liveness and access-control evidence only. A controlled earlier Preview check exercised multipart create/part/abort. Multipart completion, private object GET, moderator streaming, and buyer-only download have **not** yet been completed against live B2. No test product or object is retained.
- PR #3 latest code commit `b9df58fb69b08f1a3a755a4e0c0786d26f068487`; documentation checkpoint HEAD `3bea6231798de5f4c07336381fc9f15c7817633f`. CI runs `47641706490` and `47642022020`: 110/110 tests PASS, browser syntax PASS, build PASS. Its B2 multipart test now separates successful completion/object deletion from aborting an active multipart upload.
- PR #2 remains OPEN/Ready for review; PR #3–#6 remain OPEN/Draft. PR #4 CI `47488690703` and PR #6 CI `47640254248` succeeded. PR #5's automatic seller storage-fee/MGA wallet-debit policy remains unapproved; keep PR #5 and dependent PR #6 Draft.
- Review item on PR #2: existing pending checkout retrieval currently precedes the BSC feature-flag guard. The intended disabled-mode recovery semantics and regression test still need resolution. Keep `BSC_CHECKOUT_ENABLED=false`.
- No Production deployment, Production migration, live payment/refund, wallet movement, withdrawal, or merge was performed. Content inspection and abandoned-upload cleanup remain before real seller uploads.
