# Cycle de vie des médias privés — plan de correction

**État : proposition technique uniquement — aucun nettoyage automatique ni suppression d'objet n'est activé.**

### Métadonnées vidéo vérifiées

Le callback HMAC doit retourner `detectedMediaType` et `durationSeconds` extraits du contenu par le scanner (ffprobe/outil équivalent). Il met à jour `media_assets.media_type` et `duration_seconds` dans le même batch que l’attestation de scan. Une vidéo avec durée nulle reste non approuvable. Les durées reçues du navigateur ne constituent qu’un aperçu local et ne sont jamais la source publique.

## 1. État observé dans le code actuel

- `media_multipart_uploads` contient `created_at`, mais aucun `last_activity_at`.
- Un PUT de bloc met à jour `uploaded_parts_json` sans enregistrer l'heure de la dernière activité. Un upload ancien peut donc être encore actif.
- Le handler de finalisation avait auparavant supprimé la ligne D1 même si la suppression distante échouait. Correction maintenant ajoutée dans PR #7 : la ligne D1 n'est supprimée que si l'abandon multipart et la suppression de l'objet ont tous deux réussi; sinon la référence D1 est conservée pour réconciliation/retry.
- L'adaptateur B2 considère désormais un 404 `NoSuchUpload` comme un abandon déjà effectué, mais continue d'échouer fermé pour les autres codes 404 (par exemple `NoSuchBucket`).
- L'adaptateur B2 traite actuellement un DELETE 404 comme une erreur; les opérations de purge devront être idempotentes.
- Il n'existe pas de workflow admin pour purger un média rejeté. Le PDF QA rejeté du 2026-12-06 demeure donc privé dans B2.

## 2. Nettoyage des uploads multipart abandonnés

### Métadonnées requises

Ajouter, dans une nouvelle migration après consolidation des branches, au minimum :

- `last_activity_at` : initialisé à la création, rafraîchi uniquement après un PUT de bloc réussi et après les transitions de reprise pertinentes;
- un état de nettoyage/claim, un compteur de tentatives et un horodatage de claim/lease afin d'empêcher deux workers de traiter simultanément le même upload;
- un état d'erreur/retry qui conserve la référence D1 tant que la situation distante n'est pas réconciliée.

Ne jamais déduire l'abandon de `created_at` seul.

### Algorithme proposé

1. Sélectionner un lot borné d'uploads dont `last_activity_at` dépasse un seuil configurable et qui sont toujours `uploading`.
2. Réserver atomiquement chaque ligne avec un lease; un upload qui vient d'être repris ou dont l'activité a changé ne doit pas être claimé.
3. Tenter l'abandon multipart B2/R2. Si le fournisseur répond que l'upload n'existe plus, vérifier si l'objet final existe avant toute autre action.
4. Si l'objet final est déjà référencé par `media_assets`, ne jamais le supprimer dans le chemin de nettoyage multipart.
5. Si l'objet existe mais n'a pas de ligne média, le conserver dans un état `orphan_review`/réconciliation; ne pas le supprimer dans la même passe que l'abandon.
6. Supprimer la ligne multipart seulement après confirmation de l'état distant ou après création d'un travail de réconciliation durable. Conserver un audit sans exposer la clé d'objet.
7. Limiter le nombre d'éléments et les retries par exécution; journaliser les échecs sans enregistrer de credentials ni de contenu privé.

## 3. Purge des médias rejetés

- Action explicite réservée au rôle `admin` D1; exiger un motif et une confirmation explicite côté interface.
- Vérifier dans D1 que le média et le produit sont `rejected`, que le média n'est pas approuvé et qu'aucun achat/entitlement ne dépend de ce contenu.
- Ne jamais accepter une clé d'objet fournie par le navigateur. Résoudre la clé depuis D1 et vérifier son format serveur `products/{productId}/{mediaId}` sans extension client; les anciennes clés PDF/MP4/WebM restent acceptées uniquement si leur extension correspond au MIME enregistré.
- Créer une tâche durable de purge/audit avant l'appel fournisseur. La tâche doit survivre à une panne B2.
- DELETE distant idempotent : un objet déjà absent est considéré comme supprimé; une erreur réseau/5xx conserve la tâche et la ligne média pour retry.
- Marquer l'objet purgé et supprimer/archiver les métadonnées uniquement après confirmation distante. Ne jamais supprimer un objet `pending` ou `approved` par ce workflow.

