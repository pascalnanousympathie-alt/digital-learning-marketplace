# Intégration asynchrone ClamAV avec GitHub Actions — décision d'architecture

Date : 2026-12-07  
Statut : **conception validée techniquement, intégration non activée**

## 1. État vérifié

- Le workflow `.github/workflows/clamav-selftest.yml` installe ClamAV sur un runner GitHub-hosted, met à jour la base officielle et détecte le fichier EICAR de test.
- Le run ClamAV #9 (`47890388113`) est SUCCESS; le run Linux CI #646 (`47890388217`) est SUCCESS. Le CI de base main #636 (`47888043948`) est également SUCCESS.
- Le test EICAR a été détecté comme `Eicar-Test-Signature FOUND`; le fichier temporaire a été nettoyé. Aucun média utilisateur, objet B2, secret ou artefact n'a été transmis. Le log freshclam contient un avertissement non bloquant `NotifyClamd` lié à l'absence de configuration clamd; l'étape de mise à jour et le job complet ont réussi.
- L'API actuelle `POST /api/admin/media/:id/inspect` est synchrone et dépend de `env.MEDIA_SCANNER.fetch`, un Service Binding Cloudflare. Elle réserve un lease D1, lit l'objet B2 privé et valide une attestation complète.
- Le binding `MEDIA_SCANNER` n'est pas configuré. Le endpoint échoue fermé avant de lire l'objet si le binding est absent.
- Le runner GitHub est éphémère : il ne peut pas être utilisé comme Service Binding Cloudflare et ne fournit pas un endpoint permanent.

## 2. Décision

Ne pas faire passer GitHub Actions pour un scanner interne permanent. Si cette option est retenue, l'intégration doit devenir **asynchrone** et utiliser un workflow déclenché explicitement par une identité GitHub App. Le workflow ne doit jamais approuver un média : il ne fait que produire une attestation signée, qui est vérifiée et enregistrée côté serveur. La décision de modération reste une action distincte d'un administrateur.

## 3. Flux proposé

1. Un administrateur authentifié demande l'inspection d'un média toujours `pending`.
2. Pages Functions vérifie RBAC, l'état du média et sa taille/type, puis crée un identifiant de job imprévisible et réserve un lease dans D1. L'identifiant et le lease sont liés à `media_id`, `inspection_id`, `byte_size`, `private_object_key` et à une date d'expiration.
3. Pages Functions demande un jeton d'installation de GitHub App (clé privée conservée uniquement comme secret Cloudflare) et déclenche `workflow_dispatch` ou `repository_dispatch`. Aucun PAT personnel n'est requis. Le payload ne contient ni fichier, ni B2 credential, ni clé d'application.
4. Le runner récupère les détails du job depuis une route serveur à authentification forte, limitée à un job non expiré. Il obtient l'accès B2 en lecture seule, limité au bucket et à l'objet attendu. Il télécharge le média dans le runner éphémère et calcule lui-même SHA-256 et nombre exact d'octets.
5. Le runner exécute ClamAV avec des limites explicites. Toute limite dépassée, erreur, timeout, fichier tronqué, signature database absente ou statut non reconnu produit un résultat non-clean. Aucun `clean` n'est émis si le moteur n'a pas terminé le scan complet.
6. Le runner envoie le résultat à une route callback serveur via TLS et HMAC-SHA256, avec identifiant de job, horodatage, nonce, lease et attestation. Le secret HMAC reste dans les GitHub Actions Secrets et Cloudflare Secrets; il n'est jamais inclus dans le payload, les logs ou le dépôt.
7. Pages Functions vérifie HMAC en temps constant, horodatage, nonce non réutilisé, job/lease non expiré, média encore pending, taille exacte, SHA-256, scanner/version/signature version et `scanComplete=true` + `limitsExceeded=false`. Le callback est idempotent; un résultat rejoué ou tardif est rejeté.
8. D1 enregistre l'attestation et l'audit dans une transaction conditionnelle. Un résultat `infected`, incomplet ou invalide ne peut pas rendre le média publiable. L'approbation reste séparée et manuelle.

## 4. Contrôles obligatoires avant implémentation

