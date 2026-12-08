# Plateforme de formation numerique

Prototype autonome, sans Replit Agent ni dependance de build externe.

## Actualisation opérationnelle vérifiée — 8 décembre 2026

- Smoke HTTP réel depuis Termux sur le Preview stable : `/api/config` **200** avec un Google Web Client ID public non vide; `/api/health` **200** (D1 et B2 configurés, scanner non configuré, paiements désactivés); `/api/products` **200** avec catalogue vide; `/api/me` **401** sans jeton, comportement attendu. Cette vérification remplace les affirmations contradictoires de la section historique du 7 décembre concernant l'absence du Client ID.
- Google Sign-In est configuré côté endpoint public, mais la connexion interactive n'est pas encore validée : le sélecteur Google est ouvert dans Opera, aucun compte n'a été choisi et aucun consentement n'a été envoyé. Les parcours authentifiés restent à tester.
- Audit D1 Preview en lecture seule : 2 utilisateurs (1 admin, 1 membre; KYC des deux à `not_started`), 1 produit rejeté, 1 média rejeté, 0 inspection, 0 achat, 0 transaction wallet, 0 entrée ledger, 0 retrait, 1 code de parrainage, 0 compte/facture de stockage vendeur. Migration appliquée jusqu'à `0012`; migration `0013` et tables de scan asynchrone absentes. Toutes les requêtes de comptage ont confirmé `changed_db=false`, `rows_written=0`.
- La table `withdrawal_requests` ne contient actuellement que `id`, `user_id`, `amount_minor`, `currency`, `status`, `risk_reason`, `created_at`; aucun workflow opérationnel KYC/compliance/risk/payout n'est démontré.
- B2 est configuré mais le cycle upload multipart → lecture/checksum → modération → téléchargement acheteur n'est pas prouvé. Le scanner privé manque; aucun média ne doit être approuvé sur la seule base de la configuration.
- Revalidation Termux sur l'ancienne branche `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, worktree clean : 106/106 tests PASS, build PASS et `git diff --check` PASS. Ce résultat ne représente pas un test local du dernier code de `main`.
- Aucun PR fusionné ni déploiement Production. PR #36 reste ouverte/non-Draft; #37, #39, #40, #42 et #5 restent Draft. PR #39 contient une intégration Coarena optionnelle à revoir pour la rétention des données et l'éligibilité réellement gratuite.

## Historique — état vérifié le 7 décembre 2026 (supersédé par l'actualisation ci-dessus)