## 4. Inspection antivirus et contenu

- Le serveur détecte les signatures courantes (PDF, MP4/WebM, archives, images, audio et vidéo); les formats non reconnus deviennent `application/octet-stream`. Cette détection n’est pas une analyse antivirus et ne permet jamais à elle seule de publier un média.
- Une barrière fail-closed est maintenant ajoutée à l'endpoint de modération : toute approbation est bloquée si un média du produit ne possède pas un événement d'audit `media_content_inspected_clean`; l'indisponibilité de la requête d'audit retourne également 503 et n'écrit aucune décision.
- Aucun scanner n'est encore connecté et aucun endpoint public ne peut créer cet événement. En conséquence, les produits avec médias ne peuvent pas être approuvés tant qu'un scanner interne fiable n'a pas enregistré un résultat propre; les médias restent privés et `pending`.
- La prochaine étape est un état d'inspection durable distinct (`pending`, `clean`, `infected`, `error`) et un scanner/quarantaine qui émet l'événement uniquement après inspection complète. En cas d'indisponibilité ou de timeout, conserver privé et non publiable.
- Ne pas promettre un scanner gratuit ni activer un fournisseur avant validation des quotas, limites de taille, confidentialité et coût.

## 5. Migration et dépendances Git

- La branche PR #7 contient actuellement les migrations `0001` à `0007`.
- PR #4 porte `0008_purchase_reversals.sql`; PR #5 porte `0009_seller_storage_billing.sql` et reste non approuvée.
- Ne pas modifier les migrations déjà appliquées et ne pas créer maintenant un numéro qui entre en conflit avec les branches empilées. Déterminer le prochain numéro après consolidation des dépendances et revue de PR #4/#5.
- Les migrations distantes Preview doivent être vérifiées avant application; aucune migration Production n'est autorisée dans ce plan.

## 6. Tests obligatoires avant activation

- upload actif récent jamais aborté; upload inactif réellement expiré claimé une seule fois;
- activité mise à jour après PUT réussi, pas après PUT échoué;
- abort `NoSuchUpload` avec objet final référencé ne supprime jamais l'objet;
- échec de DELETE conserve une tâche réessayable et ne perd pas la référence D1;
- DELETE 404 idempotent; retries répétés sans double audit ni corruption;
- purge refusée pour média `pending`, `approved`, ou lié à un entitlement;
- purge autorisée uniquement pour média `rejected` par admin D1 avec motif;
- scanner `error`/timeout bloque toujours approbation et exposition publique;
- réponse scanner JSON limitée à 4 KiB avec lecture streaming; les réponses chunked surdimensionnées sont annulées et ne peuvent jamais devenir `clean`;
- tests de concurrence, audit, ownership, RBAC et non-divulgation des clés d'objet.

**Garde de lancement :** pas d'ouverture des uploads vendeurs réels tant que l'inspection fail-closed, la réconciliation multipart et la purge contrôlée ne sont pas implémentées et testées. Aucun objet B2 existant n'a été supprimé dans le cadre de cette analyse.


## 2026-12-06 — completion cleanup preserves retry references

- In PR #7, multipart completion failure cleanup now preserves the D1 upload row unless both remote multipart abort and private-object deletion succeed. This prevents losing the only D1 reference when B2 cleanup fails.
- B2 abort now treats only the S3 `NoSuchUpload` 404 code as an already-aborted upload; other 404 codes remain errors. Tests cover both cases.
- Added a regression test where completion fails and object deletion fails; the upload row remains available for later reconciliation. Existing success path still aborts/deletes and removes the D1 row.
- Targeted tests: media-upload + B2 storage **19/19 PASS**. Full Termux suite: **121/121 PASS**, 0 failures. Build `Build OK`; changed JS/test syntax checks and `git diff --check` PASS. No migration, purge, scheduled cleanup, or malware scanner was activated.


## 2026-12-06 — moderation approval fails closed without clean inspection

- PR #7 moderation approval now checks every product media item for a server-side audit event `media_content_inspected_clean` before the D1 approval batch. If any media lacks that event, the API returns HTTP 409 and does not write the moderation batch. If the audit query fails, it returns HTTP 503 and fails closed.
- No public endpoint can create the clean-inspection event, and no malware scanner is integrated yet. Therefore products with media intentionally remain pending/private until a trusted internal scanner is implemented; products without media can still follow the normal admin approval flow.
- Added regression tests for uninspected media and inspection-audit database failure. The scanner itself, durable scan-state schema and provider integration remain outstanding; this gate does not claim to scan files.