- **Confidentialité / transfert tiers :** les GitHub-hosted runners sont opérés par GitHub. Télécharger un objet B2 privé dans ce runner transfère le contenu hors de l'environnement B2/Cloudflare. Aucun transfert réel n'est autorisé par ce self-test. L'utilisateur a explicitement autorisé le transfert temporaire vers GitHub-hosted runner pour le scan antivirus uniquement, sans publication ni artifact. Cette autorisation limitée ne permet aucun autre traitement ou transfert.
- **Clés B2 :** clé dédiée en lecture seule, bucket limité, sans permissions d'écriture, suppression, listage global ni gestion de clés. Ne jamais réutiliser la clé admin existante.
- **GitHub App :** installation limitée à ce seul dépôt; permissions minimales pour déclencher le workflow; clé privée et identifiants stockés comme secrets chiffrés Cloudflare uniquement.
- **Callback :** HMAC-SHA256, nonce à usage unique, fenêtre temporelle courte, comparaison en temps constant, body limité, validation stricte, rate limit et journal d'audit sans objet/secret.
- **D1 :** lease atomique, expiration, compteur d'essais, idempotence, anti-rejeu et statut explicite `error`; aucune transition automatique vers l'approbation.
- **Fichiers :** limite ClamAV de 2 GiB par fichier à traiter comme une limite dure; `MaxFileSize`, `MaxScanSize`, `MaxScanTime`, récursion et nombre de fichiers doivent rester explicites. Toute limite atteinte = non-clean. Les formats vidéo et archives doivent être testés séparément; ne pas annoncer une couverture totale sans preuve.
- **Quota/coût :** mesurer les minutes GitHub Actions, la taille transférée et le stockage temporaire. Pas de plan payant, auto-recharge ni service externe supplémentaire.
- **Tests :** EICAR positif; PDF/MP4/WebM propres; malware-test simulé sans fichier réel dangereux; fichier tronqué; hash/size incorrects; limite dépassée; timeout; DB indisponible; callback HMAC faux; nonce rejoué; callback tardif; job concurrent; lease expiré; B2 inaccessible; GitHub API 401/403/429/5xx.

## 5. Séparation des responsabilités

| Composant | Responsabilité | Ne doit jamais faire |
|---|---|---|
| Pages Functions | RBAC, job/lease D1, déclenchement GitHub App, validation callback, audit | Faire confiance au navigateur ou approuver le média |
| GitHub Actions | Télécharger le média autorisé, exécuter ClamAV, calculer hash/taille, signer l'attestation | Modifier D1 directement, approuver, publier ou supprimer |
| B2 | Stockage privé source | Rendre les objets publics pour faciliter le scan |
| D1 | État d'inspection durable, lease, anti-rejeu et audit | Accepter un `clean` sans attestation complète |

## 6. Ce qui reste non fait / bloqué

- Aucun GitHub App n'a été créé ou installé.
- Aucun credential B2 dédié read-only n'a été créé.
- Aucun secret HMAC ou secret GitHub App n'a été configuré.
- Aucune migration D1 de job/nonce n'a été créée ou appliquée.
- Aucune route de dispatch, job-fetch ou callback n'a été implémentée.
- Aucun fichier média utilisateur n'a encore été téléchargé vers GitHub; le consentement limité existe, mais l'intégration technique et les clés dédiées ne sont pas configurées.
- Aucun scan média réel ni approbation n'a eu lieu.

**Conclusion :** le runner GitHub est validé comme environnement ClamAV de test, mais il n'est pas encore un service antivirus intégré. Conserver `MEDIA_SCANNER` absent et le comportement fail-closed jusqu'à l'implémentation, aux tests Preview, à la revue de confidentialité et à l'autorisation du transfert.

## Implementation checkpoint — 2026-12-07 (PR #37)

The following previously planned server-side pieces now exist on the PR branch:

- `POST /api/admin/media/:id/scan-job`: admin-only, rate-limited, validates pending media, exact private object-key shape, MIME type and supported size, then creates a nonce/lease-bound D1 job and dispatches only through the internal `MEDIA_SCAN_DISPATCH` service binding.
- `POST /api/internal/media-scan-callback`: verifies HMAC-SHA256 over exact raw request bytes, bounded body, expiry, nonce/lease digests, object/media binding, exact byte count and one-time callback state.
- Migration `0013_async_media_scan_jobs.sql`: persists immutable job/attestation state and applies the inspection/audit transition atomically.
- Content-Length numeric parsing was hardened in both routes; regression coverage was added. PR CI #722 passed 171/171 tests, SQLite migration/invariants, syntax and build.

These routes are not an active antivirus integration. The Preview service binding, callback secret, trusted scanner, dedicated B2 read-only credential and scanner-side object-fetch protocol are still absent. The migration is not applied to remote D1. No private media has been transferred or scanned. Keep media private/pending and keep the PR Draft.

### Next integration boundary

The internal scanner adapter must accept a job only over the private service binding, fetch exactly the bound object from the private B2 bucket with read-only access, enforce the scanner's complete-file size ceiling, compute SHA-256 and byte count from the same stream ClamAV scans, and sign the exact callback bytes. Never put nonce/lease values in a browser response, public workflow input, artifact or log. A GitHub-hosted runner is an external processing environment; use it only under the user's previously limited antivirus-transfer authorization and with no artifact retention.