- Repository privé : `pascalnanousympathie-alt/digital-learning-marketplace`. La dernière révision applicative est `3c2f87801b541cf56126280d31d59ede3a53c53a` (PR #30), et la branche `preview` pointe sur ce commit. `main` contient aussi la mise à jour documentaire PR #31 (`21d5c069...`), sans changement du code applicatif : le code de `main` et de `preview` reste identique.
- GitHub Actions main run #593 sur le code applicatif : **158/158 tests, 0 échec**, migrations SQL, contraintes media-scan, invariants financiers/refund, syntaxe JavaScript et build réussis. Les pushes main suivant PR #31 (run #600) et PR #32 (run #605) sont aussi SUCCESS avec 158/158 tests. CI PR #30 run #591, PR #31 run #598 et PR #32 run #604 sont SUCCESS.
- Preview stable : https://preview.academie-numerique-preview.pages.dev/. Déploiement vérifié #29e60e35-f573-4af5-bf09-2e7bfc2a8c99, URL https://29e60e35.academie-numerique-preview.pages.dev, commit `3c2f878`; toutes les étapes build/deploy sont SUCCESS et l'alias stable est attaché. Les déploiements Production restent désactivés.
- D1 Preview `digital-learning-marketplace-preview` est migré jusqu'à `0012_complete_media_scan_attestation.sql`. Les colonnes `bytes_scanned`, `scan_complete`, `limits_exceeded` et les triggers insert/update de décision `clean` sont présents. Tests directs D1 Preview : absence d'attestation, taille non concordante, scan incomplet et limites dépassées sont rejetés; une attestation exacte est acceptée; son affaiblissement ultérieur est bloqué. Les enregistrements temporaires de test ont été supprimés.
- D1 Preview contient 2 utilisateurs, 1 produit rejeté, 1 média rejeté, aucune inspection, aucun achat payé, aucune transaction wallet et aucun retrait. Aucun produit approuvé n'est publiquement disponible; le parcours vendeur/acheteur n'est donc pas encore vérifié de bout en bout.
- Le login reste indisponible : `GOOGLE_CLIENT_ID` n'est pas configuré. Le socle Google OIDC et les contrôles RBAC restent présents, mais l'authentification retourne une erreur de configuration jusqu'à l'ajout d'un Web OAuth Client ID dédié à Académie Numérique. Aucun ID d'un autre projet ne doit être réutilisé.
- Le scanner privé `MEDIA_SCANNER` n'est pas configuré. Les médias restent non publiables : le code échoue fermé et la migration 0012 renforce les preuves requises sans fournir elle-même un moteur antivirus.
- Les bindings B2 sont présents, mais l'authentification réelle et le cycle B2 multipart→lecture/checksum→modération→téléchargement acheteur restent non démontrés. Aucun secret n'a été affiché; aucun fichier réel n'a été transmis à un scanner.
- PR #5 reste OPEN/Draft et non approuvée : frais de stockage vendeur, débit automatique MGA et diversion de commission ne sont pas activés. BNB checkout, paiements réels, remboursements externes, mouvements wallet, retraits et payouts restent désactivés.
- Le smoke HTTP/navigateur après le dernier déploiement n'a pas pu être terminé : le canal Desktop Commander était Offline, Opera Browser Connector a dépassé son délai de réponse et l'environnement shell n'a pas résolu le DNS du domaine Preview. Cela ne constitue pas une preuve de panne de l'application; Cloudflare confirme indépendamment le succès du build/deploy et l'alias stable. Aucune opération Production ou redémarrage noVNC n'a été effectué.

Les tests CI valident le code isolé; ils ne remplacent pas les tests end-to-end sur un compte authentifié, un vrai scanner privé, un accès B2 validé et une transaction sandbox.

## Fonctionnalités implémentées

- Catalogue connecté à GET /api/products pour afficher les produits approuvés et leurs statistiques agrégées côté serveur (pagination par pages de 50, avec recherche et filtres côté serveur); mode de démonstration local explicitement signalé si Pages Functions/D1 ne répond pas.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission vendeur via API D1, après au moins un achat payé vérifié côté serveur (nécessite Pages Functions + D1 configurés).
- Modération via API protégée, rôles attribués depuis D1. Formulaire vendeur relié à la création de proposition et à l’upload privé multipart PDF/MP4/WebM (blocs adaptatifs 8–64 MiB, jusqu’à 10 000 blocs); nécessite D1 Preview et la migration 0003. Le Preview courant utilise l’adaptateur S3 privé Backblaze B2; le binding R2 reste une compatibilité de code, mais R2 n'est pas activé sur le compte Cloudflare. Voir BACKBLAZE_B2_SETUP.md.
- Un code de parrainage unique créé côté serveur par membre; les codes valides sont associés à une commande crypto au moment du checkout, avec rejet du code inconnu ou de l'auto-parrainage.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet MGA consultable en lecture seule via le ledger D1. Le catalogue, le stockage privé B2, le posting atomique des commissions et les inversions comptables refund/chargeback sont intégrés à main via les PR #2–#4; les PR #7–#25 apportent notamment le bootstrap admin, le cycle média fail-closed et les renforcements d'authentification. La CI main #593 sur la révision applicative 3c2f87801b541cf56126280d31d59ede3a53c53a est SUCCESS avec 158/158 tests; PR #30 ajoute les contraintes persistantes d'attestation complète. Les tests CI ne prouvent pas l'authentification B2 réelle, le scan antivirus, Google Sign-In ni un achat payé de bout en bout.
- Paiements reels, retraits, KYC et custody desactives.
- Schéma D1 et Pages Functions pour Google OIDC, catalogue public, soumissions vendeur et modération.

**Validation CI actuelle (2026-12-07)** — GitHub Actions main run #593: SUCCESS, 158/158 tests; migrations 0001–0008 et 0010–0012, invariants SQLite/ledger/media, syntaxe JavaScript et build PASS. PR #30 est le dernier changement applicatif; PR #5 reste OPEN/Draft et non approuvée. La CI ne prouve ni le cycle B2 réel, ni le scan antivirus, ni Google Sign-In, ni la readiness Production.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hébergement actuel et limites de coût

Le déploiement de Preview utilise Cloudflare Pages + Pages Functions + D1 + un bucket privé Backblaze B2. L'adaptateur Cloudflare R2 existe, mais R2 n'est pas activé sur le compte; ne pas l'activer uniquement pour suivre une ancienne cible documentaire. Les offres gratuites ont des quotas/limites susceptibles d'évoluer. Aucun plan payant ni auto-recharge n'est configuré; vérifier les limites officielles avant d'ajouter un service.

## Sécurité

Ce projet n’est pas prêt pour la production. Le checkout BNB reste désactivé par défaut; aucun paiement réel, retrait, wallet movement, migration Production, billing activation ou publication Production n'est autorisé.

Le cycle média est renforcé dans la branche PR #7 par la migration 0010 appliquée à D1 Preview uniquement, un nettoyage multipart admin borné avec leases/retry/orphan review, une file d'inspection durable et une purge admin explicitement confirmée des médias rejetés avec contrôle des achats et audit/retry. L'approbation des produits contenant des médias exige un état antivirus `clean` enregistré par un service interne de confiance. Les migrations 0010, 0011 et 0012 sont appliquées uniquement au D1 Preview. La migration 0012 conserve aussi bytes_scanned, scan_complete et limits_exceeded; les triggers D1 refusent la décision clean si le scan ne couvre pas exactement byte_size, n'est pas terminé ou a dépassé une limite, y compris lors d'une insertion directe ou d'une modification ultérieure. Le binding Cloudflare `MEDIA_SCANNER` n'est pas configuré : l'inspection retourne donc 503 et les médias restent privés/pending. `GET /api/health` expose désormais `mediaScanner: configured|not-configured` selon la présence du binding `fetch` uniquement; cela ne prouve ni la disponibilité du scanner ni l'analyse d'un média. Le contrat scanner exige aussi bytesScanned égal à la taille exacte de l'objet D1; toute attestation absente ou partielle échoue fermée. Le corps de réponse scanner est lu en streaming avec une limite stricte de 4 KiB et annulation sur dépassement. Aucun scanner réel n'est revendiqué et aucun objet B2 n'a été supprimé. Le nettoyage n'a pas été exécuté sur les objets réels.

Voir [MEDIA_SECURITY_OPERATIONS.md](MEDIA_SECURITY_OPERATIONS.md) et [PRIVATE_MEDIA_LIFECYCLE_PLAN.md](PRIVATE_MEDIA_LIFECYCLE_PLAN.md) avant toute ouverture des uploads vendeurs. Ne jamais stocker les mots de passe en clair, les seed phrases, les clés privées, les OTP ou les secrets.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée. Un membre doit avoir au moins un achat `paid` dans D1; seul le rôle `admin` attribué dans D1 peut soumettre un contenu sans achat. Toute proposition, y compris le bootstrap admin, reste `pending` et reçoit une entrée d'audit distincte (`admin_bootstrap_product_created`); le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Le rôle admin provient de D1 après validation du jeton Google; les claims du navigateur ne peuvent pas accorder ce rôle. Le Client ID OAuth est public, tandis que l'ID token reste en mémoire et doit être renouvelé après un rechargement. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation privée est implémentée côté API et interface. Le Preview dispose du binding D1 `DB` et de secrets B2 chiffrés; leur authentification réelle et le cycle upload→lecture→modération→téléchargement restent à valider. Le code serveur Google OIDC existe, mais aucun Client ID dédié et vérifié pour Académie Numérique n'est actuellement configuré; le login est donc indisponible dans le Preview. Ne jamais présenter ce socle comme une authentification de production, et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
- `GET /api/admin/media/:id` permet uniquement aux rôles `moderator` et `admin` de lire en flux un média encore `pending` depuis R2 privé. Le serveur vérifie le type autorisé (PDF/MP4/WebM), ne renvoie jamais la clé R2 et applique `private, no-store`, `nosniff` et une politique CSP restrictive.
- L’interface de modération affiche désormais chaque média en attente avec un bouton de prévisualisation PDF/vidéo. Le navigateur utilise `fetch` avec le jeton Google en mémoire, affiche le Blob dans une boîte de dialogue et révoque l’URL locale à la fermeture. Le bouton n’est disponible que pour les médias `pending` dont le MIME est autorisé.
- Le formulaire vendeur crée d’abord la proposition puis transfère les fichiers un par un vers `POST /api/products/:id/media`. Les formats acceptés sont PDF, MP4 et WebM, sans plafond de taille défini par l’application. Les échecs conservent l’identifiant du dépôt et la progression en mémoire pour reprendre sans créer de proposition doublon; le navigateur n’enregistre ni jeton ni fichier dans le stockage persistant.

### Bibliothèque des achats

- `GET /api/me/wallet` fournit au membre connecté le solde MGA calculé depuis le ledger double-écriture `posted`, les commissions encore `pending`, les retraits réservés et les 20 derniers mouvements comptabilisés. Les chiffres simulés du tableau de bord ont été supprimés. Cette API est en lecture seule hors création d’identité par le middleware d’authentification; elle ne crédite aucun fonds et n’active ni dépôt, ni transfert, ni retrait.
- `GET /api/me/purchases` renvoie uniquement les achats `paid` du membre connecté, pour les produits approuvés et leurs médias approuvés.
- `GET /api/purchases/:purchaseId/media/:mediaId` vérifie côté serveur le propriétaire, l'état payé de l'achat, l'approbation du produit et du média avant de lire le fichier dans le bucket R2 privé. `?download=1` demande une réponse en pièce jointe.
- L'espace membre affiche les contenus débloqués avec consultation PDF/vidéo et téléchargement des fichiers autorisés. Les fichiers restent privés; aucune clé R2 ou URL publique n'est exposée.
- Le déblocage dépend de `purchases.status = 'paid'`. Le endpoint BNB `POST /api/crypto/confirm` vérifie le reçu on-chain et utilise les migrations `0005`/`0006` pour la comptabilisation atomique des commissions dans le ledger MGA. Ces migrations sont appliquées au D1 Preview uniquement; elles ne sont pas appliquées à Production. Les routes restent bloquées tant que `BSC_CHECKOUT_ENABLED` n'est pas exactement `true`; aucun paiement live ni migration Production n'a été effectué. Un client ne peut pas marquer son achat payé depuis le navigateur.


### Checkout crypto BNB Chain — préparation, non activée
- `POST /api/checkout` crée une commande en attente et une cotation MGA vers Binance-Peg BSC-USD sur BNB Smart Chain (chain ID 56, contrat `0x55d398326f99059fF775485246999027B3197955`, 18 décimales). Taux `MGA_PER_USDT`, adresse de réception `BSC_PAYMENT_WALLET`; cotation valide 15 minutes.
- La migration `0005_bsc_crypto_payments.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Les routes webhook mobile money sont désactivées.
- `POST /api/crypto/confirm` vérifie le reçu BSC, le contrat, l’expéditeur, le destinataire, le montant BEP-20 exact et 12 confirmations avant de marquer l’achat payé. Le frontend inclut Connect Wallet EIP-1193 et le changement vers BNB Chain.
- Le catalogue est relié au devis BNB, à l'envoi BEP-20 après clic explicite et approbation dans le wallet, puis à la confirmation on-chain manuelle. Les tests backend, la syntaxe du navigateur et le build sont CI-verified; le feature flag reste désactivé et aucune transaction réelle ni déploiement n'a eu lieu.


### Public product detail
- `GET /api/products/:id` returns only approved products and approved media metadata; private R2 object keys are never exposed.
- The catalogue's **Découvrir** action opens a product detail dialog. The dialog can request a BNB quote, prepare an explicit wallet transfer and submit the transaction hash for server confirmation. The API still rejects checkout unless `BSC_CHECKOUT_ENABLED` is exactly `true`; no transfer is initiated automatically.

### Commissions et wallet — code validé CI, activation bloquée
- La répartition serveur reprend les règles testées du domaine: vendeur/affilié/admin 50/25/25, 50/50 sans affilié, 50/50 si le vendeur est son propre affilié, et 50/50 affilié/admin pour un contenu appartenant à un admin.
- La confirmation BNB ajoute les écritures de commission et les écritures wallet débit/crédit équilibrées dans le même batch D1 que le passage de l'achat à `paid`. Chaque écriture est idempotente et conditionnée à la transition effective de l'achat.
- La migration `0006_commission_wallet_posting.sql` crée le compte de compensation système gelé et est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. La CI `main` la plus récente est le run #512 (157/157 tests). Les remboursements/chargebacks sont implémentés comme inversions comptables uniquement, sans remboursement crypto externe.

- `GET /api/me` provisionne et renvoie le code de parrainage personnel; `POST /api/checkout` peut enregistrer une attribution validée sur la commande en attente. La commission correspondante n'est comptabilisée qu'après confirmation BNB vérifiée et reste bloquée par défaut.

### Remboursement et chargeback — inversion comptable uniquement
- `POST /api/admin/purchases/:id/reverse` est réservé à l'admin, exige une décision `refund` ou `chargeback` et un motif documenté. Il révoque l'accès au contenu et inverse les commissions disponibles par écritures MGA équilibrées; l'index `reversal_of` et les clés d'idempotence empêchent les doublons.
- Les débits sont refusés si le solde disponible (après réservations) est insuffisant; un trigger D1 empêche aussi les soldes membres négatifs en cas de concurrence. Cette opération ne rembourse pas les tokens sur la blockchain et n'exécute aucun transfert externe.


### Reprise des paiements BNB
- `GET /api/me/checkouts` renvoie uniquement les commandes en attente du membre authentifié; les données sensibles de commande et les clés internes ne sont pas exposées.
- Après confirmation explicite de l'envoi dans le wallet, le navigateur soumet immédiatement le hash et l'adresse publique à `POST /api/crypto/confirm`; le serveur les enregistre dans D1 avant le polling RPC. Une reconnexion Google permet ensuite de récupérer les suivis dans **Mon espace**.
- La migration `0007_checkout_resume.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Aucun token Google, seed phrase ou clé privée n'est conservé dans le navigateur ou dans cette migration.


### Validation historique de la reprise checkout — 2026-12-03
- Le commit de reprise `2ab50db7855e83e76d7f403084e5d26d22d0efd8` a passé le CI GitHub Actions PR run #145: 101/101 tests, syntaxe navigateur et build PASS.
- Les tests couvrent la persistance du hash/adresse wallet expéditeur, la protection contre le remplacement de transaction/wallet et la récupération des commandes pending après ré-authentification.
- État actuel des migrations: `0007_checkout_resume.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Aucune activation BNB, transaction réelle ou publication n'a eu lieu.

### Google Sign-In — état actuel (2026-12-07)
- Le Client ID précédemment configuré a été retiré de Wrangler et des variables Cloudflare Preview, car son appartenance à un projet Académie Numérique n'était pas vérifiée. Les identifiants historiques disponibles appartenaient à d'autres projets; ne pas les réutiliser.
- `GET /api/config` renvoie désormais `googleClientId` vide et l'interface affiche `OAuth à configurer`; aucun bouton Google Sign-In n'est initialisé.
- Le vérificateur Google OIDC côté serveur reste présent, mais le login ne peut pas fonctionner avant la création d'un OAuth 2.0 Client ID de type **Web application** dédié à Académie Numérique. L'origine JavaScript Preview stable vérifiée est `https://preview.academie-numerique-preview.pages.dev` (sans slash final); ajouter cette origine dans le client dédié. Le flux Google Identity Services actuel n'utilise ni Google API Key ni Client Secret; les redirect URIs ne sont pas nécessaires au callback JavaScript utilisé.

### CI verification — Google config endpoint
- PR run #166 and push run #165 on HEAD `717f1e03de161fea3289e28f1736bb16c29429b7`: 103/103 tests PASS, browser JavaScript syntax PASS, production build PASS.
- The public `GET /api/config` response exposes only the Google OAuth Web Client ID; tests verify no Client Secret or wallet environment data is returned.


### Note historique — 2026-12-04
Les observations d'infrastructure de cette date sont conservées dans `PROJECT_STATUS.md` pour la traçabilité, mais elles ont été remplacées par le checkpoint opérationnel du 2026-12-06 ci-dessous. Ne pas utiliser ces anciennes valeurs comme état actuel.


## Note historique — Infrastructure checkpoint du 2026-12-06 après PR #9 (superseded)

- Repository: PRIVATE. `main` HEAD `35ae91e5148dc4f3b7837d3598ceb9f04fd3b7c4`; PR #2, #3, #4, #7, #8, #9, #10, #11, #12, #13 et #14 sont MERGED. PR #5 et #6 restent OPEN/Draft et non fusionnées car la politique de frais de stockage et le débit automatique MGA vendeur ne sont pas approuvés.
- GitHub Actions `main` run #480: SUCCESS, 157/157 tests; vérifications SQLite/ledger, syntaxe JavaScript navigateur et build PASS.
- Cloudflare Pages project `academie-numerique-preview` reste connecté au dépôt GitHub. Preview deployments sont activés; `production_deployments_enabled=false`. Les enregistrements d'environnement `production` sur `main` sont `is_skipped=true` avec `production_deployments_disabled`; aucun déploiement Production n'a eu lieu.
- Preview du contrat scanner PR #9: `https://feat-scanner-completeness-at.academie-numerique-preview.pages.dev/` (deployment `528d9c4e-e98c-4529-b399-6032adb0d718`, commit `7f7225514b7c834980dcd9e390ab02ace540d5f2`, tous les stages SUCCESS). Smoke HTTP: `/`, `/api/health`, `/api/products`, `/api/config` = 200; `/api/me` et `/api/admin/moderation` sans authentification = 401.
- `/api/health` renvoie `database=configured`, `storage=configured`, `storageProvider=b2`, `mediaScanner=not-configured`, `payments=disabled`. Le Preview conserve le binding D1 `DB` et les secrets B2 chiffrés; leur présence ne prouve pas qu'ils s'authentifient auprès de B2. Les entrées B2 `B2_KEY_ID` et `B2_APPLICATION_KEY` ont été retirées de l'environnement Production; aucun test B2 réel upload→GET→review→buyer download n'est revendiqué.
- Audit D1 Preview en lecture seule: 24 tables; migrations `0001` à `0011` enregistrées. Attention: `0009_seller_storage_billing.sql` est présent dans Preview à cause de l'ancienne branche PR #5, mais absent de `main` et non approuvé; ne pas appliquer/coller cette migration en Production. Comptages vérifiés: 2 users, 1 produit rejeté, 1 média rejeté, 0 inspection, 0 achat, 0 wallet transaction. Toutes les requêtes SELECT ont retourné `changed_db=false`, `rows_written=0`.
- La PR #9 exige une attestation complète du scanner (`scanComplete=true`, `limitsExceeded=false`, `bytesScanned` exact, SHA-256 et versions). Le binding `MEDIA_SCANNER` est absent; l'inspection échoue fermée et les médias restent privés/pending. Aucun média privé n'a été envoyé à un scanner tiers.
- `BSC_CHECKOUT_ENABLED=false`; aucun achat réel, transfert wallet, retrait, remboursement externe, activation de facturation vendeur, migration Production ou paiement live n'a été effectué. Le login Google est désactivé en attente d'un Client ID dédié; le téléchargement après un achat réellement payé reste à valider.
- La politique de frais vendeur de PR #5 (débit automatique MGA et diversion de commission) n'est pas approuvée; ne pas fusionner #5/#6 ni activer la facturation. Voir `PROJECT_STATUS.md` et `MEDIA_SECURITY_OPERATIONS.md` pour l'historique et les preuves détaillées.
