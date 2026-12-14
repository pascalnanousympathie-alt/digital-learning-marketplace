## État opérationnel après PR #142 — 10 décembre 2026

- PR #142 fusionnée dans `main`; la file de scan et le callback HMAC sont disponibles.
- Le runner GitHub Actions est éphémère et gated; `PRIVATE_MEDIA_SCAN_ENABLED` n'est pas activé selon le dernier état consigné.
- Cloudflare Preview confirme les noms des secrets runner/callback; aucune valeur n'a été lue. Les noms GitHub Actions runner/callback sont indiqués comme vérifiés dans le dernier audit.
- La clé B2 dédiée `readFiles`, bucket `academie-numerique-private`, préfixe `products/`, et les secrets B2 read-only Actions restent à créer/configurer.
- Aucun scan B2 réel, aucun objet privé téléchargé et aucun média vendeur transféré.
- Consentement vendeur, notice/terms, revue du sous-traitant GitHub-hosted runner et owner approval sont obligatoires avant tout transfert réel.
- Un scan clean n'autorise jamais automatiquement la publication; la modération Admin reste séparée.
- La validation ClamAV EICAR historique n'est pas répétée; elle ne prouve pas qu'un scan B2 réel a eu lieu aujourd'hui.
- Ne jamais utiliser la Master Key B2 ni une clé d'upload générale.

---

## État après merge PR #142 — 10 décembre 2026

- PR #142 fusionnée dans `main` au commit `64da3ad50b0faab0989986867e1a4a068657c7bb`.
- Workflow GitHub Actions gated par `PRIVATE_MEDIA_SCAN_ENABLED=true`; l'activation n'est pas confirmée et demeure inactive.
- Cloudflare Preview contient les noms secrets runner/callback; les valeurs ne sont jamais lues. Les noms Actions runner/callback sont confirmés par le dernier audit consigné.
- La clé B2 scanner dédiée `readFiles` (bucket unique, préfixe `products/`) n'est pas créée; les secrets B2 read-only Actions ne sont pas configurés/confirmés.
- Aucun scan réel, B2 object read, callback d'attestation ou transfert de média vendeur n'a eu lieu.
- GitHub-hosted runner est un processeur tiers: privacy notice/terms, seller consent/contract, processor review et owner approval requis avant tout média réel.
- Le résultat antivirus ne remplace jamais la modération Admin. Un scan clean ne publie pas le produit.
- Ne jamais réutiliser Master Key B2, clé générale d'upload ou secrets applicatifs.

---

## Correctif de vérification — secrets scanner Preview (10 décembre 2026)

Ce correctif remplace uniquement les constats antérieurs sur les noms des secrets; il ne modifie aucune valeur secrète ni n'active le scanner.

- Cloudflare Pages Preview : la relecture des métadonnées du projet confirme maintenant les noms `MEDIA_SCAN_RUNNER_SECRET` et `MEDIA_SCAN_CALLBACK_SECRET` en `secret_text`. Les valeurs n'ont pas été lues.
- GitHub Actions : les noms `MEDIA_SCAN_RUNNER_SECRET` et `MEDIA_SCAN_CALLBACK_SECRET` ont été ajoutés puis vérifiés dans la liste des secrets du dépôt. Leurs valeurs n'ont pas été lues ni affichées.
- B2 scanner : la clé dédiée n'est **pas créée**. La demande de création d'une Application Key strictement limitée à un seul bucket privé, au préfixe `products/` et à la seule capability `readFiles` est bloquée par le contrôle de sécurité en attente d'approbation. Aucun Master/Application Key général n'est réutilisé.
- Les secrets B2 `B2_READONLY_KEY_ID` et `B2_READONLY_APPLICATION_KEY`, ainsi que `B2_READONLY_BUCKET_NAME`, ne sont donc pas encore configurés/confirmés dans GitHub Actions.
- `PRIVATE_MEDIA_SCAN_ENABLED` reste désactivé/non activé. Aucun job D1 n'a été créé, aucun objet B2 n'a été lu, aucun média vendeur n'a été transféré et aucun scan réel/callback n'a eu lieu.
- Le workflow demeure fail-closed; aucune modification Production, paiement, wallet, retrait ou service payant.

# Scanner privé asynchrone — GitHub Actions

## État courant — 10 décembre 2026

L'architecture retenue pour l'exécution des scans est **GitHub Actions hosted runners éphémères**. Aucun scanner host permanent, VPS, self-hosted runner, service ClamAV public, `MEDIA_SCAN_DISPATCH` Service Binding ou GitHub PAT dans le Worker n'est requis.

