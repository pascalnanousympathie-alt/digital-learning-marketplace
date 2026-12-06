# Stockage privé Backblaze B2 — environnement Preview

Ce guide décrit une alternative à R2 pour les médias privés. L'adaptateur est compatible avec l'interface de stockage utilisée par les Pages Functions: multipart upload, reprise d'un transfert, lecture privée et suppression. Il signe les appels S3 avec AWS Signature Version 4 via Web Crypto; aucune bibliothèque ou clé n'est embarquée dans le navigateur.

## État

- Code: préparé dans la branche isolée `feature/backblaze-b2-private-storage`.
- Compatibilité R2: conservée. Si le binding Cloudflare `MEDIA_BUCKET` existe, il est prioritaire. Pour utiliser B2, ne pas attacher `MEDIA_BUCKET` à l'environnement Preview.
- Bucket B2: le bucket privé academie-numerique-private existe (ID 2862564770e34b0ead230917, région us-east-005, chiffrement activé, 0 objet au dernier contrôle). Aucune Application Key restreinte n'est active; l'accès API est bloqué par l'état du compte et la vérification du téléphone. La liaison Pages Preview n'est pas configurée.
- Aucun objet n'a été transféré et aucun déploiement n'a été réalisé.
- Le stockage doit rester privé. Ne pas activer l'accès public, le partage public ou un endpoint public de bucket.

## 1. Créer le bucket B2

1. Dans Backblaze B2, créer un bucket dédié, par exemple `academy-private-media`.
2. Choisir **Private** comme accès du bucket.
3. Relever le nom exact du bucket et sa région.
4. Construire l'endpoint S3 de la région sous la forme `https://s3.<region>.backblazeb2.com`, par exemple `https://s3.us-west-004.backblazeb2.com`. Utiliser la région réellement affichée pour le bucket; ne pas recopier l'exemple si la région diffère.

## 2. Créer une clé d'application restreinte

Après restauration de l'accès B2 API et validation du compte, créer une Application Key limitée à ce seul bucket, avec uniquement les permissions nécessaires:
- lecture des fichiers;
- écriture des fichiers;
- suppression des fichiers.

Ne pas créer une clé maître ni une clé couvrant tous les buckets. Le Master Application Key du compte n'est pas accepté par l'API S3-compatible Backblaze: utiliser une Application Key dédiée au bucket. Copier le Key ID et l'Application Key une seule fois dans le gestionnaire sécurisé; ne jamais les committer, les coller dans un chat, ni les intégrer au JavaScript public.

## 3. Configurer Cloudflare Pages Preview

Dans le projet Pages > Settings > Variables and Secrets, ajouter les variables pour **Preview uniquement**:

| Nom | Type | Valeur |
|---|---|---|
| `B2_S3_ENDPOINT` | Variable | Endpoint HTTPS de la région B2 |
| `B2_BUCKET` | Variable | Nom du bucket privé |
| `B2_KEY_ID` | Secret | Key ID B2 restreint au bucket |
| `B2_APPLICATION_KEY` | Secret | Application Key B2 |

Ne pas ajouter ces valeurs à `wrangler.toml`, aux fichiers du dépôt, aux journaux, ni au frontend. Ne pas configurer Production dans cette étape.

Si un binding `MEDIA_BUCKET` R2 est présent dans Preview, il sera utilisé avant B2. Le retirer uniquement de l'environnement Preview après avoir vérifié qu'aucun autre service Preview ne le dépend. Ne modifier aucun binding Production.

## 4. Fonctionnement et sécurité

- Les objets sont créés sous `products/<product-id>/<media-id>.<extension>`.
- Le serveur signe chaque requête S3 avec SigV4; les clés ne quittent jamais Pages Functions.
- Le bucket demeure privé. Les API existantes authentifient l'utilisateur et vérifient l'appartenance du produit, le rôle de modération ou l'achat payé avant de lire un objet.
- Les fichiers restent PDF, MP4 et WebM. Les vérifications MIME, extension et signature de premier bloc restent dans la route d'upload.
- Les métadonnées d'objet conservent le type de contenu, le cache privé et les identifiants de produit/média.
- L'interface n'obtient ni URL publique ni identifiants S3.
- L'endpoint doit être HTTPS et appartenir au domaine S3 régional Backblaze attendu par l'adaptateur.