## 2026-12-06 — durable cleanup and inspection queue implementation (not deployed)

- Added migration `0010_private_media_lifecycle.sql`: multipart `last_activity_at`, cleanup state/attempt/lease/error fields, and durable `media_inspections` state with `pending/clean/infected/error`. A database CHECK/trigger prevents `clean` without scanner identity/version, signature database version, SHA-256 and scan timestamp.
- Successful multipart part uploads refresh `last_activity_at`; failed part transfers do not. New completed media rows create a `pending` inspection row in the same D1 batch.
- Added admin-only `POST /api/admin/media/cleanup`, bounded to 20 rows per call and a 1–720 hour inactivity window. D1 leases prevent concurrent claims. It never deletes final objects: referenced objects are retained, unreferenced completed objects and missing referenced objects move to `orphan_review`, and storage failures remain retryable.
- Added admin-only `POST /api/admin/media/:id/inspect`, which streams the private object only to the trusted `MEDIA_SCANNER` service binding. It accepts only complete clean/infected results with scanner identity, signature database version and SHA-256; failures remain `error` and private. Moderation now requires the durable `media_inspections.status='clean'` record rather than a manually forgeable audit event.
- Targeted Node tests: cleanup 8/8, inspection 5/5, upload 12/12, moderation 5/5; migration 0010 was tested in SQLite after migrations 0001–0009.
- Not deployed: migration 0010 is not applied to D1 Preview; no scanner service binding exists; cleanup was not run against real B2; no rejected object was purged. Do not open seller uploads until Preview migration, a real scanner and full private-media E2E are verified.


## 2026-12-06 — migration 0010 appliquée à D1 Preview

- Préconditions relues : D1 Preview `digital-learning-marketplace-preview`, migrations 0001–0009 présentes, migration 0010 absente, colonnes lifecycle et table `media_inspections` absentes.
- Appliqué uniquement au D1 Preview : colonnes multipart `last_activity_at`/cleanup leases, index, table `media_inspections`, contraintes et trigger clean-result. Entrée `0010_private_media_lifecycle.sql` ajoutée à `d1_migrations`.
- Relecture après application : migration 0010 présente comme id 10; toutes les colonnes/index/table/trigger attendus existent; aucune ligne `media_inspections` n'a été créée; aucune ligne média/upload n'a été supprimée ou modifiée par un nettoyage.
- Tests SQLite frais 0001–0010 PASS; la transition vers `clean` sans identité/version/signature DB/SHA-256/timestamp est rejetée, et un résultat complet est accepté.
- Production n'a pas été touchée. Le service MEDIA_SCANNER reste absent; aucune analyse antivirus réelle n'a été exécutée.


## 2026-12-06 — purge admin contrôlée ajoutée (non exécutée)

- Migration `0011_rejected_media_purge_jobs.sql`: `media_assets.purged_at`, table de tâches immuables, leases/retry, index et triggers anti-modification/suppression des demandes.
- `POST /api/admin/media/:id/purge` exige admin D1, confirmation explicite et motif; média ET produit doivent être rejetés, aucun achat `paid` ne doit exister. La demande crée une tâche durable/audit et ne supprime rien.
- `POST /api/admin/media/purge/process` traite au plus 10 tâches, revalide l'éligibilité, exécute un DELETE privé B2 idempotent seulement pour `NoSuchKey`/`NotFound`, puis marque `purged_at` et la tâche `deleted` dans D1 avec audit. Les erreurs restent retryables; les références non éligibles passent en `orphan_review`.
- B2 DELETE 404 n'est plus traité indistinctement : `NoSuchBucket` reste une erreur, seule l'absence de l'objet est idempotente.
- Tests ciblés: purge request 4/4, purge processor 5/5, B2 storage 8/8 PASS. Migration 0011 testée en SQLite après 0001–0010.
- Migration 0011 appliquée et relue uniquement dans D1 Preview le 2026-12-06; 11 migrations enregistrées, `purged_at`, table/index/triggers présents, 0 purge job. Aucun objet réel n'a été supprimé. Le PDF QA rejeté reste privé.
