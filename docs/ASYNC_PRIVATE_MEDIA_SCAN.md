## Reprise des jobs asynchrones expirés — 2026-12-09

PR #121 ajoute un traitement de récupération au moment où un administrateur demande une nouvelle inspection :

- Les jobs `pending`/`running` non consommés dont `expires_at` est atteint (TTL initial de 30 minutes) et dont l'identité média/objet/taille correspond exactement passent à `expired`.
- L'inspection ne repasse à `error` et ne libère son lease que si le lease est lui-même expiré et qu'aucun job `pending`/`running` ne subsiste.
- Un événement d'audit `media_scan_job_expired` est écrit sans révéler de clé d'objet ni de secret.
- Un lease toujours valide reste protégé; une nouvelle demande concurrente perd sa réservation conditionnelle et ne peut pas dispatcher un second job.
- Les jobs terminalisés sont immuables selon les triggers de migration 0013. Aucun changement de migration n'est nécessaire.

Tests de régression ajoutés : retry après job expiré, récupération d'un lease expiré sans job actif, et refus de libérer un lease encore valide. CI #1507/#1508 : **301/301 tests PASS**; build et contrôles migration/ledger SUCCESS.

Limite : cette récupération s'exécute lors d'une nouvelle demande admin; elle ne remplace pas un ordonnanceur, ne démarre aucun scanner et ne crée aucune attestation `clean`. En l'absence de binding/dispatch, la route reste HTTP 503 et le média reste privé.

---

# Asynchronous private-media scanning

## État vérifié — 2026-12-08

Le code inclut une API de création de tâches de scan asynchrones réservée à l'admin, un callback HMAC à usage unique et les contraintes D1 qui lient chaque tâche au média, à la clé d'objet, à la taille, au nonce et au lease exacts.

La taille maximale acceptée lors de l'initialisation d'un upload vendeur est alignée sur la même limite de scan intégral (**2 GiB**) : les fichiers au-delà sont refusés avant la création d'un objet multipart B2. Cela évite d'accepter des médias qui resteraient nécessairement pending parce que le scanner ne pourrait pas les attester. Les fichiers de 26 MiB et plus restent pris en charge; il ne s'agit pas d'un retour à l'ancien plafond de 25 MiB.

La migration `0013_async_media_scan_jobs.sql` a été appliquée au D1 Preview `digital-learning-marketplace-preview` le **2026-12-08 à 09:41:27 UTC** et apparaît dans `d1_migrations`. La table `media_scan_jobs` existe. L'audit D1 en lecture seule a trouvé **0 scan job** et **0 inspection**. Cette migration n'installe pas un moteur antivirus et ne signifie pas qu'un fichier a été scanné.

Les bindings `MEDIA_SCANNER` et `MEDIA_SCAN_DISPATCH`, le service scanner et une clé B2 dédiée lecture seule au scanner ne sont pas configurés. Le secret Preview `MEDIA_SCAN_CALLBACK_SECRET` est déjà présent (type `secret_text`, confirmé par audit Cloudflare en lecture seule); sa valeur n'a pas été lue. La présence des secrets B2 généraux de l'application ne prouve ni leur portée scanner ni leur droit de lecture seule. Sans le binding de dispatch, la route admin échoue fermée avant de lire/transmettre le média; pending/rejected restent privés et ne peuvent pas être approuvés.

## Exécution du scanner — GitHub Actions éphémère, sans host permanent

Le propriétaire a choisi GitHub Actions comme environnement d'exécution des scans. Aucun scanner host permanent, VPS, self-hosted runner ou service ClamAV public n'est nécessaire ni à rechercher.

1. Déclencher un workflow GitHub Actions Preview/on-demand pour un job existant. Le dispatcher envoie seulement l'identifiant du job; aucun object key, URL signée, nonce/lease secret, fichier ou credential n'est passé dans les inputs du workflow.
2. Le runner obtient les instructions du job via un endpoint authentifié à courte durée de vie. Il vérifie le job, l'identité/version média, object key, taille, MIME, nonce, lease et expiration avant d'accéder à B2.
3. Lire l'objet exact dans le bucket B2 privé avec une clé dédiée read-only limitée au bucket/préfixe; jamais le Master Application Key ou la clé d'upload. Ne pas émettre d'URL publique/signed URL vers le navigateur.
4. Installer/mettre à jour ClamAV et FFprobe dans le runner éphémère. Scanner le flux complet et calculer SHA-256 + nombre d'octets sur le même flux. La limite reste 2 GiB avec timeout/mémoire/concurrency déterminés; timeout, flux incomplet, signature obsolète, erreur ou dépassement ne produisent jamais clean.
5. Retourner le résultat exclusivement à POST /api/internal/media-scan-callback, signé HMAC-SHA256 avec le secret Preview. Le callback vérifie nonce à usage unique, lease digest, job/media/object exacts, taille exacte, expiration et flags de scan complet.
6. N'enregistrer aucun artifact ni cache contenant le média. Ne jamais inclure fichier, contenu, object key, secret, callback signature ou provider error dans les logs. Nettoyer tous les fichiers temporaires même après échec; le runner est jetable.
7. L'attestation antivirus n'est jamais une décision de modération. Le média reste pending/private jusqu'à scan complet et décision Admin séparée.

## Configuration Preview encore nécessaire

- Workflow d'exécution de scan réel et dispatcher Preview connecté à GitHub Actions; le code actuel attend encore MEDIA_SCAN_DISPATCH, qui devra être remplacé par un adaptateur workflow_dispatch sécurisé. Aucun host permanent n'est à créer.
- Permission/token de dispatch limité au seul dépôt et au workflow prévu, stocké uniquement comme secret Preview; ne jamais lire/afficher sa valeur.
- Clé B2 scanner read-only dédiée limitée au bucket privé/préfixe des médias, comme GitHub Actions secret; aucun secret Master ni clé d'upload.
- Secret HMAC correspondant configuré comme GitHub Actions secret et secret Preview existant. Le secret callback Preview déjà présent ne doit pas être lu, recréé ou tourné sans preuve.
- Tests synthétiques/EICAR et tests de bout en bout Preview sans fichiers vendeurs réels tant que les gates de confidentialité ne sont pas approuvées.

La migration 0013 est déjà appliquée; **ne pas la réexécuter**. Ne pas configurer ces éléments en Production pendant le développement.

## Contraintes de confidentialité et de coût

Les fichiers réels transférés vers un GitHub-hosted runner sont traités par GitHub comme processeur tiers. Avant tout accès à des médias vendeurs réels, valider notice/consentement vendeur, conditions de traitement des données, privacy/legal review et accord explicite du propriétaire. Sans ces preuves, seuls fixtures synthétiques/EICAR sont utilisés; aucun média privé n'est téléchargé, et l'API reste fail-closed. Aucun abonnement/service payant n'est activé; surveiller les quotas GitHub Actions.

Un test EICAR sur runner prouve uniquement l'installation ClamAV, pas un scan d'objet B2. Ne pas utiliser hash seul, YARA seul, scan partiel ou découpage arbitraire d'une vidéo comme substitut à un scan complet.