La mise en œuvre est isolée dans la PR #142 (Draft, non fusionnée). Le code ne lance aucun scan réel tant que les gates de secrets, privacy/consentement et activation ne sont pas satisfaites.

### Origine Preview utilisée par le runner

- Origine active du scanner : `https://scan-mainline-preview.academie-numerique-preview.pages.dev`.
- Cette URL est l'alias de la branche `feat/github-actions-private-media-scan-20261210`; ne pas supprimer cette branche tant que le workflow utilise cet alias.
- L'ancien `https://preview.academie-numerique-preview.pages.dev` pointe vers la branche `preview` (HEAD ancien du 8 décembre) et ne contient pas les nouveaux endpoints claim/callback. Ne pas l'utiliser pour le runner scanner.
- L'alias courant est confirmé par les métadonnées Cloudflare Pages. Le smoke HTTP reste non vérifié à cause du rate-limit Browser Rendering et du timeout Opera.

## Flux et responsabilités

1. Un Admin authentifié demande l'inspection d'un média depuis l'interface de modération.
2. `POST /api/admin/media/:id/scan-job` crée atomiquement un job D1 `pending`, lie l'identité du média à son object key, sa taille et son MIME, réserve un lease HMAC-derived, crée un nonce à usage unique, écrit l'audit et renvoie `queued`. La réponse ne prétend pas que le runner a démarré.
3. Le workflow `.github/workflows/private-media-scan.yml` est déclenché par schedule horaire ou `workflow_dispatch`. Le job ne s'exécute que sur `main` et seulement si la repository variable `PRIVATE_MEDIA_SCAN_ENABLED=true`.
4. Avant toute claim D1, `scripts/claim-private-media-scan.mjs` valide les cinq prérequis de configuration : runner secret, callback secret, B2 read-only key ID, B2 read-only application key et bucket name. Si l'un manque, le job n'est pas réservé.
5. `POST /api/internal/media-scan-claim` réclame atomiquement un job à usage unique. Le Worker vérifie l'autorisation du runner, le statut/expiration, l'identité média, object key, taille, MIME, nonce et lease. Une absence de job renvoie un résultat vide; aucun object key, fichier, secret ou lease n'est passé dans les workflow inputs.
6. Le runner télécharge exactement l'objet attendu depuis le bucket B2 privé, avec une Application Key dédiée en lecture seule. Il vérifie la taille et calcule SHA-256 sur le fichier téléchargé.
7. ClamAV inspecte le fichier complet; FFprobe vérifie les métadonnées des vidéos prises en charge. Les limites sont alignées sur 2 GiB. Timeout, téléchargement incomplet, signature indisponible/obsolète, erreur, fichier chiffré ou dépassement ne produisent jamais `clean`.
8. Le résultat est transmis exclusivement au callback Preview `POST /api/internal/media-scan-callback`, signé HMAC-SHA256. Le callback vérifie nonce à usage unique, digest/identité du lease, job, média, object key, taille, expiration et flags de scan complet.
9. Si l'installation ClamAV/FFprobe ou `freshclam` échoue après claim, `scripts/release-private-media-scan.mjs` envoie un callback HMAC d'échec sans télécharger le média. Le runner normal envoie aussi un callback d'échec signé.
10. Le média reste privé et pending/rejected tant qu'une décision de modération Admin distincte n'a pas été prise. Une attestation `clean` ne publie jamais automatiquement un produit.

## Endpoints et fichiers

| Élément | Rôle |
|---|---|
| `POST /api/admin/media/:id/scan-job` | Créer le job Admin |
| `POST /api/internal/media-scan-claim` | Claim atomique runner |
| `POST /api/internal/media-scan-callback` | Callback HMAC à usage unique |
| `functions/_shared/media-scan-auth.js` | Auth runner et validation HMAC |
| `scripts/claim-private-media-scan.mjs` | Préflight + claim |
| `scripts/run-private-media-scan.mjs` | B2 download + ClamAV/FFprobe + callback |
| `scripts/release-private-media-scan.mjs` | Libération HMAC si setup scanner échoue |
| `scripts/private-media-scan-lib.mjs` | Validation B2/claim, hashing et signatures |
| `.github/workflows/private-media-scan.yml` | Schedule/manual workflow |

