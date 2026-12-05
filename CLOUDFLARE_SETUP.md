# Configuration Cloudflare Pages — Académie Numérique

Ce guide configure l'environnement de préproduction. Il ne déclenche aucun déploiement et n'active aucun paiement.

## 0. Développement Pages local isolé (sans ressources distantes)

- `wrangler.local.toml` est une configuration distincte réservée à l'émulateur local Wrangler. Les valeurs D1/R2 qu'elle contient sont des placeholders locaux; elles ne désignent aucune ressource Cloudflare réelle. Ne jamais l'utiliser pour déployer ni avec `--remote`. Le `wrangler.toml` racine reste non lié à des IDs D1/R2 inconnus.
- Wrangler 4.170 refuse `pages dev --config` avec un chemin personnalisé. Le script `scripts/smoke-pages-local.sh` règle cela sans modifier le `wrangler.toml` racine. Depuis un Linux compatible avec Workerd (pas Android/Termux), installer Wrangler 4.170.0 puis lancer:
  ```sh
  WRANGLER_BIN=/chemin/vers/wrangler bash scripts/smoke-pages-local.sh
  ```
  Le script construit l'app, copie la configuration locale dans un wrapper temporaire, applique les migrations à D1 `--local`, démarre Pages, vérifie `/`, `/api/health`, `/api/products`, exécute un aller-retour R2 local et vérifie que les routes protégées renvoient 401 sans jeton. Il utilise un faux Client ID réservé au test sans appeler Google. Il n'utilise jamais `--remote`; les données SQLite persistent seulement dans `.wrangler/local-preview`. Le port par défaut est 8788 (modifiable avec `PORT`). `npm run dev` sur 4173 ne sert que les fichiers statiques.
- Le flag local `BSC_CHECKOUT_ENABLED` est fixé à `false`. Aucun test de paiement ne doit être lancé: le code checkout vise BNB Smart Chain mainnet, sans mode testnet.
- Le flux protégé Google nécessite un Client ID autorisé pour l'origine locale, dans `public/assets/config.js` et dans `.dev.vars` sous `GOOGLE_CLIENT_ID`. `.dev.vars` est ignoré par Git; ne jamais ajouter ses valeurs au dépôt. Aucun identifiant ni secret n'a été inventé.
- Contrôler `GET /api/health` pour la liveness Pages Functions, puis `GET /api/products` pour la présence et le fonctionnement du binding D1 local. Le health endpoint est seulement un contrôle de liveness: son statut `storage: not-configured` ne prouve pas le binding R2. Tester les opérations de média uniquement après authentification, avec le bucket R2 local.
- Cette simulation locale n'est pas la Preview hébergée. Dans Cloudflare Pages, configurer `DB` et `MEDIA_BUCKET` dans l'environnement Preview et `GOOGLE_CLIENT_ID` dans Variables and Secrets, puis relancer un déploiement Preview. Vérifier les paramètres de Preview séparément de Production.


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
4. Appliquer les migrations dans l'ordre `0001_initial_schema.sql` à `0006_commission_settlement.sql`, via l'éditeur SQL D1 ou Wrangler authentifié. Vérifier les tables, indexes uniques et triggers du ledger. La migration 0006 installe la protection doublon et la base de comptabilité des commissions; ne l'appliquer qu'après sauvegarde et revue de l'état D1.
5. Avant de promouvoir un compte, vérifier son `auth_subject` dans `users`; promouvoir seulement un compte connu et autorisé. Ne jamais exposer une route web de promotion de rôle.

Si Wrangler est installé et connecté localement, la commande d'application distante utilise le nom réel de la base créée :

```sh
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0001_initial_schema.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0002_payments_referrals_audit.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0003_media_multipart_uploads.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0004_payment_attempts.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0005_bsc_crypto_payments.sql
npx wrangler d1 execute digital-learning-marketplace --remote --file=migrations/0006_commission_settlement.sql
```

Ne pas lancer ces migrations à l'aveugle sur une base existante: vérifier d'abord son état pour éviter une réapplication.

## 3. Déployer Pages (après les étapes précédentes)

1. Connecter le dépôt GitHub `pascalnanousympathie-alt/digital-learning-marketplace` à Cloudflare Pages.
2. Build command : `npm run build`.
3. Build output directory : `dist`.
4. Vérifier que le répertoire `functions/` est inclus dans la racine du projet Pages (il est à la racine du dépôt, pas dans `public/`).
5. Configurer D1 binding `DB` et variable `GOOGLE_CLIENT_ID` pour Preview d'abord.
6. Déployer uniquement en Preview après configuration des bindings et tester `/api/health`, `/api/products`, `/api/me`, la soumission vendeur (403 sans achat payé), et la modération (403 pour un rôle member).
7. Ne passer en production qu'après revue explicite, tests de sécurité et configuration des domaines OAuth de production.

Le `npm run dev` actuel sert les fichiers statiques uniquement; il ne simule pas Pages Functions. Utiliser `wrangler.local.toml` avec Wrangler Pages local pour exécuter les Functions et leurs bindings locaux.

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


