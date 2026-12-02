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
