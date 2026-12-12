# Qualification du stockage candidat et diagnostic de connexion — 12 décembre 2026


## État nouveau — clé Candidate effectivement créée et autorisée, 12 décembre 2026

**Mise à jour postérieure aux checkpoints historiques ci-dessous.** Un credential Backblaze stocké localement sous permission `0600`, différent de la clé `backblaze.env` antérieure rejetée, a passé `b2_authorize_account` v4 avec la capacité `writeKeys`. L'inventaire en lecture seule `b2 key list --long` a donné **5 clés existantes et 0 clé Candidate** avant création; aucune clé existante écrasée.

Avec l'autorisation explicite du propriétaire de créer une clé si nécessaire, **une seule clé applicative nouvelle** a été créée pour le bucket existant `academie-numerique-candidate-20261212`, préfixe `products/`, capacités demandées `readFiles,writeFiles,deleteFiles`. La valeur est conservée uniquement sur l'appareil Vanessa dans un fichier local non versionné, mode `0600`; aucune valeur ni identifiant secret ne figurent dans Git, les logs du rapport, les messages ou Cloudflare.

**Preuve réelle de portée, après création**, autorisation Native v4 sous HTTPS effectuée sur les credentials de la nouvelle clé (sans lister, lire, écrire ou supprimer d'objet) :
- `B2_CANDIDATE_SCOPE_VERIFIED=true`
- `B2_BUCKET_MATCH=true` (nom et ID exacts)
- `B2_PREFIX_MATCH=true` pour `products/`
- `B2_CAPABILITIES_MATCH=true` pour exactement `deleteFiles,readFiles,writeFiles`
- `B2_ENDPOINT_MATCH=true` pour `https://s3.us-east-005.backblazeb2.com`
- `OBJECTS_ACCESSED=false`

La première tentative d'exécuter `scripts/verify-b2-candidate-scope.mjs` depuis le checkout local ancien `d6d03b2` a échoué avec `MODULE_NOT_FOUND`, car le script n'y était pas présent. Cet échec de chemin **n'est pas un refus B2**. Le même contrat a ensuite été vérifié directement en Python contre la réponse B2 Native v4 réelle, exit 0. Ne pas attribuer ce test au bundle Node du dernier HEAD distant.

**RESTE À FAIRE** : transférer les variables en tant que secrets dans le **seul** projet Cloudflare Pages Candidate après synchronisation contrôlée du profil `candidate-storage-v3` et du déploiement Preview; le runtime actuel `candidate-workspace-v2` interdit explicitement les quatre bindings B2 et retournerait un refus en cas de déploiement prématuré. Aucun secret ajouté à Pages, aucun déploiement v3 ni activation des routes média; Google et Turnstile existants préservés. Ne pas déclarer `storage live` avant un smoke de la version déployée. La session Papi sandbox et la revue de gouvernance du scanner restent des gates distincts.

Sources officielles : https://www.backblaze.com/apidocs/b2-create-key ; https://www.backblaze.com/docs/cloud-storage-native-api-versions .

---

## État vérifié avant modification

PR #170 draft, base 7c6a693c044b177da097a03a6863ab103c482fa6, main fbc4f4c, CI documentation 5/5 success. Vanessa répond; les deux fichiers locaux non suivis de la session précédente (scripts/verify-b2-candidate-scope.mjs et tests/candidate-b2-scope.test.mjs) retrouvés sans écrasement, tests précédents 34/34. La dernière erreur device not found de la session précédente comportait un identifiant appareil mal saisi; ne pas la présenter comme une panne confirmée du téléphone.

L'utilisateur a indiqué avoir terminé la connexion Google. La D1 candidate exacte d2f844d4-d5dd-46d0-a985-d0d31efeeb13 a été relue en SELECT: users=1 (seed système commission-clearing, rôle member), referral_codes=0, achats=0, produits=0, drafts=0, FK=0 violation, aucune écriture. La table users ne stocke pas l'adresse email Google; ne pas rechercher un email en inventant une colonne. Aucune inscription Google confirmée. Opera list_tabs a montré d'abord uniquement la console Google OAuth; navigation vers l'alias candidate a ouvert le tab 555880668 (premier délai readiness 10 s, puis onglet effectivement visible). Arbre accessible: NON CONNECTÉ, iframe du bouton Se connecter avec Google, conteneur de vérification anti-robot, catalogue en ligne. Pas de preuve d'une erreur précise de Google ou de Siteverify; aucun mot de passe, OTP, token, cookie ou secret lu. Opera permet la navigation et la lecture, pas la sélection interactive du compte. L'opérateur termine le login sur l'alias exact. Aucune inscription ou élévation de rôle forcée par SQL.

## Correction de feedback login

Ajout d'un état accessible persistant dans auth-entry (aria-live): choix Google, attente de la vérification anti-robot, vérification serveur, challenge expiré/refusé, identité non validée, service indisponible. Messages génériques ne reproduisent pas les erreurs brutes de fournisseur. Un succès HTTP sans utilisateur avec identifiant est rejeté; aucun stockage persistant du jeton ni nouvelle tentative illimitée. L'attente de la bibliothèque Google est bornée. L'ancienne logique d'une seule nouvelle vérification Turnstile et toutes les exigences JWT, audience, hostname, rôle D1 et éligibilité sont conservées. Ce changement améliore le diagnostic, pas une prétendue correction démontrée de la connexion réelle.

## Qualification B2 — contrôle de périmètre et mode non activé

Inventaire B2 réel en lecture seule sur Vanessa: bucket candidate academie-numerique-candidate-20261212, ID 48122637d0a36b9ead230917, allPrivate/SSE-B2, 0 clé candidate; variables B2 et CLOUDFLARE_API_TOKEN absentes. Endpoint du même compte historique us-east-005 vérifié. Le préflight local retourne B2_CREDENTIALS_UNAVAILABLE sans appel fournisseur. Pas de nouvelle clé créée, aucun objet lu/listé/transféré.

Le module candidate-storage-scope fixe bucket, ID, préfixe products/, endpoint HTTPS et capacités exactes deleteFiles/readFiles/writeFiles. La documentation B2 Native v4 confirme les champs apiInfo.storageApi.allowed.buckets (id/name), namePrefix, capabilities et s3ApiUrl. L'adapter utilise S3 Get Object, Create/Upload/Complete/Abort Multipart et Delete Object, sans opérations List ou Head Bucket. Permissions minimales fondées sur ces opérations; aucune listAllBucketNames, listFiles/listBuckets ou administration. Voir https://www.backblaze.com/apidocs/b2-authorize-account et https://www.backblaze.com/docs/cloud-storage-s3-compatible-app-keys . Ce choix reste à valider avec une clé réelle avant activation; la documentation ne prouve pas un transfert réussi.

scripts/verify-b2-candidate-scope.mjs: une seule autorisation Native v4, cible locale exacte avant réseau, redirect:error, timeout 15 s, réponse bornée 32 KiB, rejet master/multi-bucket, ancien bucket, mauvais ID/préfixe/endpoint, privilèges supplémentaires/manquants, réponses invalides. Retourne uniquement preuve de scope et métadonnées non secrètes; jamais authorizationToken ou application key. Ne lit aucun objet. Fournir les credentials uniquement dans un environnement opérateur sécurisé, jamais dans le chat, logs ou Git.

Mode candidate-storage-v3 préparé dans le code mais non activé: mêmes routes métadonnées et identité v2, quatre bindings B2 stricts uniquement (bucket/endpoint exacts et forme des credentials), aucune autre variable/provider hérité. Tous les flags médias/scan/paiements restent false, aucun accès objet ou écriture produit. /api/health vérifie la forme de configuration; ne prouve pas la connexion B2. Le profil déployable candidate-hosting/wrangler.toml reste v2 sans credentials B2. Le v3 exige une qualification réelle du scope et une installation sécurisée directe avant changement de profil. Ne pas ajouter les secrets B2 au runtime v2 ni modifier le projet historique. Ne pas créer une clé orpheline.

## Tests et limites

Local: 67/67 ciblés (B2 scope/transport/health, login UI, mode v1/v2/v3, auth SQLite signatures synthétiques et metadata UI), 0 fail/skipped/cancelled; build, syntaxe et diff check PASS. Test auth v3 ajouté au fichier déjà exécuté contre le Worker compilé par la CI (verdict hébergé à relire). Pas de login Google réel confirmé, pas de nouveau déploiement, scan, paiement, upload lourd ou production.

Suite: relire CI et déployer si validé uniquement la correction UI v2 sur Preview candidate, puis opérateur termine le login et D1 est relue sans écriture. Pour B2, établir le canal de secret store autorisé entre B2 et Pages; clé restreinte à bucket candidat/products/ et permissions minimales, scope Native v4 vérifié, puis seulement profil v3 et release. Le token Cloudflare local absent et l'ancien refus de permission ne permettent pas un transfert automatisé sûr. L'opérateur peut utiliser les interfaces officielles B2 et Pages secret store; ne jamais coller de secret au chat. Stockage configuré en v3 n'autorise pas l'upload. Revue du processeur scan/notice/consentement, qualification réelle des médias, Papi sandbox, audit wallet/retrait, production distincte restent des gates. Pas de création de ressources supplémentaires ou dépenses.


## Release feedback v2 vérifiée — 12 décembre 2026, 16:03 Madagascar

Source applicative 7ff72a55edc377bb4a47c1cf0d03d966ec6091f0; push et relecture PR #170 confirmés. CI 7/7 success: Linux PR 48977314851 job 150641659632 (564/564, zéro fail/skipped/cancelled), Linux push 48977310772, Browser 48977314961 et 48977310764, Operations 48977314866, Devcontainer 48977314872, QA compilée 48977310757 job 150641647252. QA: 11/11 staging/garde, 4/4 auth sur bundle exact (dont v3 synthétique sans accès objet), 24/24 smoke Worker/D1 locale, restauration/reupgrade PASS, vérificateur 5/5. Worker QA SHA-256 305b753c1bf82619b9157e0a755e974f366e5b87ac79bd5a0618a87321acd35b; artifact 16618171809, archive SHA-256 e5bf3bdcce878f09b8c1013180239072207cb7b363999c4743a9a035690ea870, métadonnées/logs relus sans télécharger. Pas d'identité binaire revendiquée avec Pages.

Déploiement Preview unique ad_hoc 35dd62ee-c6c0-4924-99ad-a1b237c02bd1, commit exact, toutes étapes success, terminé 13:03:12 UTC. Mode v2 inchangé, uses_functions=true, DB candidate exacte, seul secret TURNSTILE_SECRET_KEY. Alias https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev/ . Aucun B2 ajouté, aucun changement d'origine OAuth/widget. Production auto=false, preview=none, ancien projet/DB/Production inchangés.

Smoke curl 14/14, exit 0: HTML contient login-progress et version app.js login-feedback-v2; health/config/catalogue 200, compte/draft/notifications/achats anonymes 401, produits POST/scan/Papi/wallet/hash API 503 attendus, stable historique health 200. Aucun upload réel. Dernière relecture D1 candidate exclut explicitement auth_subject système: 0 membre, 0 referral, 0 produit/achat/média; SELECT zéro écriture. L'indication utilisateur de connexion Google ne suffit donc pas à valider l'inscription. Cause précise encore inconnue; le nouveau feedback doit permettre d'identifier l'étape visible. Ne pas recréer client OAuth, widget, Pages, base ou bucket.

Blocages restants: utilisateur termine Google et Turnstile sur l'alias exact, puis vérifier CONNECTÉ et inscription D1. Pour B2, bucket privé existant mais 0 clé dédiée, pas de canal secret opérateur prouvé. v3 non activé: installation directe des secrets et autorisation scope réelle préalables, aucune saisie de clé dans chat. Scanner gouvernance, sandbox Papi, audit financier et production restent distincts. Aucun paiement, scan ou upload lourd effectué.


## Relecture exacte du scope et installateur v3

Sur Vanessa, nouveau worktree detache du SHA c4f716c8 sans reset/pull/clean/stash ni ecrasement des deux checkouts historiques. Le script officiel verify-b2-candidate-scope.mjs a repondu scopeVerified=true et objectAccessPerformed=false avec la cle locale Candidate existante. 24/24 tests cibles, exit 0. Ne pas recreer de cle.

Le nouvel installateur scripts/install-candidate-b2-bindings.mjs execute --check (lecture seule) ou --apply (installation limitee, jamais un deploiement). Il requiert le token CLOUDFLARE_API_TOKEN fourni uniquement par un canal local de confiance, les deux variables B2 et la cible exacte B2_BUCKET/B2_S3_ENDPOINT. Il verifie scope B2, compte/projet/DB, autos desactives, flags et bindings exacts. --apply exige que candidate-hosting/wrangler.toml soit le profil v3 approuve, sans valeur de secret. PATCH atomique limite a ACADEMIE_RUNTIME_MODE, B2_BUCKET, B2_S3_ENDPOINT, B2_KEY_ID et B2_APPLICATION_KEY, relecture immediate; resultat non confirme = ne pas reessayer aveuglement. Les autres secrets ne sont pas renvoyes dans le PATCH. 8/8 tests sur fixtures PASS. Aucun secret reel dans les fixtures.

Verification reelle --check: BLOCKED CLOUDFLARE_CREDENTIALS_UNAVAILABLE, aucun PATCH ni deploiement. Ne jamais saisir le token dans la conversation ou transmettre la cle B2 par CI. Une fois une authentification locale autorisee disponible (canal de secrets approuve, Agent Lea si une entree autorisee existe et est deverrouillee localement), effectuer --check, puis revue du profil v3, CI et --apply. Relire la configuration avant un deploiement Preview distinct et controle. La configuration distante et le profil deployable actuels restent v2; le code v3 ne permet encore aucun acces aux objets ni paiement/scan.

## Canal Cloudflare — controle complementaire du 12 decembre 2026

- HEAD 9d5e95ca: CI Linux, Browser, Operations Agent, Devcontainer 4/4 success. Profil actif et configuration distante v2, autos Preview/Production desactives, fail_open=false.
- Le connecteur Cloudflare lit le projet, mais GET /accounts/{account_id}/tokens/permission_groups retourne HTTP 403, code 9109: scope account-api-tokens.write non accorde. Ne pas creer de token par une autre API pour contourner ce refus. Vanessa ne possede toujours pas de token local. Panneau interactif officiel API Tokens ouvert; verification anti-robot affichee. Ne pas communiquer le token en chat ou le mettre dans Git/CI. Utiliser une autorisation locale officielle a portee minimale Cloudflare Pages pour le compte concerne; fournir le token uniquement dans l'environnement local protege, avec expiration courte. Ne pas demander de permission administrative permanente au connecteur.
- Profil de reference **inactif** candidate-hosting/wrangler.storage-v3.toml: meme D1, OAuth, Turnstile, flags et origine que v2, cible B2 exacte; aucune valeur de secret. Le fichier actif wrangler.toml reste v2. Test de l'installateur contre ce profil reel: 8/8 PASS, diff check PASS. Le profil de reference n'autorise aucun deploiement; installer seulement apres preflight local authentifie et revue de promotion.
- Suite finance/scanner locale sur c4f716c8: 62/63 PASS, dernier test CLI expire sous concurrence (error.code null au lieu de 1, ~5 s). Reprise isolee du fichier tests/verify-b2-scanner-scope.test.mjs sur HEAD 9d5e95ca: 5/5 PASS, sans modification des timeouts ni gates. Ne pas assimiler le test synthetique a un scan reel.
- Papi: ancienne session expiree; aucune nouvelle autorisation marchand. Scanner: gouvernance et processeur non qualifies. Aucune cle nouvelle, mutation Cloudflare, modification de compte, transfert prive, paiement, merge ni deploiement dans cette reprise.
