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
5. Configurer le binding D1 `DB`, le binding R2 privé `MEDIA_BUCKET` et la variable `GOOGLE_CLIENT_ID` dans l'environnement **Preview**. Les paramètres Preview et Production sont indépendants; ne pas configurer ou déployer Production dans cette étape.
6. Déployer uniquement en Preview et tester `/api/health`, `/api/me`, la soumission vendeur (403 sans achat payé), et la modération (403 pour un rôle member).
7. Ne passer en production qu'après revue explicite, tests de sécurité et configuration des domaines OAuth de production.

Le `npm run dev` actuel sert les fichiers statiques uniquement; il ne simule pas Pages Functions. Pour un test local réaliste, utiliser Wrangler Pages local après installation/configuration de Wrangler et D1 local.

## 4. R2 privé — code prêt, binding à configurer

1. Créer un bucket privé séparé pour les médias; ne jamais activer l'accès public ni le domaine public R2.
2. Dans Pages > Settings > Bindings > Add > R2 bucket, ajouter le binding **MEDIA_BUCKET** vers ce bucket pour **Preview** uniquement.
3. L'upload vendeur utilise le protocole multipart: `POST` crée un transfert, `PUT?action=part` envoie chaque bloc, `GET` retrouve les blocs reçus, `POST?action=complete` assemble l'objet et `DELETE` annule. Le formulaire accepte PDF, MP4 et WebM; il n'existe plus de plafond fixe de 25 MiB. La taille des blocs s'adapte de 8 à 64 MiB, jusqu'à 10 000 blocs (625 GiB théoriques); les limites de requête, mémoire, durée et quota du plan Cloudflare peuvent réduire la taille réellement transférable. Le quota reste de 30 médias par produit. Le serveur vérifie MIME, extension, signature du premier bloc, propriétaire et statut produit; il conserve les objets privés et les métadonnées en `pending` dans D1.
4. Le binding `MEDIA_BUCKET` doit rester privé. Aucun lien public ni clé d'objet n'est renvoyé au navigateur. Avant activation réelle, ajouter l'inspection antivirus/contenu et configurer le nettoyage des multipart uploads abandonnés. Sans `MEDIA_BUCKET`, `DB` et la migration `0003`, l'API n'est pas opérationnelle.

## État et garde-fiarovana

- Aucun identifiant D1, secret OAuth, token ou clé privée ne doit être commité.
- Aucun déploiement n'est réalisé par ce guide.
- Les paiements, retraits, KYC et crypto restent désactivés.
- L'offre gratuite Cloudflare a des quotas; surveiller les limites et ne pas activer de facturation automatique.

## 6. Lecture sécurisée pour la modération
- L'endpoint `GET /api/admin/media/:id` utilise les mêmes bindings `DB` et `MEDIA_BUCKET` et l'authentification Google. Seuls les rôles D1 `moderator` et `admin` peuvent consulter les médias encore en attente.
- Les médias sont transmis par proxy authentifié; aucune URL publique ni clé d'objet R2 n'est exposée. Types servis: PDF, MP4 et WebM uniquement. Le binding R2 doit rester privé. Le transfert réel reste indisponible tant que les bindings `DB` et `MEDIA_BUCKET` ne sont pas définis dans l’environnement Pages ciblé.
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
- Cloudflare Pages configure les bindings et variables pour Preview et Production séparément. Créer une base D1 Preview dédiée et un bucket R2 Preview privé; ne pas réutiliser une base ou un bucket de production.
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


## 2026-12-05 — Preview storage: Backblaze B2 first, Cloudflare R2 for Production later

- The media API now selects the existing private Cloudflare R2 binding `MEDIA_BUCKET` when present; otherwise it uses the Backblaze B2 S3-compatible adapter when all four B2 settings are present.
- Preview configuration uses `B2_BUCKET=academie-numerique-private` and `B2_S3_ENDPOINT=https://s3.us-east-005.backblazeb2.com`. Configure `B2_KEY_ID` and `B2_APPLICATION_KEY` only as encrypted Cloudflare Pages **Preview** secrets. Do not commit credentials, paste them into chat, or set them in Production.
- The B2 adapter supports private multipart create/part/complete/abort, authenticated object read and delete, AWS Signature Version 4, and strict `products/<uuid>/<uuid>.(pdf|mp4|webm)` object-key validation. R2 remains preferred automatically when the `MEDIA_BUCKET` binding exists.
- The B2 application key must be restricted to the `academie-numerique-private` bucket and `products/` prefix, with only the read/write/delete capabilities required by these operations. Keep the bucket private and do not enable public access.
- B2 Preview integration is not operational until both encrypted secrets are present and an authenticated upload/read/delete smoke test has passed. CI mocks do not prove credentials or live B2 access.
- Production is intentionally not configured for B2 or R2. When the owner is ready to activate R2, migrate objects, verify counts and SHA-256, test private access and rollback, and only then switch the Production binding. Keep B2 as backup until recovery is verified.
