# Plateforme de formation numerique

Prototype autonome, sans Replit Agent ni dependance de build externe.

## Etat

- Catalogue interactif et recherche locale.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission vendeur via API D1, après au moins un achat payé vérifié côté serveur (nécessite Pages Functions + D1 configurés).
- Modération via API protégée, rôles attribués depuis D1. Formulaire vendeur relié à la création de proposition et à l’upload privé multipart PDF/MP4/WebM (pas de plafond fixe de 25 MiB; blocs adaptatifs 8–64 MiB, jusqu’à 10 000 blocs; limites Cloudflare/R2 applicables); nécessite les bindings Cloudflare `DB` et `MEDIA_BUCKET` ainsi que la migration `0003`.
- Un lien de parrainage global par membre.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet affiche en mode demonstration uniquement.
- Paiements reels, retraits, KYC et custody desactives.
- Schéma D1 et Pages Functions pour Google OIDC, catalogue public, soumissions vendeur et modération.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hebergement cible gratuit

Cloudflare Pages + Pages Functions + D1 + R2. Les services gratuits ont des limites; R2 Free est limite a 10 GB-month. Aucun plan payant ni auto-recharge n'est configure.

## Securite

Ce projet n’est pas encore prêt pour la production: OAuth, D1 et R2 doivent être configurés dans Cloudflare; le catalogue de démonstration subsiste; et les adaptateurs réels des prestataires de paiement ne sont pas encore intégrés. La création de commande et le récepteur webhook normalisé sont présents, mais aucune initiation de paiement réelle n’est active. Avant mise en production, configurer et tester les bindings, ajouter l’inspection antivirus/contenu, la protection anti-fraude, les adaptateurs prestataires et les tests de bout en bout. Ne jamais stocker les mots de passe en clair, les seed phrases ou les cles privees.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée et au moins un achat `paid` dans D1. La proposition et son entrée d'audit sont enregistrées ensemble avec le statut `pending`; le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Configuration nécessaire : variable Pages `GOOGLE_CLIENT_ID` et binding D1 nommé `DB`, avec les migrations appliquées. Le Client ID OAuth est un identifiant public, pas une clé secrète. Le bouton Google Identity Services est intégré dans le navigateur; son utilisation réelle attend le Client ID et les bindings Cloudflare. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation privée est implémentée côté API et interface, mais elle n’est pas encore opérationnelle en ligne tant que les bindings Cloudflare `DB` et `MEDIA_BUCKET`, OAuth et le déploiement Pages ne sont pas configurés. Voir `CLOUDFLARE_SETUP.md` pour les étapes de configuration. Ne pas présenter ce socle comme une authentification de production, et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
- `GET /api/admin/media/:id` permet uniquement aux rôles `moderator` et `admin` de lire en flux un média encore `pending` depuis R2 privé. Le serveur vérifie le type autorisé (PDF/MP4/WebM), ne renvoie jamais la clé R2 et applique `private, no-store`, `nosniff` et une politique CSP restrictive.
- L’interface de modération affiche désormais chaque média en attente avec un bouton de prévisualisation PDF/vidéo. Le navigateur utilise `fetch` avec le jeton Google en mémoire, affiche le Blob dans une boîte de dialogue et révoque l’URL locale à la fermeture. Le bouton n’est disponible que pour les médias `pending` dont le MIME est autorisé.
- Le formulaire vendeur crée d’abord la proposition puis transfère les fichiers un par un vers `POST /api/products/:id/media`. Les formats acceptés sont PDF, MP4 et WebM, sans plafond de taille défini par l’application. Les échecs conservent l’identifiant du dépôt et la progression en mémoire pour reprendre sans créer de proposition doublon; le navigateur n’enregistre ni jeton ni fichier dans le stockage persistant.

### Bibliothèque des achats
- `GET /api/me/purchases` renvoie uniquement les achats `paid` du membre connecté, pour les produits approuvés et leurs médias approuvés.
- `GET /api/purchases/:purchaseId/media/:mediaId` vérifie côté serveur le propriétaire, l'état payé de l'achat, l'approbation du produit et du média avant de lire le fichier dans le bucket R2 privé. `?download=1` demande une réponse en pièce jointe.
- L'espace membre affiche les contenus débloqués avec consultation PDF/vidéo et téléchargement des fichiers autorisés. Les fichiers restent privés; aucune clé R2 ou URL publique n'est exposée.
- Le déblocage dépend de `purchases.status = 'paid'`. La confirmation fiable de paiement par webhook/prestataire et l'écriture de cet état ne sont pas encore intégrées; un client ne peut pas marquer son achat payé depuis le navigateur.


### Commandes et confirmation de paiement (socle, non activé)
- `POST /api/checkout` crée une commande `pending` et une tentative MGA auprès de `mvola`, `orange_money` ou `airtel_money`. L'en-tête `Idempotency-Key` est obligatoire; le serveur calcule le montant depuis le prix du produit approuvé. Le retour `paymentInitiation: provider_adapter_required` signifie qu'aucune requête de paiement n'est encore envoyée au prestataire.
- `POST /api/webhooks/payments/:provider` accepte le format normalisé documenté dans `CLOUDFLARE_SETUP.md`; il vérifie HMAC-SHA256 (`x-marketplace-timestamp`, `x-marketplace-signature: v1=...`), fenêtre anti-rejeu de 5 minutes, montant MGA exact, référence marchand, expiration, transaction prestataire unique et idempotence de l'événement. Seule une confirmation `payment.succeeded` signée peut faire passer l'achat à `paid`.
- Appliquer `migrations/0004_payment_attempts.sql` avant d'utiliser ces endpoints. Configurer `PAYMENT_WEBHOOK_SECRET_MVOLA`, `PAYMENT_WEBHOOK_SECRET_ORANGE_MONEY` et `PAYMENT_WEBHOOK_SECRET_AIRTEL_MONEY` comme secrets Cloudflare (minimum 32 caractères générés côté propriétaire). Ne jamais les mettre dans Git ou dans le navigateur.
- Les prestataires n'envoient pas nécessairement ce format normalisé ni cette signature: un adaptateur spécifique par prestataire doit vérifier la signature native et convertir l'événement. Aucun prestataire n'est encore connecté; pas de paiement réel ni déploiement.
