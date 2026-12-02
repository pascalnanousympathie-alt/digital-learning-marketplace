# Plateforme de formation numerique

Prototype autonome, sans Replit Agent ni dependance de build externe.

## Etat

- Catalogue interactif et recherche locale.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission vendeur apres au moins un achat (regle en mode demo).
- Moderation vendeur/admin simulee localement.
- Un lien de parrainage global par membre.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet affiche en mode demonstration uniquement.
- Paiements reels, retraits, KYC et custody desactives.
- Schema D1 initial et endpoints Cloudflare Pages Functions de lecture publique.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hebergement cible gratuit

Cloudflare Pages + Pages Functions + D1 + R2. Les services gratuits ont des limites; R2 Free est limite a 10 GB-month. Aucun plan payant ni auto-recharge n'est configure.

## Securite

Ce prototype ne constitue pas une plateforme de production: le stockage local est uniquement demonstratif. Avant mise en production, ajouter une authentification robuste, RBAC cote serveur, validation serveur de tous les uploads, URL R2 signees, audit, protection anti-fraude, idempotence webhook, et tests de transactions a double entree. Ne jamais stocker les mots de passe en clair, les seed phrases ou les cles privees.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée et au moins un achat `paid` dans D1. La proposition et son entrée d'audit sont enregistrées ensemble avec le statut `pending`; le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Configuration nécessaire avant toute intégration navigateur : variable Pages `GOOGLE_CLIENT_ID` et binding D1 nommé `DB`, avec les migrations appliquées. Le Client ID OAuth est un identifiant public, pas une clé secrète. Le client Google Identity Services, le bouton de connexion, la gestion du jeton côté navigateur et la configuration D1 ne sont pas encore installés. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation/téléchargement privé des fichiers par l'équipe n'est pas encore activé : aucun binding R2 ni URL signée n'est configuré. Ne pas présenter ce socle comme une authentification de production, et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
