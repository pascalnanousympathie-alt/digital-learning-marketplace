# Configuration Cloudflare Pages — Académie Numérique

Ce guide configure l'environnement de préproduction. Il ne déclenche aucun déploiement et n'active aucun paiement.

## 1. Préparer Google OAuth — Client ID Web uniquement

1. Ouvrir [Google Auth Platform — Clients](https://console.cloud.google.com/auth/clients) et sélectionner/créer le projet Google Cloud de l'Académie Numérique.
2. Dans Google Auth Platform > Branding, renseigner le nom d'application, l'adresse d'assistance et les domaines autorisés. Configurer Audience selon les personnes qui doivent tester; pendant le développement, ajouter les comptes de test si l'application est en mode External/Testing.
3. Dans Clients > Create client, choisir **Web application**.
4. Dans **Authorized JavaScript origins**, ajouter les origines exactes qui hébergeront le site, sans chemin:
   - production: `https://<nom-projet>.pages.dev` et le domaine personnalisé si un domaine personnalisé est ensuite attaché;
   - Preview de cette branche: `https://feature-live-catalogue-api.<nom-projet>.pages.dev` (Cloudflare transforme `/` en `-` dans l'alias de branche);
   - local seulement si Wrangler sert le site: `http://localhost` et l'origine locale avec son port.
5. Ne configurer aucun **Authorized redirect URI** pour le flux actuel: l'application utilise le bouton Google Identity Services et son callback JavaScript, pas un retour OAuth par URL.
6. Copier uniquement le **Client ID** qui se termine par `.apps.googleusercontent.com`. **Ne pas créer de Google API Key et ne pas copier le Client Secret**: le code actuel n'appelle aucune API Google métier et utilise seulement l'ID token de connexion.
7. Dans Cloudflare Pages > projet > Settings > Variables and Secrets, définir la variable texte `GOOGLE_CLIENT_ID` avec ce Client ID pour **Preview**. Ajouter la même variable à **Production** uniquement quand le domaine de production est prêt. Pour l'instant, ne configurer/tester que Preview.
8. Le navigateur lit le Client ID public depuis `GET /api/config`; la même variable `GOOGLE_CLIENT_ID` sert au serveur pour vérifier l'audience du jeton. Il n'y a donc plus de Client ID à éditer dans un fichier JavaScript statique.

Le Client ID est un identifiant public, pas un secret. Le flux actuel ne nécessite pas de Client Secret. Le jeton ID reçu de Google reste en mémoire de page et est envoyé comme Bearer token aux Pages Functions; le serveur vérifie sa signature, son émetteur, son audience et ses dates d'expiration. Ne jamais stocker le jeton dans `localStorage` ou `sessionStorage`.

Références officielles:
- [Créer un Client ID Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
- [Configuration des bindings Cloudflare Pages](https://developers.cloudflare.com/pages/functions/bindings/)
- [Preview deployments et alias de branche](https://developers.cloudflare.com/pages/configuration/preview-deployments/)
## 2. Créer D1

1. Dans Cloudflare Dashboard > Workers & Pages > D1 SQL Database, créer une base dédiée `digital-learning-marketplace-preview`. Garder la Production sur une base séparée.
2. Copier son identifiant D1 dans le Dashboard uniquement. Ne pas le mettre dans un fichier public ni le transmettre dans un chat.
3. Dans Pages > Settings > Bindings > Add > D1 database bindings, ajouter le binding **DB** et sélectionner cette base.
4. Utiliser uniquement une base D1 **Preview neuve et distincte** pour le premier test. Après vérification qu'elle est vide, appliquer les migrations dans l'ordre `0001` à `0008` depuis la branche d'intégration commission/reversal. Les migrations `0005_bsc_crypto_payments.sql`, `0006_commission_wallet_posting.sql` et `0007_checkout_resume.sql` ajoutent les tentatives BNB, le ledger de commissions et la reprise des paiements. `0008_purchase_reversals.sql` ajoute le journal immuable des refunds/chargebacks et les garde-fous SQL associés, en réutilisant le compte de compensation gelé créé par `0006` (aucun deuxième compte système). La présence de ces migrations n'active pas les paiements: `BSC_CHECKOUT_ENABLED` doit rester absent/faux. `0006` crée une identité système non connectable et un compte de compensation MGA gelé; le code de confirmation exige aussi un compte admin humain existant. Vérifier les tables, index et triggers après chaque migration.
5. Avant de promouvoir un compte, vérifier son `auth_subject` dans `users`; promouvoir seulement un compte connu et autorisé. Ne jamais exposer une route web de promotion de rôle.

Si Wrangler est installé et connecté localement, la commande d'application distante utilise le nom réel de la base créée :

```sh
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0001_initial_schema.sql
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0002_payments_referrals_audit.sql
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0003_media_multipart_uploads.sql
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0004_payment_attempts.sql
# Sur une base Preview neuve uniquement, après vérification du nom de la base:
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0005_bsc_crypto_payments.sql
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0006_commission_wallet_posting.sql
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0007_checkout_resume.sql
# Après intégration de la branche qui contient le schéma de reversal:
npx wrangler d1 execute digital-learning-marketplace-preview --remote --file=migrations/0008_purchase_reversals.sql
```

Ne pas lancer ces migrations à l'aveugle sur une base existante: vérifier d'abord son état pour éviter une réapplication.

## 3. Déployer Pages (après les étapes précédentes)

1. Connecter le dépôt GitHub `pascalnanousympathie-alt/digital-learning-marketplace` à Cloudflare Pages et définir `main` comme branche Production. Autoriser les Preview deployments pour la branche `feature/live-catalogue-api` (l'alias de Preview attendu est `feature-live-catalogue-api.<nom-projet>.pages.dev`).
2. Build command : `npm run build`.
3. Build output directory : `dist`.
4. Vérifier que le répertoire `functions/` est inclus dans la racine du projet Pages (il est à la racine du dépôt, pas dans `public/`). La configuration de build reste `npm run build` avec sortie `dist`.
5. Configurer le binding D1 `DB`, la variable `GOOGLE_CLIENT_ID` et un seul backend de stockage privé dans l'environnement **Preview**: soit le binding R2 `MEDIA_BUCKET`, soit les quatre variables B2 `B2_S3_ENDPOINT`, `B2_BUCKET`, `B2_KEY_ID` et `B2_APPLICATION_KEY` (les deux dernières comme Secrets). Si `MEDIA_BUCKET` existe, il est prioritaire sur B2. Pour B2, ne pas créer de binding `MEDIA_BUCKET` dans Preview. Les paramètres Preview et Production sont indépendants; ne pas configurer ou déployer Production dans cette étape.
6. Déployer uniquement en Preview et tester `/api/health`, `/api/me`, la soumission vendeur (403 sans achat payé), et la modération (403 pour un rôle member).
7. Ne passer en production qu'après revue explicite, tests de sécurité et configuration des domaines OAuth de production.

Le `npm run dev` actuel sert les fichiers statiques uniquement; il ne simule pas Pages Functions. Pour un test local réaliste, utiliser Wrangler Pages local après installation/configuration de Wrangler et D1 local.

## 4. Stockage privé des médias — R2 ou Backblaze B2

L'application accepte deux backends privés derrière la même interface serveur. Choisir **un seul** backend pour Preview:

### Option A — Cloudflare R2
1. Créer un bucket privé séparé pour les médias; ne jamais activer l'accès public ni le domaine public R2.
2. Dans Pages > Settings > Bindings > Add > R2 bucket, ajouter le binding **MEDIA_BUCKET** vers ce bucket pour **Preview** uniquement.
3. Le binding `MEDIA_BUCKET` est prioritaire si présent. Aucun lien public ni clé d'objet n'est renvoyé au navigateur.

### Option B — Backblaze B2 S3-compatible
1. Créer un bucket **Private** dédié dans Backblaze B2 et noter sa région exacte.
2. Créer une Application Key restreinte à ce seul bucket, avec lecture, écriture et suppression uniquement. Ne pas utiliser la Master Application Key.
3. Dans Cloudflare Pages > Settings > Variables and Secrets, configurer pour **Preview uniquement**:
   - `B2_S3_ENDPOINT` — variable: `https://s3.<region>.backblazeb2.com` avec la région réelle du bucket;
   - `B2_BUCKET` — variable: nom exact du bucket;
   - `B2_KEY_ID` — Secret: Key ID de l'Application Key;
   - `B2_APPLICATION_KEY` — Secret: Application Key.
4. Ne pas configurer `MEDIA_BUCKET` dans Preview lorsque B2 est choisi, car le binding R2 existant est prioritaire. Ne jamais enregistrer ces secrets dans Git, `wrangler.toml`, le frontend ou les logs. Ne pas activer l'accès public B2.
5. Examiner les règles Lifecycle B2: suppression des versions non courantes après 7 jours et annulation des multipart uploads incomplets après 7 jours; ne pas expirer les versions courantes du préfixe `products/`.

### Comportement commun
L'upload vendeur utilise le protocole multipart: `POST` crée un transfert, `PUT?action=part` envoie chaque bloc, `GET` retrouve les blocs reçus, `POST?action=complete` assemble l'objet et `DELETE` annule. Le formulaire accepte PDF, MP4 et WebM; la taille des blocs s'adapte de 8 à 64 MiB, jusqu'à 10 000 blocs. Les limites réelles du fournisseur et de la plateforme restent applicables. Le quota reste de 30 médias par produit. Le serveur vérifie MIME, extension, signature du premier bloc, propriétaire et statut produit; les métadonnées restent `pending` dans D1.

Aucun lien public ni clé d'objet n'est renvoyé au navigateur. Avant usage réel, ajouter l'inspection antivirus/contenu et vérifier le nettoyage des multipart uploads abandonnés. Sans `DB`, un backend privé valide et la migration `0003`, l'API n'est pas opérationnelle.

## État et garde-fiarovana

- Aucun identifiant D1, secret OAuth, token ou clé privée ne doit être commité.
- Aucun déploiement n'est réalisé par ce guide.
- Les paiements, retraits, KYC et crypto restent désactivés.
- L'offre gratuite Cloudflare a des quotas; surveiller les limites et ne pas activer de facturation automatique. Backblaze B2 a ses propres quotas et tarifs; vérifier le tableau de bord B2 avant toute activation.

## 6. Lecture sécurisée pour la modération
- L'endpoint `GET /api/admin/media/:id` utilise le binding `DB`, l'un des backends privés R2/B2 et l'authentification Google. Seuls les rôles D1 `moderator` et `admin` peuvent consulter les médias encore en attente.
- Les médias sont transmis par proxy authentifié; aucune URL publique ni clé d'objet R2/B2 n'est exposée. Types servis: PDF, MP4 et WebM uniquement. Le backend choisi doit rester privé. Le transfert réel reste indisponible tant que `DB`, le backend privé et les migrations ne sont pas configurés dans l'environnement Pages ciblé.
- L'interface de modération appelle cet endpoint avec le jeton Google conservé en mémoire et prévisualise PDF/MP4/WebM via Blob URL temporaire; la Blob URL est révoquée à la fermeture. Le déploiement Cloudflare et les bindings ne sont pas encore vérifiés.


## 7. Checkout crypto BNB Chain — préparation, non activée
- Le checkout n'accepte plus de prestataire mobile money. Le webhook historique `/api/webhooks/payments/:provider` répond désormais 404.
- `POST /api/checkout` crée une commande `pending` et une cotation en Binance-Peg BSC-USD (BEP-20), réseau BNB Smart Chain `chainId=56`, contrat `0x55d398326f99059fF775485246999027B3197955`, 18 décimales. Le prix MGA est converti avec le taux entier `MGA_PER_USDT`; la cotation est arrondie au millionième de token supérieur et expire après 15 minutes.
- Le checkout est bloqué par défaut tant que `BSC_CHECKOUT_ENABLED` n'est pas exactement `true`. Garder cette variable absente ou à `false` dans Preview et Production tant que l'activation n'a pas été explicitement autorisée.
- Configurations nécessaires à une future activation: `BSC_CHECKOUT_ENABLED=true`, `MGA_PER_USDT` (taux MGA pour 1 BSC-USD, entier positif) et `BSC_PAYMENT_WALLET` (adresse publique de réception BSC). Ne jamais stocker de clé privée ou de phrase de récupération. Aucun de ces paramètres ne doit être activé pour ce simple travail de configuration.
- Migration `0005_bsc_crypto_payments.sql` à appliquer après revue de l'état D1.
- `POST /api/crypto/confirm` vérifie `eth_chainId=0x38`, le reçu réussi, l’événement ERC-20 `Transfer`, le contrat exact, l’expéditeur, le destinataire, le montant exact et 12 confirmations. Avec les migrations `0005`/`0006`, le batch D1 passe l'achat à `paid` et comptabilise les parts vendeur/affilié/admin dans `commission_ledger` et le wallet MGA par écritures équilibrées/idempotentes. Le hash de transaction est unique en base; les commissions et inversions ont des contraintes d'idempotence. Les transferts minés avant expiration restent confirmables même si les 12 confirmations arrivent ensuite; les transferts tardifs sont marqués dans l'audit. CI PR #2 run #115 (2026-12-03) a validé 96/96 tests, la syntaxe JS et le build sur le dernier commit de la branche. Aucune migration distante n'a été appliquée. RPC configurable via `BSC_RPC_URL`, sinon RPC public BNB Chain.
- Le frontend propose Connect Wallet via le fournisseur EIP-1193 injecté, demande la connexion et bascule vers BNB Smart Chain. L’adresse reste en mémoire de page; aucune phrase de récupération ou clé privée n’est demandée.
- Le catalogue propose désormais une préparation de cotation BNB, puis un bouton séparé d'envoi BEP-20 qui déclenche uniquement la fenêtre de confirmation du wallet après action explicite du membre; le hash est ensuite envoyé à `POST /api/crypto/confirm` pour vérification manuelle.
- BLOCKED pour paiement effectif: `BSC_CHECKOUT_ENABLED` reste absent/faux, les migrations BNB restent facultatives et non appliquées au D1 distant, et aucun environnement Preview n'est configuré. Aucun transfert wallet, paiement réel, migration distante ni déploiement n'a été exécuté.

## Inversion comptable d'un achat
- `POST /api/admin/purchases/:id/reverse` est réservé au rôle D1 `admin`; le corps exige `kind=refund|chargeback`, un `externalReference` et un motif de 5 à 1000 caractères. Un `refund` exige aussi le hash BSC du transfert retour intégral; un `chargeback` n'accepte pas de hash.
- L'endpoint revalide le paiement initial et le retour BSC (contrat, expéditeur, destinataire, montant exact, réseau 56 et 12 confirmations), écrit un `purchase_reversals` immuable, révoque les commissions et inverse les écritures wallet disponibles dans un batch D1 équilibré. Il réutilise le compte de compensation gelé de `0006`; les commissions réservées ou les soldes MGA insuffisants bloquent l'opération. Aucun transfert externe n'est envoyé par le serveur.
- Le serveur n'envoie jamais de transfert externe et ne détient aucune clé privée. Pour `refund`, l'administrateur doit fournir le hash d'un transfert intégral déjà envoyé au wallet du payeur; l'API ne fait que vérifier ce reçu et comptabiliser l'inversion. Pour `chargeback`, elle enregistre la référence du litige sans prétendre envoyer des fonds.

- Une transaction BEP-20 exacte n'est pas rejetée uniquement parce que les 12 confirmations arrivent après l'expiration du devis: le serveur vérifie l'horodatage du bloc et marque `latePayment` dans l'audit, afin de ne pas bloquer automatiquement un transfert déjà exécuté. Le devis expiré n'autorise pas un nouvel envoi depuis l'interface.

- Vérification actuelle: PR #2, checkpoint `ab4604520ec1301ef3460dd7e5576a973d6eaf2d`, run GitHub Actions #115 — 96/96 tests PASS, `node --check public/assets/app.js` PASS et `npm run build` PASS. Ces résultats ne remplacent pas un test E2E dans Cloudflare Preview.


## Reprise durable des paiements BNB
- Appliquer les migrations dans l'ordre jusqu'à `0008_purchase_reversals.sql` sur la base D1 de Preview après vérification du schéma existant et seulement après intégration de la branche dédiée. La migration 0007 ajoute `sender_wallet_address` à `crypto_payment_attempts`; la migration 0008 ajoute le journal et les triggers de reversal.
- Le binding D1 doit être nommé `DB`. `GET /api/me/checkouts` récupère les commandes pending du membre Google authentifié; le hash et l'adresse publique sont enregistrés dans D1 lors du premier appel de confirmation après l'envoi wallet.
- Après fermeture ou rechargement du navigateur, le membre se reconnecte avec Google puis ouvre **Mon espace > Paiements à reprendre** et choisit **Reprendre**. Les transferts en attente peuvent être revérifiés sans reconnecter le wallet, car seule l'adresse publique déjà associée à la tentative est utilisée pour vérifier l'événement Transfer.
- Ne jamais persister le jeton Google, la seed phrase ou une clé privée. Le hash et l'adresse publique sont des références de suivi, pas des secrets.
- Cette reprise ne rend pas le paiement actif: conserver `BSC_CHECKOUT_ENABLED` absent/faux. La recette Preview doit rester bloquée tant que l'activation du checkout n'a pas été explicitement autorisée.


## Validation de la reprise checkout — 2026-12-03
- CI sur le commit `2ab50db7855e83e76d7f403084e5d26d22d0efd8`: PR run #145, **101/101 tests PASS**, syntaxe JavaScript navigateur PASS, production build PASS.
- La reprise après rechargement est prête côté code, mais nécessite la migration 0007 dans la base D1 Preview et un déploiement Preview des Pages Functions pour être testée de bout en bout.
- Ces opérations ne sont pas exécutées: aucun accès Cloudflare Preview ni migration distante vérifiée à ce stade. Garder `BSC_CHECKOUT_ENABLED` absent/faux.


## Configuration publique Google unifiée — 2026-12-03
- Le fichier statique `public/assets/config.js` a été retiré. Le navigateur obtient maintenant `googleClientId` depuis `GET /api/config`.
- Dans Pages Preview, définir uniquement la variable texte `GOOGLE_CLIENT_ID`. C'est le même Client ID Web public que les Pages Functions utilisent pour vérifier le jeton.
- N'ajouter aucun `GOOGLE_API_KEY`, `GOOGLE_CLIENT_SECRET` ni secret Google supplémentaire pour le flux GIS actuel. Ne pas mettre de secret dans la variable publiée par `/api/config`.
- La migration 0007 doit être exécutée après 0005 et 0006 pour la reprise durable des commandes BNB. Les migrations Preview et Production doivent rester séparées; ne jamais exécuter les commandes distantes sur une base existante sans inspection préalable.


## Remarques Preview/Production
- Cloudflare Pages configure les bindings et variables pour Preview et Production séparément. Créer une base D1 Preview dédiée et choisir un backend de stockage privé (R2 ou B2); ne pas réutiliser une base ou un bucket de production.
- L'alias de branche Cloudflare est plus stable que l'URL hash de chaque déploiement. Ajouter l'alias `feature-live-catalogue-api.<nom-projet>.pages.dev` aux origines JavaScript autorisées Google une fois le nom Pages connu.
- Les commandes Wrangler ci-dessus ciblent explicitement `digital-learning-marketplace-preview`. Vérifier le nom réel et l'état vide de cette base avant chaque première exécution; ne jamais appliquer ces commandes au D1 Production.

## Dernière validation CI — 2026-12-03
- HEAD `717f1e03de161fea3289e28f1736bb16c29429b7`, PR run #166 et push run #165: 103/103 tests PASS; syntaxe JS navigateur et production build PASS.
- Le test de `GET /api/config` vérifie qu'il ne révèle que le Client ID public et ne divulgue ni Client Secret ni valeurs wallet.
- La configuration réelle du domaine OAuth, de D1/R2 Preview et des migrations distantes n'est pas encore exécutée.

## État opérationnel vérifié — 2026-12-03
- HEAD CI-tested: `bf59d1f9b39b48655301dda589666b217c53e18e`; GitHub Actions PR run #171 et push run #170: **103/103 tests PASS**, vérification syntaxique JavaScript PASS, build de production PASS.
- L'opérateur a fourni le Google OAuth Web Client ID. Ne pas l'inscrire dans Git; la configuration distante attend uniquement la variable texte Preview `GOOGLE_CLIENT_ID`.
- Le domaine OAuth Preview exact n'est pas encore vérifié. Le champ `name` de `wrangler.toml` et le nom du dépôt ne prouvent pas le nom du projet Cloudflare Pages. N'utiliser aucune origine déduite/présumée comme domaine réel. Après création du projet, prendre l'alias Preview exact affiché par Cloudflare: `https://feature-live-catalogue-api.<nom-pages-réel>.pages.dev`, puis l'autoriser dans Google.
- L'origine proposée précédemment à partir d'un nom de projet supposé n'a pas été vérifiée; ne la considérer comme valide qu'après comparaison avec le vrai domaine Pages.
- Une session Cloudflare authentifiée est accessible via Opera, mais l'interface SPA Dashboard est instable. Les API JSON same-origin permettent les lectures; l'écriture D1 renvoie HTTP 403 et R2 demande activation depuis le Dashboard. Aucun projet Pages, base D1, bucket R2, binding, migration distante ou déploiement n'a été créé/modifié. Ne pas toucher à Production.


## Résultats du diagnostic du Dashboard — 2026-12-03
- Le Browser Connector répond sur les pages JSON simples de même origine. Le Dashboard SPA (notamment `/workers-and-pages`) reste bloqué sur `Loading dashboard` ou affiche `Timeout — Request timed out`. Le problème n'est donc pas une panne générale du Browser Connector.
- Le profil Opera était sous forte pression mémoire: 15 renderers pour une limite souple de 4, environ 142 MB de RAM disponible, swap presque épuisé, et un renderer à ~32% CPU/~551 MB RSS. La fermeture des tabs de test a supprimé ce renderer et remonté la RAM disponible à ~921 MB; le SPA Dashboard continue toutefois à échouer après nettoyage.
- Via l'URL JSON de même origine, les lectures authentifiées suivantes ont fonctionné:
  - `GET /api/v4/accounts/{account_id}/pages/projects`: succès, `total_count=0`.
  - `GET /api/v4/accounts/{account_id}/d1/database`: succès, `total_count=0`.
  - `GET /api/v4/accounts/{account_id}/r2/buckets`: erreur 10042, activer R2 depuis le Dashboard.
- La tentative de création du D1 Preview `digital-learning-marketplace-preview` a renvoyé HTTP 403; le GET suivant confirme qu'aucune base n'a été créée. Aucun second POST n'a été tenté.
- Aucun projet Pages, D1, bucket R2, binding, migration ou déploiement n'a été créé. Le Client ID n'est pas inclus dans Git; ne pas utiliser ni partager de cookie, token, Client Secret ou clé API.
- Pour la suite: rétablir l'accès à l'interface Dashboard ou fournir une autorisation Cloudflare limitée aux opérations D1/R2 nécessaires. Ne jamais activer un plan payant, ajouter un moyen de paiement, ni modifier Production sans instruction explicite.


## Latest infrastructure checkpoint — 2026-12-04 (supersedes older dashboard snapshots)
- D1 database digital-learning-marketplace-preview is now visible in the authenticated Dashboard (ID 8ff2703d-da67-41ff-8b3d-a933c74fe809). Its schema is not yet authoritatively inspected. Do not run the migration commands above until the existing schema is listed and reconciled.
- The earlier read-only API listing and later Dashboard view were inconsistent. SQL read/write requests through the browser session currently receive HTTP 403 / security challenge. Migrations 0001–0007 have only passed isolated SQLite validation; none has been applied remotely.
- Cloudflare Pages project and Preview bindings remain unverified/not configured. Keep Production isolated and BSC_CHECKOUT_ENABLED absent/false.
- Existing B2 bucket academie-numerique-private is private and encrypted, but B2 API access is blocked by account standing / phone verification. No restricted Application Key is active.
- PR #2 CI run #175: 103/103 tests PASS. PR #3 latest HEAD CI run #228: 108/108 tests PASS, JS syntax and build PASS. CI does not prove live Cloudflare/B2 operation.

## Latest verified infrastructure checkpoint — 2026-12-04

Cet état est plus récent que les étapes préparatoires ci-dessus; il décrit ce qui a été réellement vérifié le 2026-12-04.

### D1 Preview
- La base `digital-learning-marketplace-preview` existe (ID `8ff2703d-da67-41ff-8b3d-a933c74fe809`).
- Les migrations `0001_initial_schema.sql` à `0007_checkout_resume.sql` ont été appliquées à cette base Preview et sont enregistrées dans `d1_migrations`.
- Vérification en lecture seule: 17 tables applicatives présentes; `PRAGMA foreign_key_check` ne retourne aucune violation; la colonne `crypto_payment_attempts.sender_wallet_address` est présente.
- La migration 0006 crée intentionnellement un utilisateur système non connectable et un wallet de compensation MGA gelé. Aucun compte membre, vendeur, achat ou paiement de test n'a été créé.
- Ne pas réappliquer les migrations sur cette base déjà migrée. Ne jamais cibler D1 Production.

### Cloudflare Pages
- L'API de liste des projets Pages renvoie HTTP 200 et `total_count=0`; le Dashboard indique également « No projects found ».
- La tentative de création du projet `academie-numerique-preview` avec binding D1 Preview uniquement et déploiements Production automatiques désactivés a reçu HTTP 403, page HTML Cloudflare « Sorry, you have been blocked » (Ray ID `a64b6d5f0bdfaec8`).
- Aucun projet Pages, binding Pages ou déploiement n'a été créé. Résoudre le challenge via un parcours Dashboard autorisé ou le support Cloudflare; ne pas contourner le WAF et ne pas répéter le même POST bloqué.
- Le bandeau de cookies a été fermé avec « Reject All »; « Accept All Cookies » n'a pas été sélectionné.

### Sécurité / état non résolu
- Le bucket B2 privé `academie-numerique-private` (ID `2862564770e34b0ead230917`) existe et son chiffrement est activé.
- Aucune Application Key restreinte active n'a été vérifiée. La dernière soumission de création a retourné « Your session has expired. Please login. »; aucune clé n'a été générée.
- Le Client ID OAuth Google existe côté opérateur, mais la variable Preview `GOOGLE_CLIENT_ID` et le flux de connexion réel restent à vérifier.
- Garder `BSC_CHECKOUT_ENABLED` absent/faux. Aucun merge, déploiement Production, paiement réel ou migration D1 Production n'a été réalisé.

## Vérification la plus récente — 2026-12-04 (après le diagnostic B2)

### Pages Preview
- Le compte Cloudflare est authentifié dans la session Opera et la navigation du Dashboard est visible. Toutefois, la route Workers & Pages reste bloquée sur « Loading dashboard »; le conteneur React principal reste vide lors des contrôles DOM. Aucun formulaire de création Pages exploitable n'est actuellement affiché.
- La dernière tentative de création API connue a reçu HTTP 403 avec la page Cloudflare « Sorry, you have been blocked » et le Ray ID a64b6d5f0bdfaec8. Aucune nouvelle tentative POST identique n'a été faite et aucun contournement WAF n'est autorisé.
- Le listing Pages précédent indiquait total_count=0. Aucun projet academie-numerique-preview, alias pages.dev, binding Pages ou déploiement n'a été créé/vérifié. Le projet reste **BLOCKED** jusqu'au rétablissement d'un parcours Dashboard autorisé.

### D1 Preview
- La base digital-learning-marketplace-preview (ID 8ff2703d-da67-41ff-8b3d-a933c74fe809) est déjà migrée avec 0001–0007; 17 tables applicatives et PRAGMA foreign_key_check sans violation ont été vérifiés précédemment.
- Ne pas réappliquer les migrations ni cibler Production. Aucun binding Pages ne peut être configuré tant que le projet Pages n'existe pas.

### Backblaze B2 — mise à jour d'état
- Le bucket privé et chiffré academie-numerique-private (ID 2862564770e34b0ead230917, endpoint https://s3.us-east-005.backblazeb2.com) est toujours le bucket prévu.
- Le CLI B2 5.0.4 est installé et l'autorisation locale Master est confirmée. Une Application Key permanente academie-numerique-preview a été créée et vérifiée par b2 key list --long: bucket unique academie-numerique-private, préfixe products/, capacités listBuckets,listFiles,readFiles,writeFiles,deleteFiles, sans expiration.
- Le secret reste dans un fichier local Termux protégé en mode 0600; il n'est pas dans le dépôt. L'essai bucket list global avec cette clé restreinte est rejeté par conception; les opérations futures doivent spécifier le bucket et le préfixe. Le test S3 SigV4 de lecture, multipart upload et suppression attend toujours un environnement Pages Preview; aucun objet de test n'a été créé.
- Aucune variable ou secret B2 n'a été configuré dans Cloudflare puisque le projet Pages n'existe pas.

### Sécurité / déploiement
- Garder BSC_CHECKOUT_ENABLED absent/faux. Ne pas activer R2 payant, ajouter un moyen de paiement, exécuter une migration distante, effectuer un paiement réel ou toucher à Production sans autorisation séparée.
- PR #3 reste Draft/Open, non fusionnée. Ces changements d'état ne prouvent pas un déploiement ni un test d'intégration.


## Test B2 complémentaire — 2026-12-04
- Le code de l'adaptateur B2 du PR #3 (blob SHA 983afc2efd68b9252dd5e2cc8542792e73045633) a été exécuté localement avec le secret restreint local et l'endpoint us-east-005.
- Une requête GET SigV4 en lecture seule sur un chemin absent sous products/ retourne HTTP 404 attendu et l'adaptateur retourne null: la signature et l'accès au bucket/préfixe sont acceptés par B2. Aucun objet n'a été créé ou supprimé.
- Les tests multipart avec écriture/suppression restent réservés à Pages Preview; aucun secret n'est configuré dans Cloudflare tant que le projet Pages n'est pas créé.


## CI after latest operational/documentation updates — 2026-12-04
- Latest PR #3 HEAD: 4b19b916a1fda94d38a69fc7ba70ff1f765a4eed.
- GitHub Actions push run #264 (ID 47401253840) and pull_request run #265 (ID 47401261849) both completed with conclusion **success**.
- The Ubuntu job reported **109 tests passed, 0 failed**; browser JavaScript syntax check PASS; production asset build PASS. All required job steps completed successfully.
- These are isolated CI tests/builds only. They do not prove Pages deployment, D1 binding, live B2 multipart writes, or production readiness.


## Cloudflare Dashboard / Pages investigation — additional checkpoint 2026-12-04

- Rechecked the authenticated Dashboard in Opera. The Workers & Pages route and the official Support route (including the documented `?to=/:account/support` route) both render only “Loading dashboard”; the React root remains empty.
- The current Dashboard entry bundle `/assets/app.855531ae.js` returns HTTP 200 with JavaScript content type (1191 bytes), but its imported chunks `/assets/cf-rolldown-runtime.1e8a5d20.js` and `/assets/cf-init.e0a8b10e.js` return HTTP 200 with `text/html`, `cf-cache-status: BYPASS`, and `cache-control: no-store`. In the authenticated browser, `cf-init-core` reports `TypeError: Failed to fetch`; other Dashboard API requests time out or report `ERR_TUNNEL_CONNECTION_FAILED`. Read-only same-origin probes returned HTTP 200 for `/api/v4/system/bootstrap`, account organizations, and the Pages projects list; the Pages projects result array remains empty. The account Access-organizations endpoint returned HTTP 403.
- The public Cloudflare status page currently lists Dashboard, API, and Pages as Operational. The separate Cloudflare Observability Dashboard/API incident on Dec 4, 2026 (12:52–15:29 UTC) is resolved and does not establish the cause of this persistent account/session-specific Dashboard failure. Do not describe this as a confirmed global outage.
- The external support URL attempted in the browser redirected to developer documentation; the Dashboard Support route remains on “Loading dashboard”. The Cloudflare Community site showed a “Just a moment...” challenge. No challenge was bypassed, no support case was submitted, and no public post was published.
- The account is on the Free plan. Cloudflare's current support guidance limits Free-plan support cases to billing, account, and registrar issues; technical issues are directed to the Community/Discord. This Dashboard access problem may need to be raised as an account-access issue if the Support portal becomes available.
- Wrangler CLI installation was attempted only in a temporary directory outside the repository. npm/pnpm installs did not finish within reasonable resource use and were terminated; no Wrangler binary or OAuth credential was installed. No API token was created or requested.
- **Do not create a Direct Upload Pages project as a workaround.** Cloudflare's current documentation states that a Direct Upload project cannot later be switched to Git integration. The intended GitHub-connected Pages project therefore remains the required architecture; preserve it until the authenticated Git integration flow is working.
- No identical POST to the blocked Dashboard endpoint was repeated; no WAF challenge was bypassed. No Pages project, binding, Preview secret, or deployment was created.

References: Cloudflare Status (https://www.cloudflarestatus.com/services); incident history (https://www.cloudflarestatus.com/incidents/d8gph0w0uzdx); Pages Git integration (https://developers.cloudflare.com/pages/configuration/git-integration/); Direct Upload limitations (https://developers.cloudflare.com/pages/get-started/direct-upload/); Cloudflare support plans (https://developers.cloudflare.com/support/contacting-cloudflare-support/).


## Cloudflare Pages Git integration progress — latest check 2026-12-04

- The authenticated Workers & Pages Dashboard has recovered from the earlier blank/loading state. Current UI shows the main Workers & Pages content and the account's empty project list.
- The official creation menu exposes **From Git repository**, with the GitHub submenu option. The GitHub integration flow was opened at `/workers-and-pages/create?method=github-repository` and the repository-selection dialog appeared. This is the required Git-connected route; Direct Upload was not selected.
- The dialog indicates that no GitHub provider connection exists yet and provides a **Connect GitHub account** action. That action redirected to the official GitHub OAuth sign-in page (“Sign in to GitHub to continue to Cloudflare Workers and Pages”). The operator must complete GitHub sign-in and explicitly review/approve OAuth consent in the browser. No password, OTP, passkey, or consent was handled by the assistant.
- No repository has yet been selected, and no Pages project, binding, Preview secret, or deployment has been created. The next step after user-controlled OAuth consent is selecting `pascalnanousympathie-alt/digital-learning-marketplace` and configuring the Preview-only settings.
- Keep the Git integration architecture. Do not choose “Upload your static files” or Direct Upload; Cloudflare documents that Direct Upload projects cannot later be converted to Git integration.
- Support portal still failed to render its account page; Community remains gated by a Cloudflare challenge. No case/post submitted and no challenge bypassed.


## Dernier état — récupération du Dashboard et raccordement GitHub (2026-12-04)

- Le Dashboard Workers & Pages est de nouveau rendu dans Opera: le root React est chargé (279 KB), la navigation, le contenu de la page et le menu « Create application » sont visibles. Le problème initial de page vide/chargement est donc **récupéré à ce contrôle**; les erreurs de console anciennes ne doivent plus être considérées comme le statut actuel sans nouveau diagnostic.
- Menu validé: « Create application » → « From Git repository » → « Connect GitHub ». Le flux est resté sur l'option GitHub; les options Upload/Direct Upload n'ont pas été utilisées.
- Le dialogue Select a repository s'est ouvert et demandait de connecter un compte GitHub. Le bouton Connect GitHub account a redirigé vers GitHub Sign in avec le message « Sign in to GitHub to continue to Cloudflare Workers and Pages ». L'onglet GitHub est actuellement actif dans Opera.
- **Action requise du propriétaire du compte:** terminer le login GitHub et examiner/accepter l'autorisation OAuth de Cloudflare Workers and Pages. Aucune information d'identification, OTP, passkey ou consentement n'a été saisie par l'assistant. Restreindre l'installation au dépôt `pascalnanousympathie-alt/digital-learning-marketplace` si GitHub propose le choix des dépôts.
- Après l'autorisation, sélectionner le dépôt ci-dessus, puis confirmer les paramètres avant toute création: projet cible `academie-numerique-preview`; répertoire racine `/`; build `npm run build`; sortie `dist`; branche Preview `feature/backblaze-b2-private-storage`; branche de production `main` avec déploiement automatique de Production désactivé jusqu'à validation explicite. Ne pas cliquer sur Begin setup/Deploy avant de vérifier que le flux permet de garder Production en pause.
- Après création du projet seulement: configurer le binding D1 `DB` vers `digital-learning-marketplace-preview` (ID `8ff2703d-da67-41ff-8b3d-a933c74fe809`) et les variables Preview `GOOGLE_CLIENT_ID`, `B2_S3_ENDPOINT`, `B2_BUCKET`, puis les secrets Preview `B2_KEY_ID` et `B2_APPLICATION_KEY`. Ne pas ajouter de binding Production ni exposer les secrets côté navigateur.
- Pages API vérifiée précédemment: HTTP 200, success true, tableau de projets vide. Aucun projet, liaison, secret Preview ou déploiement n'a encore été créé.
- Garder `BSC_CHECKOUT_ENABLED` absent/faux. Ne pas fusionner PR #2/#3 et ne pas modifier Production.

## Code applicatif — correctif upload multipart

- Le correctif PR #3 ajoute `part_size` à la projection SQL `uploadRecord()`. La migration 0003 avait déjà la colonne; son omission dans le SELECT provoquait une taille attendue NaN pour les blocs.
- Le mock de test renvoie désormais uniquement les colonnes SELECT, et la suite vérifie ce comportement. PR CI #284: 109/109 tests PASS, syntaxe navigateur PASS, build PASS. PR CI #286 (après documentation): même résultat, 109/109 PASS et build PASS.
- PR #3 reste Draft/Open/non fusionnée; le dernier commit de documentation courant est `73ff476cac5a50d7dea824841836f57fc90f1785`.


## Correction — choix du workflow Git Cloudflare (2026-12-04)

- Le menu général `Create application → From Git repository` ouvre le nouveau flux Workers Builds (« Create a Worker »), et non le flux Pages historique. Il avait été ouvert pour diagnostic; aucun Worker ni projet n'y a été créé. L'onglet OAuth correspondant à ce premier essai a été fermé.
- Le workflow Pages approprié a été identifié sur la page `/workers-and-pages/create/pages`, qui affiche « Get started with Pages » et deux options distinctes. Le lien « Get started » de la carte **Import an existing Git repository** cible `/pages/new/provider/github`; la seconde carte « Drag and drop your files » (upload) n'a pas été choisie.
- Sur la page Pages GitHub, le bouton « Connect GitHub » a ouvert un nouvel onglet GitHub Sign in. Cet onglet est maintenant actif dans Opera et correspond au flux Pages. Il attend la connexion et le consentement OAuth du propriétaire du compte.
- Après login et autorisation, le flux Pages affiche les étapes « Select repository → Set up builds and deployments → Deploy site ». Sélectionner le dépôt `pascalnanousympathie-alt/digital-learning-marketplace`; vérifier la configuration Preview et le contrôle des déploiements Production avant toute action « Deploy site ».
- Aucun dépôt n'a encore été sélectionné, aucun Pages project/binding/Preview secret n'a été créé, et aucun déploiement n'a été déclenché.


## Paramètres Pages Preview préparés — à appliquer après OAuth GitHub

- Framework preset: **None / Other** (site statique + Pages Functions).
- Root directory: `/`; build command: `npm run build`; build output directory: `dist`.
- Build variable `NODE_VERSION=24` pour aligner le runtime de build Pages sur le CI GitHub Actions. Le Build Image v3 Pages utilise Node 22 par défaut, mais `NODE_VERSION` permet de fixer la version; le code de build utilise `import.meta.dirname`.
- Ajouter le binding D1 `DB` **dans l'environnement Preview uniquement** vers `digital-learning-marketplace-preview` (ID `8ff2703d-da67-41ff-8b3d-a933c74fe809`). Ne pas configurer un binding Production.
- Variables d'environnement Preview: `GOOGLE_CLIENT_ID` (valeur publique du client Web OAuth), `B2_S3_ENDPOINT=https://s3.us-east-005.backblazeb2.com`, `B2_BUCKET=academie-numerique-private`.
- Secrets Preview: `B2_KEY_ID` et `B2_APPLICATION_KEY`. Entrer le secret directement dans l'interface Cloudflare; ne jamais l'inscrire dans Git, Wrangler suivi ou le frontend.
- Garder `MEDIA_BUCKET` **absent** dans Preview lorsque B2 est utilisé: `getMediaBucket()` privilégie intentionnellement le binding R2 `MEDIA_BUCKET` lorsqu'il existe.
- Production branch cible: `main`; Preview branch autorisée: `feature/backblaze-b2-private-storage`. Avant toute action finale de création/déploiement, vérifier dans le formulaire que les déploiements automatiques de Production peuvent être suspendus; ne pas déployer la branche `main` tant que le propriétaire n'a pas validé Preview.
- Aucun de ces paramètres n'est encore configuré côté Cloudflare: le projet Pages n'existe pas et l'OAuth GitHub Pages attend toujours le login/consentement du propriétaire.

Référence Cloudflare Pages build image: https://developers.cloudflare.com/pages/configuration/build-image/; build configuration: https://developers.cloudflare.com/pages/configuration/build-configuration/.