Le lease initial a un TTL de 24 h. Les jobs terminalisés restent immuables; une inspection expirée est récupérée par la logique de retry Admin. Si un callback ne peut pas être livré, l'expiration reste le mécanisme de récupération final.

## Permissions B2 minimales

- Un seul bucket privé, limité au préfixe `products/`.
- Capability B2 acceptée par le code : **`readFiles` uniquement**. Toute permission supplémentaire (même read-only) est rejetée.
- Application Key dédiée scanner, séparée de la Master Application Key et de la clé générale d'upload.
- Ne jamais mettre Master Key, clé d'upload, seed phrase ou secret dans le chat, les logs, les workflow inputs, les artifacts ou le cache.
- Le runner ne crée, ne supprime et ne modifie aucun objet B2.

## Secrets et activation — gates non réalisés
## Audit des noms de secrets Preview (10 décembre 2026)

La configuration Cloudflare Pages Preview expose les noms/types suivants : `B2_KEY_ID`, `B2_APPLICATION_KEY`, `MEDIA_SCAN_CALLBACK_SECRET`, `TURNSTILE_SECRET_KEY` en `secret_text`, et `B2_BUCKET`/`B2_S3_ENDPOINT` en variables publiques. `MEDIA_SCAN_RUNNER_SECRET` est absent. Les valeurs n'ont pas été lues ni modifiées.

Les clés B2 applicatives ne sont pas considérées comme la clé scanner; leur scope n'est pas vérifié. Le scanner a besoin d'une Application Key séparée, `readFiles` uniquement. Les GitHub Actions secrets/variables ne sont pas inspectables via le connecteur disponible; leur configuration reste non confirmée. Preview possède le binding D1 `DB`, sans R2; Production n'a pas de binding D1.


Les valeurs ne doivent être saisies que directement dans les dashboards sécurisés; elles ne doivent jamais être copiées dans GitHub issues, PR, logs ou conversation.

**Cloudflare Pages Preview**
- `MEDIA_SCAN_RUNNER_SECRET` : secret aléatoire fort partagé avec GitHub Actions.
- `MEDIA_SCAN_CALLBACK_SECRET` : secret HMAC Preview existant. Sa valeur n'a pas été lue ni tournée.

**GitHub Actions Secrets**
- `MEDIA_SCAN_RUNNER_SECRET` (même valeur que Preview).
- `MEDIA_SCAN_CALLBACK_SECRET` (même valeur que Preview).
- `B2_READONLY_KEY_ID`.
- `B2_READONLY_APPLICATION_KEY`.
- `B2_READONLY_BUCKET_NAME`.

**GitHub repository variable**
- `PRIVATE_MEDIA_SCAN_ENABLED=true` uniquement après l'approbation explicite du propriétaire et la validation des gates privacy/legal. Tant qu'elle est absente ou false, schedule/manual job ne démarre pas.

L'état actuel ne prouve pas que ces secrets Actions/B2 sont configurés. Aucun job scanner réel n'a été créé, aucun objet B2 lu et aucun média vendeur transféré.

## Confidentialité, sous-traitance et coût

GitHub-hosted runners impliquent le traitement temporaire d'un média par GitHub en tant que tiers. Avant le transfert d'un média vendeur réel, il faut :
- privacy notice et conditions de traitement à jour;
- seller consent/contract couvrant ce traitement;
- processor/subprocessor review;
- approbation explicite du propriétaire;
- tests contrôlés/synthétiques avant le premier média réel.

Le workflow n'enregistre aucun média dans artifact/cache/logs. Le claim temporaire est protégé en permissions restrictives; les fichiers temporaires sont supprimés même après échec. Le runner est éphémère. Les quotas GitHub Actions Free doivent être surveillés; aucune capacité illimitée ni service payant n'est promise.

## Vérifications CI et limites de preuve

Sur le code HEAD `1c74a4f...` :
- Linux CI push #1927 et pull_request #1928 : **341/341 tests PASS**, 0 fail.
- SQLite migration/ledger invariants, JavaScript syntax checks et production build : SUCCESS.
- Cloudflare Pages Preview code deployment : `d1df8370-9bc8-4e68-814a-6026c325895e`, stages SUCCESS.
- Documentation-only commit suivant : `a5ddc6a...`; Pages Preview deployment `7c88f004-5b48-45e4-859c-09730f276b81`, alias scanner attaché.