## 4 bis. Cycle de vie et suppressions

B2 conserve les versions précédentes. Un `DELETE` S3 sans `versionId` crée un marqueur de suppression; il ne purge pas immédiatement la version de données précédente. Configurer une règle de cycle de vie pour le préfixe `products/` afin d'éviter que les anciennes versions et transferts abandonnés ne s'accumulent.

Configuration recommandée à examiner dans les paramètres Lifecycle du bucket:
- supprimer les versions non courantes après **7 jours**;
- annuler les multipart uploads incomplets après **7 jours**;
- ne pas définir d'expiration sur la version courante des objets `products/`.

Conserver la période de 7 jours comme fenêtre de récupération; l'ajuster seulement après avoir défini la politique de rétention des contenus. Les règles B2 sont appliquées périodiquement, pas instantanément. Vérifier les règles affichées après sauvegarde.

## 5. Vérification avant activation

Après configuration manuelle de Preview seulement:
1. Vérifier `GET /api/health`, la connexion Google et les bindings D1 Preview.
2. Avec un compte vendeur de test autorisé, créer une proposition et envoyer un petit PDF de test.
3. Vérifier que l'objet est visible dans le bucket privé, qu'il n'est pas accessible publiquement, et qu'il reste au statut `pending`.
4. Vérifier qu'un membre ordinaire ne peut pas lire un média en attente et qu'un modérateur autorisé peut le prévisualiser.
5. Après approbation du média et achat marqué `paid` par le flux de test autorisé, vérifier la lecture et le téléchargement par le seul acheteur.
6. Vérifier l'annulation d'un multipart upload et l'absence de fuite de clé/URL dans les réponses.

Ne pas effectuer de paiement réel, activer `BSC_CHECKOUT_ENABLED`, lancer les migrations distantes, modifier Production ou déployer sans revue/autorisation distincte.

## Limites restantes

- Le changement n'active pas le compte B2, ne crée pas de bucket et ne configure pas Pages.
- Aucun transfert automatique des objets existants depuis R2 n'est inclus.
- Le nettoyage périodique des multipart uploads abandonnés et l'inspection antivirus/contenu restent à ajouter avant usage réel.
- Les quotas, tarifs et limites dépendent du compte B2; les vérifier dans le tableau de bord avant d'activer le service.

## Références officielles

