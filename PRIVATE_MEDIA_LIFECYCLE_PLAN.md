# Cycle de vie des médias privés — plan de correction

**État : proposition technique uniquement — aucun nettoyage automatique ni suppression d'objet n'est activé.**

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
- Ne jamais accepter une clé d'objet fournie par le navigateur. Résoudre la clé depuis D1 et vérifier son format serveur `products/{productId}/{mediaId}.{pdf|mp4|webm}`.
- Créer une tâche durable de purge/audit avant l'appel fournisseur. La tâche doit survivre à une panne B2.
- DELETE distant idempotent : un objet déjà absent est considéré comme supprimé; une erreur réseau/5xx conserve la tâche et la ligne média pour retry.
- Marquer l'objet purgé et supprimer/archiver les métadonnées uniquement après confirmation distante. Ne jamais supprimer un objet `pending` ou `approved` par ce workflow.

## 4. Inspection antivirus et contenu

- Les signatures PDF/MP4/WebM actuelles valident seulement le format déclaré; elles ne constituent pas une analyse antivirus.
- Garder tout upload en stockage privé/quarantaine et `pending`.
- Ajouter un état d'inspection distinct (`pending`, `clean`, `infected`, `error`) et interdire l'approbation/publication tant que le résultat n'est pas `clean`.
- En cas d'indisponibilité ou de timeout du scanner, échouer en mode fermé : conserver privé et non publiable, sans considérer le fichier comme propre.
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
- tests de concurrence, audit, ownership, RBAC et non-divulgation des clés d'objet.

**Garde de lancement :** pas d'ouverture des uploads vendeurs réels tant que l'inspection fail-closed, la réconciliation multipart et la purge contrôlée ne sont pas implémentées et testées. Aucun objet B2 existant n'a été supprimé dans le cadre de cette analyse.


## 2026-12-06 — completion cleanup preserves retry references

- In PR #7, multipart completion failure cleanup now preserves the D1 upload row unless both remote multipart abort and private-object deletion succeed. This prevents losing the only D1 reference when B2 cleanup fails.
- B2 abort now treats only the S3 `NoSuchUpload` 404 code as an already-aborted upload; other 404 codes remain errors. Tests cover both cases.
- Added a regression test where completion fails and object deletion fails; the upload row remains available for later reconciliation. Existing success path still aborts/deletes and removes the D1 row.
- Targeted tests: media-upload + B2 storage **19/19 PASS**. Full Termux suite: **121/121 PASS**, 0 failures. Build `Build OK`; changed JS/test syntax checks and `git diff --check` PASS. No migration, purge, scheduled cleanup, or malware scanner was activated.