Ces preuves valident les tests, le build et les métadonnées de déploiement. Elles ne prouvent pas un HTTP smoke, une authentification Admin, une lecture B2, un scan réel, un callback/attestation réel ni l'activation du workflow. Le Browser Rendering API a répondu 429 avec une attente annoncée de 57 101 secondes; ne pas réessayer avant expiration. Opera Browser Connector a expiré.

## Règles à conserver

- Ne pas réexécuter la migration 0013 déjà appliquée.
- Ne pas ajouter un scanner host permanent ou un Service Binding dispatcher.
- Ne pas utiliser Master Key B2 ni élargir les permissions.
- Ne pas contourner Google sign-in, Turnstile, RBAC, privacy consent ou l'approbation Admin.
- Ne pas fusionner la PR, activer le workflow, effectuer un vrai scan, déployer en Production ou activer paiement/wallet/payout sans autorisation explicite.

## Autonomous Operations Agent safety gates — 10 December 2026

- The Preview Operations Agent now reads aggregate queue status through `GET /api/internal/media-scan-status` and can reconcile only already-expired pending/running jobs through its empty-body `POST`. This endpoint requires a separate `MEDIA_SCAN_STATUS_SECRET` and the Preview-only `OPERATIONS_AGENT` Service Binding; it is not a public or Production recovery path.
- The recovery endpoint never reads or downloads media, never changes `review_status`, never publishes a product, and never creates a retry. It marks only expired queue jobs as expired, clears expired inspection leases, and writes an audit row.
- The scheduled Operations Agent runs regression tests/build twice daily, checks Preview health/config/catalogue, inspects aggregate queue counts, performs expired-lease recovery, and may dispatch the existing scanner workflow only if there is a pending job and no scanner run already queued/in progress.
- Six separate GitHub repository variables must all equal `true` before scanner claim: `PRIVATE_MEDIA_SCAN_ENABLED`, `PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED`, `PRIVATE_MEDIA_SCAN_CONSENT_APPROVED`, `PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED`, `PRIVATE_MEDIA_SCAN_OWNER_APPROVED`, and `PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED`. The workflow and claim script independently enforce all six. Evidence references and the exact B2 read-only scope are checked separately.
- Dedicated `MEDIA_SCAN_STATUS_SECRET` must be set independently in Pages Preview and GitHub Actions. Never reuse the runner or callback secret.
- Current activation remains blocked until the dedicated B2 read-only key/secrets are configured and the privacy notice, seller consent, processor review and owner approval are complete. Do not enable the three gates merely to make CI green.


## Central governance manifest and readiness API — 10 December 2026

- `config/private-media-scan-policy.js` is the single central policy file. It contains the exact B2 bucket/prefix/permission, secret *names* (never values), required approval flags, draft privacy notice, draft seller consent, processor-review checklist and owner-approval record requirements.
- Authenticated Preview endpoint: `GET /api/internal/media-scan-readiness`. It serves this manifest and computes checks from Preview environment metadata. It requires the dedicated `MEDIA_SCAN_STATUS_SECRET` and Preview-only `OPERATIONS_AGENT` binding; responses are `no-store` and contain no credential values.
- The Operations Agent validates the manifest identity and exact B2 scope before queue access. The scanner workflow and claim script independently enforce privacy publication, consent, processor review, owner approval, per-file consent enforcement, evidence references and the exact read-only B2 scope.
- All governance records remain draft/pending. The manifest explicitly records that per-file seller consent enforcement is not implemented. Therefore the API reports `ready=false`, and both scheduled and manual scanner runs remain blocked. No secrets, B2 objects or approval variables were changed.


## Per-file seller consent update — 10 Dec 2026

- Consent is now captured separately for each uploaded file and stored in D1 with versioned text hashes and an audit event. A database trigger rejects scan jobs without an active per-file consent.
- The consent and privacy notice remain `draft-1`, not approved or published. The app's upload checkbox records the seller's provisional acknowledgement; it does not authorize a scan while the legal/processor gates remain blocked.
- The current readiness gates include the approved policy status, privacy notice, seller consent, processor review, owner approval, exact B2 scope and the six explicit approval flags.
- See `docs/PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md` for the Madagascar Law 2014-038 Art. 20 transfer review and processor checklist.


## Important usage restriction — production scanning blocked

The GitHub Actions hosted-runner design is retained only as a test/preview implementation. GitHub's public Additional Product Terms restrict Actions to developing and testing applications. Do not use this workflow to scan real production seller uploads unless GitHub provides written authorization for that processing use. The processor review is therefore BLOCKED in `config/private-media-scan-policy.js`; a different production-capable processor may be required.