- [Présentation de l'API S3-compatible Backblaze B2](https://www.backblaze.com/docs/cloud-storage-call-the-s3-compatible-api)
- [S3 Create Multipart Upload](https://www.backblaze.com/apidocs/s3-create-multipart-upload)
- [S3 Upload Part](https://www.backblaze.com/apidocs/s3-upload-part)
- [S3 Complete Multipart Upload](https://www.backblaze.com/apidocs/s3-complete-multipart-upload)
- [S3 Delete Object et versions](https://www.backblaze.com/apidocs/s3-delete-object)
- [Lifecycle rules et versions non courantes](https://www.backblaze.com/apidocs/s3-put-lifecycle-configuration)


## Note de sécurité importante — 2026-12-04
- Le Master Application Key Backblaze ne peut pas être utilisé avec l'API S3-compatible. Utiliser une Application Key dédiée et limitée au bucket; ne jamais placer le Master Key dans les secrets de l'application.
- Le bucket academie-numerique-private existe déjà (ID 2862564770e34b0ead230917, endpoint s3.us-east-005.backblazeb2.com). L'accès API reste bloqué par l'état du compte et la vérification du téléphone; aucune clé dédiée n'est active.

## État opérationnel vérifié — 2026-12-04 (mise à jour)

- Le CLI Backblaze B2 est installé dans Termux: **b2 5.0.4 / b2sdk 2.13.6**. L'environnement Python a été réparé en mettant à jour python-pip vers 26.3-1 et libexpat vers 2.11.0; pyexpat s'importe correctement.
- L'autorisation Master utilisée localement par l'opérateur est confirmée par b2 account get (code retour 0). Le Master sert uniquement à administrer B2 et à créer la clé dédiée; il ne doit pas être configuré dans Pages, dans le code ou dans le frontend.
- Une nouvelle Application Key permanente a été créée avec le nom academie-numerique-preview, restreinte au bucket academie-numerique-private (ID 2862564770e34b0ead230917) et au préfixe products/. b2 key list --long confirme les capacités listBuckets,listFiles,readFiles,writeFiles,deleteFiles et aucune date d'expiration (-).
- La valeur secrète est conservée uniquement dans un fichier local Termux protégé (mode 0600); aucune valeur de clé, identifiant complet ou secret n'a été ajouté au dépôt ou au chat. Ne jamais la copier dans Git, dans un fichier Wrangler suivi ou dans le frontend.
- Une clé limitée à un seul bucket ne peut pas énumérer tous les buckets du compte. Pour les opérations de lecture/listage, toujours cibler explicitement academie-numerique-private et un chemin sous products/; un bucket list global refusé avec cette clé est attendu.
- **Intégration S3 SigV4 réelle et upload restent à tester** depuis Pages Preview. Aucun objet de test n'a été envoyé, lu ou supprimé pendant cette configuration. Ne pas marquer l'intégration de bout en bout comme PASS avant un test Preview contrôlé.
- Pages Preview n'existe pas encore: aucune variable/secret B2 ni binding n'a été configuré côté Cloudflare. Utiliser les quatre paramètres Preview décrits plus haut après la création du projet; ne pas configurer Production.
- Le Master Application Key exposé dans une ancienne conversation n'a pas été réutilisé. L'autorisation locale actuelle est celle que l'opérateur vient de confirmer; une rotation/révocation du Master compromis doit rester une opération distincte, après vérification des dépendances du compte.


## Test S3 SigV4 en lecture seule — 2026-12-04

- Le fichier actuel de l'adaptateur serveur PR #3 (blob SHA 983afc2efd68b9252dd5e2cc8542792e73045633) a été exécuté dans un harnais temporaire local, avec la nouvelle Application Key restreinte et l'endpoint régional exact.
- Une requête GET signée vers un chemin absent sous products/ a reçu le HTTP **404 attendu**; l'adaptateur a retourné null. Le service n'a pas renvoyé 401/403: la signature, le Key ID, le bucket et le préfixe products/ sont acceptés.
- Test strictement en lecture seule: aucun objet n'a été uploadé, modifié ou supprimé. Le cycle multipart réel (initiate/part/complete/abort) et les lectures d'un objet existant restent à valider dans Pages Preview, une fois le projet disponible.


## CI after latest operational/documentation updates — 2026-12-04
- Latest PR #3 HEAD: 4b19b916a1fda94d38a69fc7ba70ff1f765a4eed.
- GitHub Actions push run #264 (ID 47401253840) and pull_request run #265 (ID 47401261849) both completed with conclusion **success**.
- The Ubuntu job reported **109 tests passed, 0 failed**; browser JavaScript syntax check PASS; production asset build PASS. All required job steps completed successfully.
- These are isolated CI tests/builds only. They do not prove Pages deployment, D1 binding, live B2 multipart writes, or production readiness.


## Duplicate-key audit — 2026-12-04
- A subsequent read-only b2 key list found **two** separate Application Key records with the same name academie-numerique-preview. Both records show the same bucket academie-numerique-private, prefix products/, capabilities listBuckets/listFiles/readFiles/writeFiles/deleteFiles, and no expiration.
- The locally protected key file matches the second record; that exact saved key was used by the successful read-only S3 SigV4 GET test above. No secret or full key identifier is recorded here.
- The other matching record was not used or revoked. No key deletion was performed because its dependency/ownership is not established. Do not create another duplicate; review the unused record before any revocation decision.
