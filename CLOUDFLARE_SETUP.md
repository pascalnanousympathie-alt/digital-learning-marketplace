# Configuration Cloudflare Pages — Académie Numérique

Ce guide configure l'environnement de préproduction. Il ne déclenche aucun déploiement et n'active aucun paiement.

## 1. Préparer Google OAuth

1. Dans Google Cloud Console, créer ou sélectionner un projet et configurer l'écran de consentement OAuth.
2. Créer un identifiant OAuth de type **Application Web**.
3. Ajouter les origines JavaScript exactes des domaines Pages de préproduction et de production. Ne pas ajouter de chemins dans les origines.
4. Copier le **Client ID** public (suffixe `apps.googleusercontent.com`). Ne jamais communiquer ni publier le Client Secret.
5. Dans `public/assets/config.js`, remplacer uniquement la valeur vide de `googleClientId` par ce Client ID.
6. Dans Cloudflare Pages > projet > Settings > Variables and Secrets, ajouter `GOOGLE_CLIENT_ID` avec exactement le même Client ID pour les environnements Preview et Production concernés.

Le navigateur reçoit un ID token Google; les Pages Functions vérifient sa signature et son audience. Le Client Secret Google n'est pas utilisé par ce flux GIS et ne doit pas être ajouté au dépôt.

## 2. Créer D1

1. Dans Cloudflare Dashboard > Workers & Pages > D1 SQL Database, créer une base `digital-learning-marketplace`.
2. Copier son identifiant D1. Ne pas le mettre dans un fichier public ni le transmettre dans un chat.
3. Dans Pages > Settings > Functions > D1 database bindings, ajouter le binding **DB** et sélectionner cette base.
4. Appliquer les migrations dans l'ordre `0001_initial_schema.sql`, `0002_payments_referrals_audit.sql`, puis `0003_media_multipart_uploads.sql` et `0004_payment_attempts.sql`, via l'éditeur SQL D1 ou Wrangler authentifié. La migration `0005_bsc_crypto_payments.sql` ne doit être appliquée qu'après revue du schéma existant et décision explicite de préparer le checkout BNB. Vérifier que les tables et les triggers du ledger existent.
5. Avant de promouvoir un compte, vérifier son `auth_subject` dans `users`; promouvoir seulement un compte connu et autorisé. Ne jamais exposer une route web de promotion de rôle.

Si Wrangler est installé et connecté localement, la commande d'application distante utilise le nom réel de la base créée :

```sh
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0001_initial_schema.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0002_payments_referrals_audit.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0003_media_multipart_uploads.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0004_payment_attempts.sql
# Facultatif, uniquement après revue et décision explicite concernant BNB:
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0005_bsc_crypto_payments.sql
```

Ne pas lancer ces migrations à l'aveugle sur une base existante: vérifier d'abord son état pour éviter une réapplication.

## 3. Déployer Pages (après les étapes précédentes)

1. Connecter le dépôt GitHub `pascalnanousympathie-alt/digital-learning-marketplace` à Cloudflare Pages.
2. Build command : `npm run build`.
3. Build output directory : `dist`.
4. Vérifier que le répertoire `functions/` est inclus dans la racine du projet Pages (il est à la racine du dépôt, pas dans `public/`).
5. Configurer D1 binding `DB` et variable `GOOGLE_CLIENT_ID` pour Preview d'abord.
6. Déployer uniquement en Preview et tester `/api/health`, `/api/me`, la soumission vendeur (403 sans achat payé), et la modération (403 pour un rôle member).
7. Ne passer en production qu'après revue explicite, tests de sécurité et configuration des domaines OAuth de production.

Le `npm run dev` actuel sert les fichiers statiques uniquement; il ne simule pas Pages Functions. Pour un test local réaliste, utiliser Wrangler Pages local après installation/configuration de Wrangler et D1 local.

## 4. R2 privé — code prêt, binding à configurer

1. Créer un bucket privé séparé pour les médias; ne jamais activer l'accès public ni le domaine public R2.
2. Dans Pages > Settings > Functions > R2 bucket bindings, ajouter le binding **MEDIA_BUCKET** vers ce bucket.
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
- `POST /api/crypto/confirm` vérifie le réseau `eth_chainId=0x38`, le reçu réussi, l’événement ERC-20 `Transfer`, le contrat exact, l’expéditeur déclaré, le destinataire, le montant exact et 12 confirmations. Le serveur met ensuite à jour la tentative et l’achat dans un batch D1; la transaction est unique. RPC configurable via `BSC_RPC_URL`, sinon RPC public BNB Chain.
- Le frontend propose Connect Wallet via le fournisseur EIP-1193 injecté, demande la connexion et bascule vers BNB Smart Chain. L’adresse reste en mémoire de page; aucune phrase de récupération ou clé privée n’est demandée.
- BLOCKED pour paiement effectif: le bouton d'achat du catalogue et l'envoi BEP-20 depuis un checkout réel ne sont pas encore reliés; les contenus de démonstration ne sont pas achetables. Aucun paiement réel ni déploiement.
