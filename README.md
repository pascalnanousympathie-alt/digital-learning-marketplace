# Plateforme de formation numerique

Marketplace de formations numériques avec un environnement Cloudflare Pages Preview connecté à GitHub. Les déploiements Production restent désactivés.

## Etat

- Catalogue connecté à GET /api/products pour afficher les produits approuvés et leurs statistiques agrégées côté serveur (pagination par pages de 50, avec recherche et filtres côté serveur); mode de démonstration local explicitement signalé si Pages Functions/D1 ne répond pas.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission via API D1 : les membres doivent avoir au moins un achat payé; le rôle admin enregistré dans D1 peut créer la première formation sans achat. Toute proposition reste `pending` jusqu'à modération.
- Modération via API protégée, rôles attribués depuis D1. Formulaire vendeur relié à la création de proposition et à l’upload privé multipart PDF/MP4/WebM (pas de plafond fixe de 25 MiB; blocs adaptatifs 8–64 MiB, jusqu’à 10 000 blocs; limites Cloudflare/R2 applicables); nécessite le binding Preview `DB`, un stockage privé `MEDIA_BUCKET` ou une configuration B2 sécurisée, ainsi que les migrations D1.
- Un code de parrainage unique créé côté serveur par membre; les codes valides sont associés à une commande crypto au moment du checkout, avec rejet du code inconnu ou de l'auto-parrainage.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet MGA consultable en lecture seule via le ledger D1. La comptabilisation atomique des commissions et l'inversion comptable refund/chargeback sont présentes dans PR #2 et CI-verified (96/96 tests); elles restent toutefois inactives tant que les migrations D1 distantes et le feature flag ne sont pas configurés.
- Paiements reels, retraits, KYC et custody desactives.
- Schéma D1 et Pages Functions pour Google OIDC, catalogue public, soumissions vendeur et modération.

**Dernière validation CI confirmée (2026-12-06)** — PR #6, HEAD `ba1b0cc149bb6a2e71a0109c1df43de0d87f548d`: les runs [47636890156](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/47636890156) et [47636895067](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/47636895067) ont tous deux réussi avec 132/132 tests, invariants financiers/storage, syntaxe JavaScript et build PASS. La Preview Pages est déployée sur [l’alias stable de branche](https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev); le déploiement le plus récent est [7b58477b](https://7b58477b.academie-numerique-preview.pages.dev). Le login Google admin et l’accès à la modération ont été vérifiés sur cet alias; le test réel B2 multipart reste à faire. Le check séparé Workers Builds est en échec et ne bloque pas le déploiement Pages.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hebergement cible gratuit

Cloudflare Pages + Pages Functions + D1 + R2. Les services gratuits ont des limites; R2 Free est limite a 10 GB-month. Aucun plan payant ni auto-recharge n'est configure.

## Securite

La Preview est déployée et reliée à D1 ainsi qu'au stockage privé B2; cela ne constitue pas une validation Production. Le login Google admin a été exercé sur l’alias stable de branche; l’interface a confirmé l’éligibilité admin et l’API de modération authentifiée a répondu HTTP 200. L’URL propre à un déploiement a produit `origin_mismatch` Google et ne doit pas être utilisée pour ce login. Le vrai upload B2 multipart, la lecture privée et la prévisualisation d’un média restent à vérifier. Le contrôle antivirus/contenu et le nettoyage des uploads abandonnés restent à ajouter. Le checkout BNB est désactivé (`BSC_CHECKOUT_ENABLED=false`); aucun paiement réel, remboursement externe, retrait ou transfert wallet n'a été exécuté. Ne jamais stocker les mots de passe en clair, les seed phrases, les jetons OAuth ou les clés privées.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée. Les membres non-admin doivent avoir au moins un achat `paid` dans D1; seul le rôle `admin` lu depuis D1 peut créer la première formation sans achat. Chaque proposition et son entrée d'audit sont enregistrées ensemble avec le statut `pending`; le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Configuration nécessaire : variable Pages `GOOGLE_CLIENT_ID` et binding D1 nommé `DB`, avec les migrations appliquées. Le Client ID OAuth est un identifiant public, pas une clé secrète. Le bouton Google Identity Services est intégré et le Client ID est configuré en Preview. Le login admin a été vérifié sur l’alias de branche `https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev`; les URL de déploiement uniques doivent être ajoutées séparément aux origines JavaScript autorisées avant d’y utiliser Google. Les ID tokens restent en mémoire côté navigateur et ne doivent jamais être copiés dans des logs ou partagés. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation privée est implémentée côté API et interface. En Preview, D1, OAuth et le stockage privé B2 sont configurés; le login Google admin et l’API de modération authentifiée ont été exercés. L’upload B2 réel, la lecture de l’objet et la prévisualisation du média restent à tester avant d’accepter des fichiers réels. Voir `CLOUDFLARE_SETUP.md` pour la configuration; ne pas présenter ce socle comme une authentification de Production et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
- `GET /api/admin/media/:id` permet uniquement aux rôles `moderator` et `admin` de lire en flux un média encore `pending` depuis le stockage privé configuré (`MEDIA_BUCKET` compatible R2 ou adaptateur B2). Le serveur vérifie le type autorisé (PDF/MP4/WebM), ne renvoie jamais la clé de l’objet et applique `private, no-store`, `nosniff` et une politique CSP restrictive.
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