## 7. Checkout crypto BNB Chain et commissions — code local, non activé en production
- Le checkout n'accepte plus de prestataire mobile money. Le webhook historique `/api/webhooks/payments/:provider` répond 404.
- `POST /api/checkout` crée une commande `pending` et une cotation en Binance-Peg BSC-USD (BEP-20), réseau BNB Smart Chain `chainId=56`, contrat `0x55d398326f99059fF775485246999027B3197955`, 18 décimales. Le prix MGA est converti avec le taux entier `MGA_PER_USDT`; la cotation est arrondie au millionième de token supérieur et expire après 15 minutes.
- `GET /api/me` crée un code de parrainage stable par membre. Lors du checkout, `referralCode` facultatif est validé depuis D1; les auto-parrainages et codes inconnus sont refusés. L'attribution est enregistrée avec la commande dans le même batch.
- La migration `0006_commission_settlement.sql` ajoute l'unicité des commissions originales par achat/bénéficiaire/rôle et des reversals, un compte technique de clearing MGA, la table `purchase_reversals`, et les triggers qui imposent des écritures équilibrées, des comptes de même devise et l'interdiction d'un solde wallet négatif.
- `POST /api/crypto/confirm` vérifie le réseau `eth_chainId=0x38`, le reçu réussi, l'événement ERC-20 `Transfer`, le contrat exact, l'expéditeur, le destinataire, le montant exact et 12 confirmations. Le même hash sur la même commande est idempotent; un hash réutilisé ou un autre hash sur une commande déjà payée est refusé.
- Une fois le paiement vérifié, le même batch D1 passe l'achat et l'essai de paiement à `paid`, crée les commissions calculées sur `net_paid_mga`, crédite le wallet MGA de chaque bénéficiaire par double-entry (débit clearing + crédit bénéficiaire), puis poste les écritures. Règles: produit admin + affilié externe 50/50; vendeur tiers + affilié externe 50/25/25; vendeur auto-affilié ou sans affilié 50/50; produit admin sans affilié 100% admin. Le reliquat d'arrondi revient à l'admin.
- `GET /api/me/wallet` affiche le solde MGA du ledger posté, les commissions disponibles et pending, les réserves et l'historique. Le montant disponible inclut les commissions effectivement postées; le tableau de bord les détaille séparément.
- `POST /api/admin/purchases/:id/reverse` est réservé à l'admin. Un refund complet exige la revalidation du paiement initial et un transfert BSC-USD retour exact du merchant vers le wallet acheteur avec 12 confirmations. Un chargeback est une écriture administrative basée sur une référence externe vérifiée; BNB Chain ne fournit pas de chargeback natif. Les commissions sont annulées et les écritures wallet inversées dans un batch; le trigger refuse et annule tout si le wallet ne peut pas couvrir le débit. Les refunds partiels et l'intégration d'un fournisseur externe de chargeback ne sont pas implémentés.
- Vérification locale: 89/89 tests Node PASS; `npm run build` PASS; migrations 0001–0006 passent sur SQLite mémoire; `scripts/verify-financial-ledger.py` confirme les doublons refusés, la double-écriture équilibrée, le reversal complet et le rollback intégral lorsque le solde est insuffisant; `git diff --check` PASS.
- Interface catalogue: les produits sont chargés depuis `GET /api/products` (D1, produits approuvés uniquement); aucun produit de démonstration n'est affiché comme achetable. Le bouton « Acheter » exige une session Google, un wallet EIP-1193 sur BNB Chain et crée une cotation idempotente MGA→BSC-USD. L'interface affiche le contrat, l'adresse de réception, l'expiration et permet de coller le hash d'un transfert pour vérification serveur; elle n'appelle jamais `eth_sendTransaction` et ne déclenche aucun transfert de token.
- Protection par défaut: `BSC_CHECKOUT_ENABLED` doit être exactement `true` pour autoriser `POST /api/checkout` ou `POST /api/crypto/confirm`. Variable absente ou autre valeur = HTTP 503 et aucun ordre ni règlement créé par ces deux routes. La laisser absente ou `false` dans tous les environnements actuels. La mettre à `true` sur cette version active la cotation et la confirmation du vrai réseau BNB Smart Chain (chainId 56); ne pas l'activer sans autorisation explicite de paiement live.
- L'interface n'a pas de mode BSC testnet ni de token de test configuré. Les essais frontend utilisent des mocks/unit tests; ne pas utiliser un wallet avec fonds réels pour les vérifications locales.
- Restant avant toute production: approbation explicite du paiement live, revue et sauvegarde D1, application des migrations distantes, configuration OAuth et bindings D1/R2, validation des variables `MGA_PER_USDT`, `BSC_PAYMENT_WALLET`, `BSC_RPC_URL`; l'envoi automatisé de transaction BEP-20 depuis le site est volontairement non implémenté. Aucun D1 distant, aucun paiement/refund live et aucun déploiement n'a été touché.
