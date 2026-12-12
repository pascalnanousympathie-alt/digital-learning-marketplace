# Ressources candidates isolées — 12 décembre 2026

## Autorisation et portée

Autorisation explicite de poursuivre la création des ressources et la préparation de la sécurité, dans le projet existant. Aucun abonnement, achat, auto-recharge, déploiement manuel/production, upload, scan réel, transfert de contenu privé ni suppression. Le candidat est un espace neuf, distinct des données historiques, pas une migration de données ou une restauration distante.

## Release de référence

PR #170, source e53c2caacc340024fe9b73da1b652148aadc0f23. Six workflows completed/success : 48964182417 (Devcontainer), 48964182491 (Linux PR), 48964182498 (Browser), 48964182447 (Operations), 48964178603 (Linux push), 48964178590 (QA compilée). Job 150600064856 : toutes les étapes success, 24/24 requêtes sur Worker compilé et D1 locale synthétique, récupération 0020->0024 reproductible, 5/5 tests du vérificateur dans ce job. Evidence backend-review-only: 19 assets statiques, 24 migrations, worker SHA-256 27fbb317c39d612319723648e40ac1e3edcfb0964f6bfce7923070ebbb21671c. Artifact academie-backend-review ID 16612945905, 767143 octets, SHA-256 archive bd5a4d24e0f658a701147a7ea961bc91ed64f23f316c542c431d8b55112dbbad, non expiré au contrôle. Métadonnées et logs relus via GitHub, archive non téléchargée. writerIsolationVerified=false, releaseReviewRequired=true, deploymentPerformed=false. Ne pas réattribuer ces preuves à un futur changement applicatif.

## D1 — création et migrations distantes ciblées

Base historique : digital-learning-marketplace-preview, 8ff2703d-da67-41ff-8b3d-a933c74fe809. Inventaire avant opération : une base, 544768 octets. Nouvelle base créée via API Cloudflare POST /d1/database et relue par GET :
- Nom digital-learning-marketplace-candidate
- UUID d2f844d4-d5dd-46d0-a985-d0d31efeeb13
- Réplication read disabled, vide à la création (0 tables, 12288 octets).
- Migrations 0001–0024 issues des fichiers Git de la source e53c2ca, exécutées dans l'ordre via API D1 query, chacune avec son enregistrement d1_migrations dans le même batch SQL. Avant chaque groupe, vérification UUID/nom et journal attendu; après chaque fichier, journal relu. Quatre groupes de six: 24/24 vérifiés.
- Relecture finale: journal exact des 24 fichiers, PRAGMA foreign_key_check retourne zéro ligne, 30 tables non internes dont journal, seller_drafts, seller_notification_reads, seller_submission_items. 0 produits, 0 achats, 0 médias; 1 ligne users issue du seed de 0006_commission_wallet_posting.sql. Aucune donnée de client copiée.
- Base historique relue sans écritures: journal toujours 20 migrations, 1 pending, 1 rejected. Le binding Pages Preview demeure historique, Production DB absent, production_auto=false. La nouvelle base n'est pas liée à un runtime distant. La preuve porte sur le schéma réellement créé; aucun parcours client authentifié testé sur cette base.

Quota: la création d'une deuxième base et le stockage initial rentrent dans les limites incluses publiées D1 Free (10 bases, 500 MB/base, 5 GB total), également dans les allocations incluses du plan payant. L'API subscriptions a retourné 403, donc le statut de facturation exact du compte n'est pas établi. Aucun changement d'offre ni activation payante effectué. Voir https://developers.cloudflare.com/d1/platform/pricing/ et https://developers.cloudflare.com/d1/platform/limits/.

## B2 — bucket neuf privé

CLI B2 5.0.4 sur l'appareil Vanessa, compte déjà autorisé localement. Avant: un seul bucket academie-numerique-private, allPrivate, SSE-B2. Commande de création exécutée avec allPrivate et SSE-B2/AES256, retour 0. Inventaire après création:
- academie-numerique-candidate-20261212, ID 48122637d0a36b9ead230917, allPrivate, SSE-B2.
- Bucket historique toujours allPrivate. Deux buckets au total, aucun objet uploadé.
- Inventaire des clés (sans identifiants ni valeurs): quatre clés Académie préexistantes, toutes limitées au bucket historique et préfixe products/. Deux clés preview listBuckets/listFiles/readFiles/writeFiles/deleteFiles, une clé scanner readFiles, une clé upload readFiles/writeFiles/deleteFiles. Aucune clé candidate créée, aucune rotation/révocation. Ces quatre clés restreintes ne donnent pas accès au nouveau bucket; le Master local reste réservé à l'administration.
- Aucun nouveau plan, aucun upload. B2 annonce 10 GB de stockage gratuit et egress sous conditions; surveiller l'usage total et caps avant activation, pas une garantie de coût nul en exploitation. https://www.backblaze.com/cloud-storage/pricing

## Gate restante : liaison et transmission sécurisée des secrets

Le nouvel espace de données est distinct, mais la séparation d'un runtime actif n'est pas encore prouvée. Le wrangler.toml de la source actuelle et les bindings Pages Preview pointent toujours vers les ressources historiques. Les anciennes origines, jobs et l'Operations Agent n'ont pas été modifiés. Les quatre flags vendeur et les paiements restent fermés dans le runtime historique.

Sur Vanessa, absence de binaire Wrangler, de configuration OAuth Wrangler locale et de variable CLOUDFLARE_API_TOKEN; aucun secret créé ou affiché pour contourner cette limite. Le connecteur Cloudflare authentifié peut gérer D1 et Pages, mais aucun canal de transfert de la nouvelle valeur B2 depuis l'appareil vers le secret store n'a été établi dans cette session. Ne pas extraire une clé secrète dans les logs, la réponse MCP ou Git. Ne pas générer de clé orpheline. Une session opérateur Cloudflare déjà authentifiée sur l'appareil, ou une procédure de gestion des secrets validée, doit permettre la création de la clé dédiée et sa mise en place directe en secret chiffré. Aucun besoin de communiquer un mot de passe, OTP ou clé au chat.

Prochain ordre: définir et valider la configuration candidate stricte et les origines scanner/Papi, créer et installer la clé B2 bucket/préfixe restreinte uniquement via canal sécurisé, isoler le binding DB du candidat et les jobs, vérifier par détails de déploiement et GET de santé sans upload. Garder les anciens accès et ressources inchangés; ne pas migrer les fichiers ou les deux produits historiques sans décision et procédure séparées. Production reste distincte et non configurée; pas de passage en production avant gouvernance scanner, sandbox Papi, tests runtime et revue des autres gates.
