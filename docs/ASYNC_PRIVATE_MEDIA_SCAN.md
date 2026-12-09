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

## Service scanner de confiance requis

1. Accepter exclusivement la requête interne liée au job; vérifier job, object key, taille, MIME, nonce, lease et expiration.
2. Lire exactement l'objet attendu depuis le bucket B2 privé avec une **clé dédiée en lecture seule**, limitée au bucket et au préfixe requis. Ne jamais réutiliser le Master Application Key ni la clé d'upload de l'application.
3. Passer le flux complet dans ClamAV et calculer SHA-256 ainsi que le nombre d'octets à partir du même flux. Ne jamais faire confiance à un hash fourni par le navigateur ou à de simples métadonnées.
4. Respecter la limite maximale actuelle de 2 GiB ainsi que les limites explicites de temps et mémoire. Timeout, flux incomplet, signatures obsolètes, erreur scanner ou limite dépassée ne doivent jamais produire `clean`.
5. Retourner le résultat exclusivement à `POST /api/internal/media-scan-callback`, signé HMAC-SHA256 avec le secret partagé Preview. Le callback vérifie le nonce à usage unique, le digest du lease, l'identité exacte de l'objet, la taille exacte, l'expiration et les indicateurs de scan complet.
6. Ne conserver aucun fichier utilisateur après le scan, ne publier aucune copie et ne pas confondre attestation antivirus et décision de modération. L'approbation admin reste séparée.

## Configuration Preview encore nécessaire

- `MEDIA_SCAN_DISPATCH` : Service Binding Cloudflare interne vers le scanner de confiance.
- `MEDIA_SCAN_CALLBACK_SECRET` : secret chiffré Preview d'au moins 32 caractères, partagé avec le signataire du callback.
- Clé B2 dédiée read-only limitée au bucket privé et au préfixe des médias; aucun secret Master.
- Infrastructure scanner capable d'exécuter ClamAV de façon fiable dans les limites de taille/temps sans plan payant, transfert public ou sous-traitance non approuvée.

La migration 0013 est déjà appliquée; **ne pas la réexécuter**. Ne pas configurer ces éléments en Production pendant le développement.

## Contraintes de confidentialité et de coût

Ne pas envoyer de média privé aux runners GitHub, aux scanners publics ou à un tiers sans décision spécifique de confidentialité, de sous-traitance et de coût. Un test EICAR sur un runner vérifie uniquement son installation ClamAV; il ne prouve pas qu'un objet B2 privé a été inspecté. Ne pas utiliser hash seul, YARA seul, scan partiel ou découpage arbitraire d'une vidéo comme substitut à un scan complet.

Tant qu'un scanner privé réel n'est pas raccordé et éprouvé, l'API doit rester fail-closed, aucune attestation `clean` ne doit être simulée et les médias pending/rejected doivent rester privés.
