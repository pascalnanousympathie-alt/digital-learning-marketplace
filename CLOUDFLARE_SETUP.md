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
4. Appliquer les migrations dans l'ordre `0001_initial_schema.sql`, `0002_payments_referrals_audit.sql`, puis `0003_media_multipart_uploads.sql` et `0004_payment_attempts.sql`, via l'éditeur SQL D1 ou Wrangler authentifié. Vérifier que les tables et les triggers du ledger existent.
5. Avant de promouvoir un compte, vérifier son `auth_subject` dans `users`; promouvoir seulement un compte connu et autorisé. Ne jamais exposer une route web de promotion de rôle.

Si Wrangler est installé et connecté localement, la commande d'application distante utilise le nom réel de la base créée :

```sh
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0001_initial_schema.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0002_payments_referrals_audit.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0003_media_multipart_uploads.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0004_payment_attempts.sql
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


## 7. Socle checkout et webhooks — pas encore relié aux prestataires
- Appliquer la migration `0004_payment_attempts.sql` après vérification de l'état D1. Elle crée les tentatives de paiement avec montant attendu, référence marchand unique, expiration, idempotence par acheteur et unicité des transactions prestataire.
- `POST /api/checkout` exige Google ID token, produit approuvé, prestataire `mvola`, `orange_money` ou `airtel_money`, et `Idempotency-Key`. Le serveur calcule le prix; le navigateur ne choisit jamais le montant. Le endpoint crée une commande en attente mais ne lance pas encore la transaction auprès du prestataire.
- Le webhook normalisé est `POST /api/webhooks/payments/:provider`. Secret Cloudflare requis par prestataire: `PAYMENT_WEBHOOK_SECRET_MVOLA`, `PAYMENT_WEBHOOK_SECRET_ORANGE_MONEY`, `PAYMENT_WEBHOOK_SECRET_AIRTEL_MONEY` (minimum 32 caractères aléatoires). Ne pas copier ces secrets dans le dépôt, le chat ou le frontend.
- Format JSON normalisé attendu: `eventId` (identifiant stable unique chez le prestataire), `eventType` (`payment.succeeded` ou `payment.failed`), `merchantReference` (référence `AN-...` créée par checkout), `amountMGA` (entier exact), `currency` (`MGA`), `providerTransactionId` (identifiant transaction prestataire). Signature HMAC-SHA256 sur `${timestamp}.${rawBody}`; headers `x-marketplace-timestamp` (Unix seconds) et `x-marketplace-signature: v1=<hex>`. Fenêtre acceptée: ±300 secondes.
- IMPORTANT: les callbacks natifs MVola/Orange Money/Airtel Money ne sont pas supposés avoir ce format. Chaque adaptateur devra vérifier la signature native officielle du prestataire avant de transmettre un événement normalisé au handler; ne jamais accepter un JSON simplement parce qu'il contient `status=paid`. Tester en environnement sandbox avant toute activation.
- Aucun adaptateur, identifiant marchand, secret, webhook public, paiement live ou déploiement n'est configuré par ce changement.
