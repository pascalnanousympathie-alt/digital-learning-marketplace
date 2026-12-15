## 15 décembre 2026 — Lot UI premium indépendant

Accueil animé, six visuels existants, tokens orange/noir/blanc, raccourcis catégories et grille/liste implémentés sur la branche isolée qa/premium-accueil-20261215. Tests ajoutés, résultats CI à relever au SHA exact. Le commit Turnstile local 4495f3a reste distinct; pas de merge ni activation Candidate. Voir docs/PREMIUM_HOME_QA_FR.md. Les gates opérationnels antérieurs restent obligatoires; pas de paiement réel ni de modification de permissions.

## 15 décembre 2026 — Inventaire D1 des écrivains et reprise opérationnelle

Inventaire Cloudflare en lecture seule à 14:48:16 UTC : 2 projets Pages uniques examinés; un seul binding vers D1 Candidate d2f844d4-d5dd-46d0-a985-d0d31efeeb13, DB de Preview du projet academie-numerique-candidate. Paramètres de 4/4 Workers lisibles, aucun binding correspondant. À 14:49:16 UTC, 4/4 scripts et leurs 4 versions actuellement actives examinés, aucun binding D1 Candidate, aucune lecture incomplète. Périmètre: ressources listées dans ce compte, pas une preuve exhaustive de tous les clients REST, anciennes versions Pages ni requêtes en vol.

D1 à 14:49:52 UTC : users=2; drafts, notification reads, audits, products, media, multipart, purchases, ledger, scan jobs=0; SELECT rows_written=0, changed_db=false. Journal Cloudflare filtré sur cette D1 depuis 12:00 UTC, lu à 14:50:13 UTC: deux événements database.query, POST /query, HTTP 200, action create success, à 12:36:49.566 et 12:37:43.300 UTC, aucun curseur renvoyé. Un POST /query dans ce journal peut être une lecture SELECT; le contenu SQL n'a pas été récupéré. Ces événements ne prouvent ni une mutation ni l'exhaustivité des accès.

La lecture du call_id b272a0bf-3259-40c2-8e45-03b47033d022 retourne Timeout - no response from device. La liste directe du dossier de preuves sur Vanessa est refusée car aucun appareil Desktop Commander actuellement online (dernière activité 19 minutes avant cette lecture). Les deux agents Mada Commander sont déconnectés et aucun projet Académie enregistré n'a été retrouvé par ce connecteur. Ne pas rejouer les POST négatifs historiques dont le fichier remote-write-rejection-20261215.json n'a pas été récupéré. writerIsolationVerified=false. Les quatre autorisations conditionnelles sont conservées.

Automatisation ANQA 6b2126b11a6c819187adfc592e8b87ad relue active, prochaine exécution 16/12 à 03:05 Madagascar. Pas de seconde invocation ni de duplication de tâche. La précédente piste d'hébergement explicitement exclue par le titulaire est définitivement écartée; les entrées historiques la concernant ne constituent plus une consigne de reprise. Les offres alternatives consultées n'ont pas fourni de compte et de plafond zéro frais vérifiés. Scanner non provisionné; aucun transfert vendeur.

Aucune modification du runtime, des permissions, de l'état D1, de B2, des paiements, des déploiements ou de la publication. Les preuves opérationnelles restent partielles. NO GO.

## 15 decembre 2026 — Acces HTTP QA retabli, autorisations conditionnelles et preuves distantes

Le titulaire autorise explicitement: annulation du seul multipart B2 synthetique identifie apres rapprochement fournisseur; provisionnement scanner si absence de frais/abonnement payant verifiee; activation Preview Candidate v4 apres PASS de tous les gates et rollback; publication Trading Malagasy apres scan, moderation et E2E PASS. Aucune autorisation de paiement reel, changement de permissions, suppression des protections ou production generale. Ne pas redemander ces quatre autorisations conditionnelles; leurs conditions restent obligatoires.

Cause du 403 du client QA demontree: quatre GET (health canonique, accueil canonique, health URL immutable et health Preview historique) renvoyaient HTTP 403, corps exact `error code: 1010`, meme SHA256 2938e9f1284180959e33ab1718d0793a72ff6e4cdb8108c34dcd14e69446de5c. Le middleware de la source Candidate deployee 1678ec058c271582e4cc089a854b43a0c8d5ce5e refuse par JSON HTTP 503, pas 1010. Cloudflare documente Browser Integrity Check sur pages.dev et le cas du User-Agent par defaut urllib: https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/ . Utilisation du vrai identifiant client AcademieNumeriqueQA/1.0 (pas imitation navigateur, pas de changement WAF/Access). Six GET distants: health/config canoniques 200, me anonyme 401, route Admin fermee et health immutable 503 avec erreur JSON attendue, health historique 200. Plus aucun 1010 sur ces six controles. Health Candidate: D1/B2/Turnstile configured, paiements disabled, scanner/dispatch not-configured. Cela ne qualifie ni transfert B2 ni session Google.

Inventaire Cloudflare Candidate complet: 55 IDs uniques, 51 idle et 4 success tous Preview; seul 0a1f5fa4 porte alias canonique et quatre noms B2. Aucun canonical_deployment production, auto-prod false. Nouvelle preuve distante GET a 11:50:56 UTC: 21/25 controles conformes (catalogue canonique 200, deux routes authentifiees anonymes 401, 18 refus JSON 503 dont quatre routes pour chacune des quatre URL immutables). Les 4 ecarts sont uniquement domaine racine: 404, non JSON 503; coherents avec absence de deploiement production, ne pas reetiqueter comme PASS middleware. Aucune requete POST applicative. writerIsolationVerified=false: preuve lecture distante complementaire, pas inventaire exhaustif des capacites administratives/in-flight/B2 ni preuve mutation refusee. Preuve privee remote-guard-readonly.json mode 0600 SHA256 030bac4a846321928d4fbd65654ea1968e245225c31e15eac10ad50d91de1ba9, dossier ~/.local/share/academie/evidence/candidate-http-diagnosis-20261215. D1 Candidate 2 users, 0 produits/medias/multipart/achats/jobs; D1 historique Trading Malagasy pending; SELECT rows_written=0, changed_db=false.

Opera list_tabs et lecture page publique Backblaze fonctionnent; navigation Sign In officielle sur tab 555886980 puis lecture ont retourne tab not ready (10 s). Pas de preuve etat fournisseur ni annulation; respecter le refus outil historique, ne pas reutiliser une autre voie de commande pour le contourner. L'autorisation operateur est acquise, pas la session ni la correspondance fournisseur. Recherche Gmail ciblee: quatre sujets de verification creation Oracle Cloud, aucune preuve de tenancy active dans les resultats; aucun connecteur OCI trouve. Ne pas provisionner sur la seule offre Always Free. Scanner non qualifie, pas de transfert vendeur. ANQA QA v3 conservee; une invocation canonique par date UTC, prochaine date 16/12 (03:00 Madagascar), aucune reexecution aujourd'hui. Production NO GO. Aucun changement runtime, deploiement, permissions, paiement, suppression B2 ou publication pendant cette reprise.

## 15 décembre 2026 — Correctif ANQA privé qualifié et activé

Ce checkpoint prévaut sur les lignes historiques ci-dessous pour le déploiement ANQA. Code e3a85a42481f91561f2b83ee8b70fb006f54f06d, branche qa/operational-diagnostics-20261215. [Linux CI 49519630174](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49519630174): 648/648 PASS, build/syntaxe/invariants PASS. [ANQA dry-run 49519630276](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49519630276): 13+3 tests PASS, compilation 14.20 KiB, SHA256 744515443b822d37ce51f304c00550fb41c3b3201cea72096f504cb74e0c7486. Le bundle dry-run et l'upload des six modules source ne sont pas le même artefact binaire.

Version QA privée 8a668820-767f-4d69-8ef8-5a8582d22847 activée sur le seul Worker academie-anqa-qa-verifier dans le périmètre QA privé précédemment autorisé. Déploiement 556071fa-898b-4ad9-a098-9f6a8bc0b43d relu 100 %, deux bindings Secrets Store et un Workflow inchangés, workers.dev=false, preview_urls=false, domaines et cron=0, zones du compte=0 au préflight. V2 46e03f95-ed71-4259-aa3d-38f4daabd354 préservée comme retour arrière. Pas de modification de secrets, permissions, abonnement, Candidate v3 ou Production. Aucun nouvel appel du Workflow: seulement les deux instances 14/12 et 15/12 complete. La version 3 n'a pas encore de résultat fournisseur; prochaine invocation canonique à partir du 16/12 00:00 UTC (03:00 Madagascar), une seule fois après préflight et absence de l'instance. Les nouvelles catégories sont non sensibles; ne pas confondre complete et ok=true.

D1 historique relue: Trading Malagasy pending, SELECT sans écriture. Candidate v3, Papi/BSC/scan et production automatique false. B2 cible exacte et fichier privé 0600 déjà relus, aucune annulation. Opera list_tabs a de nouveau expiré, Nanou Browser indisponible. Render/Railway inspectés sans service Académie scanner correspondant; aucune réutilisation d'autres projets. Option OCI A1 Always Free documentée dans SCANNER_FREE_TIER_FEASIBILITY.md: candidat à qualifier, non provisionné, non approuvé. Aucun hôte opérationnel validé. La qualification distante complète et la publication restent bloquées; Production NO GO.

## 15 décembre 2026 — Diagnostics opérationnels ANQA et rapprochement B2 (QA isolée)

Base documentaire 5ee72620c66f15e137ae16034fa056ebc106e1cd. Nouveau checkout propre séparé, branche qa/operational-diagnostics-20261215; aucun déplacement des anciennes branches ni travail local écrasé.

- Instance canonique UTC anqa-verify-20261215 réellement exécutée le 15/12 : complete, step_count=1, eventAccepted=true, stepCompleted=true, ok=false, signingSecretVerified=false, checkoutPerformed=false. Le défaut de rejet avant étape est levé; la cause du refus interne reste indéterminée. Ne pas rejouer ni redémarrer cette instance. Les deux bindings Secrets Store exacts de la version Worker 46e03f95-ed71-4259-aa3d-38f4daabd354 sont confirmés par métadonnées; pas de lecture des valeurs. La version de Workflow 5ca6890b-30ef-4c64-bc7c-1b816ca6691a est distincte de la version Worker.
- Correctif QA privé: diagnostic par liste fermée des échecs de binding, lecture/format de chacun des secrets, transport, catégories HTTP et réponse/reçu; aucun message brut, payload fournisseur ou secret. Le service-binding par défaut conserve son refus générique, les routes HTTP restent refusées, une seule requête GET fixe au maximum, zéro retry, règles de validation inchangées. Tests ciblés Vanessa 16/16 PASS sous Node 26.4.0, syntaxe et diff check PASS. Dry-run CI prévu sur cette branche, aucun déploiement ni nouvelle invocation.
- B2: les deux preuves locales sont distinctes. Premier essai cleanupConfirmed=true sans création; deuxième essai cleanupConfirmed=false, preuve SHA256 42dba214b76bdb27d074366c9c2b0a3fa9130c21ce1b4dd2a7614e22101da919. Le state privé du deuxième essai contient exactement un uploadId non vide associé à une clé synthétique, préexistence vérifiée, createAttempted=true, completed/completeAttempted=false, aucune version finale enregistrée, remoteD1Writes=0. Cible opérateur conservée séparément dans un fichier privé 0600 hors dépôt, sauvegarde relue; pas d'identifiants privés dans Git. Annulation distante toujours non confirmée, aucune nouvelle requête B2 ni contournement.
- HTTP Candidate depuis Vanessa: 403, server cloudflare, CF-Ray présent, Content-Type text/plain, pas de redirection ni cf-mitigated ni Via. API Access retourne 403 not_enabled. Ces observations ne prouvent pas la cause exacte du 403 ni l'isolation; ne modifier ni WAF ni droits sur cette base. Nanou Browser Agent: connection timed out; Mada Commander: un agent connecté. Identité réelle non prouvée.
- Scanner: dossiers PRIVATE_MEDIA_SCAN_GOVERNANCE_FR et SCANNER_GOVERNANCE_DECISIONS_DRAFT_FR existants, conserver la distinction technique/approbation. Aucun processeur opérationnel ni consentement final approuvé; pas de nouveau traitement vendeur. Trading Malagasy reste pending selon dernière preuve. Aucun paiement, publication, suppression, activation v4, merge ou changement production. Production NO GO.

## 15 décembre 2026 — Qualification du Worker compilé consolidé

**Qualification locale complète, aucune activation distante.** Source de qualification c327467771430c00872af20764b46364e24f8222, branche qa/download-revocation-race-20261215. Le code runtime n'a pas changé depuis le correctif téléchargement bef5c42db64f41e466e58f70874648038a20644a. Nouvel adaptateur de tests CI uniquement; aucun assouplissement des gates ni changement des workflows historiques.

- [Linux CI 49406974768](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49406974768) SUCCESS: 645/645, zéro fail/skip/cancel, build/syntaxe/migrations/invariants PASS.
- [Qualification compilée 49406974958](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49406974958) SUCCESS, job 152071651554: 13/13 bibliothèque/ebook, y compris contrôle de révocation après GET stockage; 8/8 Candidate auth/scope; 24/24 requêtes HTTP localhost sur D1 synthétique. Tous les steps terminés avec succès.
- Worker SHA256 80efd6bc837dc7ecbd0ee2bfd2193d787ed2b24ac78e070cf761ee1191c46f67. Artifact de revue 16816630730 (88 899 octets), digest SHA256 b9fd1eb8825a31aa8176a8f9a37195409d647d8490b6e73e5d890b0812a69c23, expiration 2026-12-16T22:18:41Z. Aucun upload média, aucune requête réelle Papi/B2, aucun déploiement. Ne pas refaire ces qualifications à code inchangé sauf nécessité d'un artefact expiré.
- Lecture Cloudflare à 22:15:21 UTC le 14/12 (01:15 Madagascar le 15/12): instance anqa-verify-20261214 seule, complete; Candidate v3, flags Papi/BSC et production auto false. Ne pas rejouer ANQA avant le 15/12 00:00 UTC. Opera Connector timeout 30 s; Desktop Commander Vanessa online, lecture CDP locale disponible mais aucun onglet Académie/Backblaze dans ce navigateur. Aucune preuve d'identité réelle supplémentaire; ne pas demander à nouveau le login déjà déclaré ni extraire les tokens. Aucun nouveau PUT/abort B2, aucune approbation gouvernance inventée.

La qualification technique consolidée est acquise. Les gates opérationnels distincts restent ANQA réelle, réconciliation B2 par interface opérateur autorisée, identité/fixtures et isolation distante, qualification du processeur/hôte scanner et gouvernance, puis parcours E2E. Production NO GO. Voir docs/FINAL_COMPILED_QUALIFICATION_FR.md.

## 15 décembre 2026 — Protection téléchargement lors d'une réversion concurrente

Le lifecycle SQLite existant couvre déjà dépôt, modération, scan synthétique, achat, commissions, retrait, téléchargement et réversion. Ne pas répéter son développement. Revue du handler download: entre le SELECT d'autorisation et le retour du GET stockage, une réversion pouvait devenir effective sans nouvelle vérification du droit. Correctif isolé bef5c42db64f41e466e58f70874648038a20644a, branche qa/download-revocation-race-20261215: SELECT d'entitlement supplémentaire avant réponse, comparaison métadonnées, annulation du flux en cas de refus/erreur. Aucune modification des permissions, des règles financières, de la migration ou de la configuration. Fenêtre résiduelle après la dernière lecture et bytes déjà transmis non révocables; pas de preuve d'isolation totale du stockage.

[CI Linux 49399673894](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49399673894), job 152045732206: **645/645 PASS**, 0 fail, skip ou cancel; syntaxe/build/invariants financiers PASS. Quatre réversions concurrentes (trois refund, un chargeback) testées par les vrais handlers dans SQLite synthétique avec lecture stockage retardée: 404 et flux annulé après commit de réversion, sans deuxième lecture fournisseur. Test unitaire additionnel de révocation, changement de métadonnées/clé et erreur D1. Aucune requête réelle au fournisseur/stockage. Les autres gates restent inchangés: ANQA v2 réelle à tester à la fenêtre UTC distincte, rapprochement B2 non prouvé, identité/fixtures, isolation réelle et gouvernance scanner. Ne pas activer ni publier sur le seul PASS local. Voir docs/DOWNLOAD_REVOCATION_RACE_QA_FR.md.

## 15 décembre 2026 — Isolation historique complémentaire et durcissement scanner (revue QA)

**Nouveaux résultats vérifiés, aucun déploiement ni activation.** La branche qa/scanner-transport-hardening-20261215 reprend les preuves ANQA v2 et des gardes historiques, puis le correctif scanner d187e409d2b77f1b8bdf47a3803836d618085dd1. [Linux CI 49398385925](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49398385925): 644/644 PASS, fail/skip/cancel 0; build, syntaxe et invariants PASS. Onze tests supplémentaires couvrent la validation stricte de la clé objet et des UUID, la fraîcheur, la taille de réponse claim, le refus des redirects, le callback lié au claim, l'absence de rejeu contradictoire et la non-exécution FFprobe sur les fichiers infectés. FFprobe 7.1.5 exécuté séparément dans un conteneur de test isolé sur une vidéo synthétique de 2 s: protocol_whitelist=file, codec_type=video et durée 2.000000, PASS. Aucun fichier vendeur, callback réel, moteur ClamAV relancé ou scanner opérationnel.

D1 Candidate créée 12/12 à 10:40:52.459 UTC. Les cinq pages lues de la Preview historique couvrent chronologiquement les 45 déploiements depuis cette création (31 success) et cinq entrées antérieures: zéro binding vers D1 Candidate; seule D1 historique déclarée sur les 45. Gardes des quatre Candidate: [CI 49395766225](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49395766225), 320 refus hors origine, 32 refus routes fermées, zéro accès D1/provider sur ces refus. Ne pas marquer writerIsolationVerified=true: accès administratifs, requêtes en vol, intégrité du bundle déployé et réconciliation B2 restent distincts. Ancienne preuve B2 locale relue sur Vanessa, cleanupConfirmed=false, cleanup-reconciliation.json absent; aucune répétition upload/abort. Respecter la réconciliation opérateur autorisée, sans contournement.

ANQA v2 46e03f95-ed71-4259-aa3d-38f4daabd354 reste déployée 100 % (c8ccfa3d-6efa-423b-96a0-30e94e09805e), deux secrets actifs, aucun ingress public. Horloge Cloudflare encore 14/12 UTC au contrôle: ne pas rejouer anqa-verify-20261214. Prochaine instance canonique distincte à partir du 15/12 00:00 UTC, 03:00 Madagascar; GET réel toujours non prouvé. Ne pas assimiler le statut complete à un PASS ni un GET au webhook. Candidate v3 et Preview historique inchangées. Production NO GO; identité de fixture, rapprochement B2, revue de gouvernance/hôte scanner et parcours E2E restent nécessaires.

## 15 décembre 2026 — Activation QA autorisée et contrôle REST
Le titulaire a autorisé le déploiement QA privé. Worker academie-anqa-qa-verifier créé sans déploiement, subdomain et previews désactivés. Version 1 037a8c7e-302e-467e-b623-908a19d61869, déploiement 9edd39e8-c470-42d6-955a-059b3e30c3ff, 100 %, six modules exacts de 16eb7d8915e5e8295fcacafe7c168bd34f2d87f9; deux bindings Secrets Store et un Workflow relus. Zéro zone/route/domaine/cron/référence entrante constaté, aucun service existant modifié. Workflow d9095900-3dbe-4ec9-8092-c67a19fca3c7 sans schedule. Requête versions avant création: HTTP 404 attendu pour Worker inexistant; résolu par création privée de l'enveloppe Worker. API subscriptions: 403, aucun changement d'abonnement ni promesse de facturation nulle vérifiée.
Instance unique anqa-verify-20261214 (UTC) créée par API: status complete, ok=false, step_count=0, checkoutPerformed=false. Aucun GET Papi démontré; ne pas interpréter comme clé invalide ni succès de vérification. Métadonnée params relue: chaîne JSON exacte {"purpose":"verify-anqa-sandbox"}, sans schedule. La chaîne était rejetée par le garde exigeant un objet; hypothèse principale, type runtime non exposé. Correctif étroit: accepter uniquement la chaîne canonique ou l'objet exact et retourner deux booléens de diagnostic sur refus (eventAccepted, stepCompleted). Tests sur payload REST synthétique; ne pas redémarrer/rejouer l'instance du jour. Conserver preuve du refus, utiliser la prochaine instance UTC canonique autorisée après CI/déploiement du correctif. Aucune modification des flags Candidate v3, aucun checkout, scan vendeur ou production.

## 14 décembre 2026 — Secrets ANQA provisionnés (branche QA privée)

**Nouvelle preuve, remplace l'ancien gate « coffre local / saisie manquante »**: GET Secrets Store compte academie-secure-store, total 2, ANQA_API_KEY et ANQA_SIGNING_SECRET tous deux active et scope workers. Aucune valeur lue. Ne plus demander une saisie Termux ni renouveler sur cette seule base. Le Worker QA n'existe pas encore. La variante Workflow, commit 18fbbfecf59e445d7c3a5feae330f8d50615cfa9, prépare une invocation par l'API Cloudflare authentifiée, sans ingress HTTP, sans cron et sans mutation. Voir docs/ANQA_MANAGED_SECRET_REVIEW_FR.md. L'approbation, la compilation et le GET réel via bindings restent distincts; signature webhook non prouvée.

D1 Candidate relue: quick_check ok, FK 0, migrations 24, users 2, produits 0, médias 0. Candidate v3, PAPI_SANDBOX_ONLY=false, BSC_CHECKOUT_ENABLED=false, autos production false. Les gates B2, identité, isolation des écrivains et scanner/gouvernance restent tels que décrits ci-dessous. Aucune activation, paiement ni publication.

## 14 décembre 2026 — Synthèse actuelle avant activation v4

**Cette synthèse prévaut sur les états historiques ci-dessous.** PR #170 reste draft, non fusionnée, HEAD 98f0eba19f2425710aa9ed00f7df39323464a138. Version QA consolidée de référence (code et tests) 4409089e46bf8c06a2fd5089971f9ec8b0451c27. [CI 620/620 PASS](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/49289213308), build/invariants/syntaxe PASS. Worker compilé et tests Chromium des commits parents qualifiés sur les mêmes sources runtime, pas sur un déploiement distant v4.

- **D1 backup/restauration déjà qualifiés**: export privé de 58 247 octets, SHA256 f24fb81ab15f613b30b807bb7c9d2eb3645d155c8396b2e03c38c0c6db4fa8ce, restauration isolée vérifiée le 14/12. Ne pas répéter le diagnostic historique « aucun export restauré ». Nouveau SELECT distant: quick_check ok, FK 0, 0 produit, 0 média, 0 transfert. Deux membres dont le système; un seul auth_subject numérique et un seul code de parrainage. Ne pas exposer les valeurs des sujets ou codes.
- **B2 transport déjà qualifié** avec clé Candidate limitée (multipart, reprise, SHA-256, lecture partielle, suppression version précise). Qualification applicative hybride v4 encore incomplète: un PDF synthétique initialisé HTTP 200, PUT 8 Mio timeout, annulation non confirmée. Ne pas rejouer l'upload ni contourner le refus de la commande de nettoyage. Réconcilier seulement l'objet exact identifié via l'interface opérateur autorisée. Aucun droit supplémentaire.
- **ClamAV moteur réel sur fixtures de développement**: run 49269193826 SUCCESS (1.5.5, clean/EICAR, signatures 28211). Optimisation et durcissement média repris dans la branche consolidée. Ce PASS ne qualifie pas le traitement opérationnel des médias vendeurs.
- **Préflight v4 sur configuration réelle**: [checkpoint 7699577752](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/pull/170#issuecomment-7699577752). 18 variables (15 publiques, 3 secret_text), plans média et Papi exclusifs, rollback logique exact, aucune activation ni restauration cloud réelle. Origin canonique v3 HTTP 200, quatre URLs directes HTTP 503. L'isolation complète des écrivains reste à prouver.
- **Google**: inscription historique d'un membre Candidate réelle. L'opérateur déclare avoir terminé la connexion dans Chrome au compte souhaité. Le navigateur MCP distinct affiche encore NON CONNECTÉ. Le schéma users ne conserve ni email ni horodatage de dernière connexion; audit_log vide au contrôle. Le code rbac stocke identity.sub (pas une chaîne préfixée google:). Un compte présent ne suffit donc pas à confirmer l'identité email ou une session active. Ne pas demander de répéter le login déjà réussi; confirmer seulement un indice non secret de l'espace authentifié, ou une session réellement accessible avec autorisation. Aucune extraction de token/cookie, modification de rôle ou fabrication d'achat.
- **Papi**: GET historique ANQA-02 reçu test déjà qualifié; signature réelle du webhook et disponibilité des secrets dans une session Lea restent distinctes. Dernier statut local connu inactive_or_local_session_error. Aucun nouveau checkout ni renouvellement de clé sur cette seule base.
- **Production NO GO**: conserver Candidate v3 active, routes média/scan/paiements fermées, Preview historique intacte. Trading Malagasy reste pending. Ne pas publier, scanner un PDF vendeur, fusionner ni déployer en production avant les gates. La déclaration de connexion ne vaut pas validation de ces opérations.

Les entrées suivantes conservent l'historique; leurs anciens états « non qualifié » ne remplacent pas les preuves plus récentes ci-dessus.

## 14 décembre 2026 — Coffre ANQA et suivi multipart

Le coffre a été ouvert sur Vanessa. Agent Lea signale l’absence de l’entrée ANQA_API_KEY. Le contrôle s’arrête avant ANQA_SIGNING_SECRET. La boutique Sandbox affiche la clé ANQA-02 et le secret de signature actifs, sans preuve de disponibilité des valeurs dans le coffre. Assistant local anqa-setup installé en mode 0700, empreinte vérifiée, cinq scénarios simulés réussis. Aucun nouveau paiement ni renouvellement.

B2 Candidate, autorisation vérifiée et initialisation multipart HTTP 200. Aucune réponse confirmée pour la première partie ni pour l’annulation. Le code 200 enregistré appartient à l’initialisation. Aucun assemblage lancé. Aucune nouvelle preuve de téléchargement par plages.

## 14 décembre 2026 — Vérification du schéma restauré

Le contrôle hors ligne acceptait une colonne supplémentaire. Il compare maintenant le SQL des objets applicatifs avec les 24 migrations. Les tests rejettent aussi le remplacement du trigger d’immutabilité du journal par un trigger inactif portant le même nom. 141 tests ciblés réussis sous Node 24 sur données synthétiques. Aucun export distant restauré. La session éphémère ANQA-02 est terminée. La lecture précédente reste acquise, sans preuve de conservation dans le coffre ni de signature.

## 13 décembre 2026 — Lecture API ANQA réelle

Le GET authentifié sur le reçu manuel ANQA-20261213-01 a renvoyé HTTP 200 sur Vanessa. Le lien standard porte le chemin /anqa/payments/ en minuscules. Deux tests échouaient avant correction. Le validateur accepte les deux graphies exactes ANQA et anqa pour les liens standard et conserve les contrôles du domaine et du chemin. Les 141 tests ciblés passent sous Node 24. La relecture réelle avec le validateur corrigé confirme le mode test, la référence, le statut payé, MVOLA et 10 000 MGA. Aucune création de paiement. La signature, le stockage permanent et le parcours API v4 restent à vérifier.

## 13 décembre 2026 — Reçu manuel ANQA et restauration avant v4

Le contrôle du reçu historique rejetait le format observé /ANQA/payments/c/<uuid-v4>. La correction est limitée au GET de preuve, sans modifier les règles des liens de checkout. Le contrat du fournisseur couvre les liens manuels (https://docs.papi.mg/docs/api/get-payment-link-status/). Le contrôle sans secrets sur Vanessa sort avec le code 1. Aucun POST fournisseur. Les 141 tests ciblés sous Node 24 passent sur données synthétiques.

Lecture D1 Candidate v3, quick check ok et aucune violation FK. Inventaire de 30 tables, 39 index nommés et 59 triggers. Les seules tables non vides sont d1_migrations (24), users (2 dont le compte de compensation), referral_codes (1), wallet_accounts (1) et seller_storage_policy_settings (1). Aucun média référencé, aucune table nommée coupon. Ces effectifs ne prouvent ni une identité Google de test ni la restauration d'un export distant.

B2 direct depuis Vanessa, hors routes v4. Autorisation limitée vérifiée, deux PUT, reprise et finalisation HTTP 200, lecture anonyme refusée (401), lecture signée HTTP 200 mais flux interrompu avant preuve SHA-256. Deux suppressions de versions synthétiques vérifiées. Le premier essai s'est terminé sur un 403 sans preuve complète du nettoyage. Préserver la restriction des droits. Une tentative de lecture par plages reste sans preuve de finalisation. Contrôler les uploads incomplets côté opérateur. Le test PNG privé de 68 octets a abouti, accès anonyme 401, GET signé 200, SHA-256 identique 431ced6916a2a21a156e38701afe55bbd7f88969fbbfc56d7fe099d47f265460 et suppression de cette version confirmée.

Preview historique, Trading Malagasy reste pending, consentement draft-2 actif et aucun job. Readiness authentifiée HTTP 200, 13 contrôles manquants sur 25. Aucune transmission du PDF vendeur.

## 13 décembre 2026 — Qualification v4: lecture privée et preuve ANQA avant POST

Source de départ b3048e97, PR #170 draft; Vanessa, modifications limitées au chantier QA. Ajout de la lecture de fixture PDF/PNG en mode candidate-media-qa-v4 uniquement: UUID exact, propriétaire authentifié, produit synthétique pending, consentement courant non révoqué, clé B2 exacte, MIME/taille contrôlés, réponse attachment/no-store. Test de relecture SHA-256, accès anonyme/tiers refusés, longueur incohérente et corps tronqué refusés; aucune attestation ni publication.

ANQA: lecture GET de la référence Sandbox historique ANQA-20261213-01 avant tout POST de création. Vérifie boutique, mode test, montant, devise et statut; n'importe ni ne règle cet ancien reçu. Script scripts/verify-anqa-credentials.mjs: contrôle local sans secret affiché; format de signature distinct de preuve réelle du webhook. Résultat Vanessa: 28/28 PASS (candidate-workspace-auth, candidate-storage-mode, papi-shared), 0 fail/skip/cancel. Fournisseurs simulés dans les tests. Préflight réel sans credentials: exit 1, aucun checkout.

D1 Candidate relu à distance: 24 migrations, quick_check=ok, foreign_key_check=0, bookmark Time Travel disponible. Ce n'est pas une restauration complète. Coffre Agent Lea présent mais déverrouillage TTY requis; aucune clé d'une autre boutique acceptée. Les UUID de fixtures distantes, le test B2 réel, la qualification scanner, le checkout/callback réel et la restauration isolée restent à qualifier avant lancement. Profil v3 et Preview historique inchangés; aucune activation, aucun paiement live ni PDF vendeur transféré.

## 13 décembre 2026 — Reçu ANQA et couverture privée

Le tableau de bord Papi, rubrique Paiements test, confirme pour le lien personnalisé ANQA-20261213-01 un paiement simulé MVola de 10 000 MGA, sans frais client, avec 380 MGA de frais boutique et 9 620 MGA reçus. Ce lien manuel ne prouve pas le checkout API. Sur SQLite, le rejeu du webhook conserve une seule commission et deux écritures équilibrées sur la base avant frais. La couverture PNG synthétique reprend après un bloc, reste pending et bloque une seconde couverture. Les 92 tests ciblés Candidate et Papi passent sous Node 24. La suite Candidate et Papi sur Vanessa passe les 103 tests sous Node 26. Aucun déploiement.

## 13 décembre 2026 — Qualification isolée des API Candidate v4

Deux profils optionnels, jamais combinés, sont testés sur SQLite avec données synthétiques. Le profil média vérifie le propriétaire, la reprise après un premier bloc, le rejet d’un bloc modifié avant écriture, le rejeu sans seconde écriture et la finalisation privée en attente. Le profil ANQA limite le checkout à un acheteur, un produit et MVola. Il vérifie le callback signé, le doublon et le statut. Les appels réseau B2, Google et Papi sont simulés. Les tests ciblés passent sous Node 24 (138) et sur Vanessa (36).

Le contrôle authentifié du scanner historique répond HTTP 200, avec 13 conditions non satisfaites sur 25 concernant les validations, leurs justificatifs et l’activation. Le profil actif reste candidate-storage-v3. La D1 Candidate a 24 migrations et aucun produit au contrôle. Les secrets Papi dédiés sont absents de Pages Preview. Aucun déploiement, média vendeur ou paiement réel dans cette étape.

## 13 décembre 2026 — Consentement pendant un scan privé

Une révocation après réservation laissait le callback synthétique enregistrer un résultat (200). La réservation contrôle maintenant aussi le propriétaire actuel. Le callback vérifie le consentement actif, le propriétaire, les versions et les deux empreintes à la lecture puis dans les deux écritures du lot D1. La suite SQLite couvre également la révocation entre lecture et écriture. Les tests hors ligne sous Node 24 ont réussi (134/134).

La vérification en lecture seule sur Preview confirme une preuve individuelle conforme aux textes provisoires draft-2. Aucun envoi du contenu vendeur. La configuration Preview conserve le scan désactivé. Cette preuve de consentement ne valide pas le prestataire ou les transferts.

## 13 décembre 2026 — Rapprochement Papi et qualification hors production

Checkout hébergé vérifié en Sandbox avec un refus, un succès et un lien à usage unique épuisé. Le détail marchand rapproche brut, commission prestataire et net. Cette preuve ne couvre pas la livraison du webhook à Candidate.

Le correctif 9838733 refuse de convertir un frais absent ou invalide en zéro. Le statut et la reprise restent en attente et une divergence de frais entre notification signée et relecture bloque la comptabilisation. Les tests SQLite confirment le maintien du verrou sur le contenu et le registre. Tests isolés Node 24 réussis (107/107, dont le cycle SQLite), sous-ensemble Vanessa Node 26 réussi (106/106), build statique réussi.

Le contrat ANQA est testé hors ligne. Aucun changement du profil actif v3 ou des routes. Préflight local du scanner insuffisant pour la mémoire, le disque et la fraîcheur des signatures. Contrôle B2 en lecture seule réussi séparément sans accès au contenu vendeur. Validation du processeur et consentement du fichier toujours requis.

## 13 décembre 2026 — Preview Candidate v3 déployée

Le SHA 1678ec058c271582e4cc089a854b43a0c8d5ce5e a passé les six workflows GitHub (push et PR), dont 574 tests Linux sans échec ni exclusion, 24 contrôles du Worker compilé sur D1 locale, 4 tests auth du bundle, QA navigateur et restauration synthétique. Vanessa a confirmé RECHECK_OK puis APPLY_READBACK_OK. Configuration Preview relue sans valeur secrète, D1 Candidate dédiée, modes automatiques désactivés, aucun déploiement Production.

Déploiement manuel 0a1f5fa4-ecff-4f63-85f5-196c11dcb3f4 du même SHA, cinq étapes réussies, alias https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev. Huit requêtes de contrôle réussies. Health indique storageProvider=b2, Turnstile configuré et paiements désactivés. Identifiants publics Google et Turnstile identiques et bouton Google visible. Les accès anonymes me et achats retournent 401. Modération et statut Papi retournent 503 comme prévu. Pas de nouvelle session Google authentifiée démontrée. D1 Candidate contient 24 migrations, aucun produit ni média ni tentative Papi.

Test opérateur sur B2 Candidate, hors routes Pages et sans PDF vendeur. Objet synthétique de 5 242 887 octets envoyé en deux parties avec reprise par un nouveau client et manifeste sérialisé. HEAD anonyme 401. GET authentifié et SHA-256 identique 7b7c1a32f8d553545fc4d5e68f37e7d26b96f710e693a5514bb8c1d87b948338. Suppression ciblée de la seule version de test via une copie locale de l'adaptateur avec versionId, HTTP 204 et identifiant de version confirmé. Le GET après suppression a donné 403 AccessDenied, comme sur une clé inexistante testée séparément. Aucun droit de liste ajouté. La reprise testée ne simule pas une panne réseau physique. Les routes média de v3 restent fermées.

---

## 13 décembre 2026 — préflight réel Candidate B2 réussi

Sur af78f7b, le contrôle local autorisé --check a confirmé le scope B2 et la configuration Cloudflare Preview v2 (PREFLIGHT_OK). Aucun objet consulté. Profil candidat v3 préparé pour revue CI, profil v2 conservé dans candidate-hosting/wrangler.workspace-v2.toml. Tests Candidate et installateur 38/38, simulation de staging 79 fichiers, aucun envoi. La promotion du fichier ne prouve pas une installation distante. Paiements, scanner et routes média restent fermés.

## 13 décembre 2026 — contrôle de pré-lancement Candidate

- Base PR #170 2b419aa1, quatre workflows réussis. Alias Pages servi par 7ff72a55, v2, déploiements automatiques désactivés. D1 Candidate seule, 24 migrations jusqu'à 0024_seller_workspace.sql, zéro produit, média ou tentative Papi. HTTP GET /, health, config et products 200, me anonyme 401, modération 503 (hors liste Candidate).
- Installation B2 bloquée avant requête faute de token local Cloudflare sur Vanessa. Référence v3 validée hors ligne. Ajout du contrôle de la racine, commande, sortie de build et compatibilité du runtime avant PATCH et à la relecture. Test négatif reproduit avant correction. Installateur et cycle marketplace 10/10 sur Node 24 et Termux Node 26. Récupération SQLite vérifiée sur données synthétiques avec intégrité, clés étrangères, équilibre et comparaison des tables financières. Aucun exercice de restauration D1 distante.
- Environ 787 Mio de RAM disponible au relevé. Aucun traitement vendeur. Conserver le refus par défaut en attendant qualification processeur, notice, transfert, rétention et consentement individuel. Aucun déploiement manuel, paiement ou changement de rôle.

---

## Checkpoint — B2 Candidate qualifiee et installateur securise prepare, 12 decembre 2026

- La cle Candidate existe, mode local 0600, et sa portee exacte a ete reverifiee **par le script officiel du projet** (checkout propre c4f716c8): bucket/ID, products/, readFiles/writeFiles/deleteFiles, endpoint us-east-005; scopeVerified=true, aucun objet accede. Tests de scope, mode v2/v3 et auth sur ce SHA: **24/24 PASS**.
- Nouveau scripts/install-candidate-b2-bindings.mjs et tests associes: **8/8 PASS**. Mode --check en lecture seule, --apply refuse un profil autre que v3 strictement approuve, une mauvaise DB, les autos, les flags/bindings supplementaires et une portee B2 incorrecte; PATCH limite aux cinq variables Preview et relecture de la configuration, aucune relance automatique si resultat inconnu. Aucun secret imprime; aucun deploiement effectue. Tests de PATCH synthetiques, pas une preuve d'installation distante.
- Preflight reel sur Vanessa: **CLOUDFLARE_CREDENTIALS_UNAVAILABLE**. Le connecteur Cloudflare lit le projet, mais l'appareil qui conserve la cle B2 ne dispose pas d'un token API local ni d'une session Wrangler verifiee. Ne pas copier de secrets dans les outils de conversation, CI ou Git. Etablir un canal d'authentification local autorise, verifier --check, puis aligner le profil v3 et la configuration Preview avant deploiement explicitement controle. Le profil deployable reste v2; conserver Google/Turnstile.
- Google: inscription D1 reelle deja verifiee. Papi: session navigateur encore sur page de connexion marchand, aucun credential sandbox verifie. Scanner: tests ClamAV synthetiques historiques PASS; inspection actuelle de Vanessa, 835 MiB de RAM disponible et 5891 MiB temporaires, ClamAV 1.5.5, sous les budgets conservateurs du projet. Ne pas lancer de scan lourd ni traiter de media vendeur; processeur distinct compatible et revue de gouvernance restent necessaires. Aucun paiement, upload, scan prive, merge, modification de role ou production.

---

## Checkpoint — inscription Google Candidate verifiee en D1, 12 decembre 2026

- **Nouveau fait apres les checkpoints historiques** : lecture SELECT seule de la D1 Candidate `d2f844d4-d5dd-46d0-a985-d0d31efeeb13` : **2 utilisateurs**, dont **1 compte systeme** et **1 compte reel de role member** cree le `2026-12-12 16:49:51` (horodatage D1), plus **1 code de parrainage** associe au membre reel. Les checkpoints ci-dessous mentionnant 0 utilisateur reel decrivent un etat anterieur, maintenant depasse. Aucune adresse, nom, identifiant Google ni jeton lus ou publies.
- **Preuve fonctionnelle de l'inscription** : `functions/_shared/rbac.js` n'autorise en mode Candidate la creation d'un compte que lors de `GET /api/me` avec jeton Google valide et verification Turnstile action `login`. `functions/api/me.js` cree ensuite le code de parrainage. L'enregistrement D1 est donc coherent avec un premier login Google/Turnstile reussi; la session navigateur actuelle de l'utilisateur n'a **pas** ete inspectee. La session Chromium isolee de l'agent reste `NON CONNECTE`, ce qui ne contredit pas la creation du compte dans un autre navigateur. Ne pas refaire la demande de login sans diagnostic nouveau.
- **Verification acces anonyme Candidate** depuis Desktop Commander Vanessa : `/api/health` 200, `/api/config` 200, `/api/products` 200, `/api/me` 401 et `/api/papi/status` 503. Pas d'appel authentifie avec les donnees de l'utilisateur; aucune simulation de session.
- **QA** : tests locaux ciblant Google auth + UI, B2 Candidate, Papi shared + webhook, readiness scanner : **56/56 PASS**, 0 fail/skipped/cancelled, sur checkout QA anterieur `d6d03b2` (ne pas attribuer ces tests au HEAD distant). Dernier HEAD verifie avant ce checkpoint `183429707f81b405662ba34b65fe4283a69f0cd3` : workflows GitHub Linux, Browser, Devcontainer, Operations Agent **4/4 success**. Deux worktrees Vanessa inspectes **clean**, commissions et PR maintenus distincts.
- **Gates inchanges** : Candidate reste `candidate-workspace-v2`, Google ID et secret Turnstile presentes, mais **aucune cle B2 Candidate** ni credentials Papi sandbox configures, `PRIVATE_MEDIA_SCAN_ENABLED=false`, `PAPI_SANDBOX_ONLY=false`. D1 Candidate conserve 0 produit, 0 achat, 0 tentative Papi, 0 job scan. Scanner reel et conformite encore non approuves. L'utilisateur indique ne pas avoir termine les connexions B2 et Papi; ne pas inventer d'autorisation, de cle ou de transaction.
- **Securite et suite** : aucune modification des donnees D1, secret, B2, paiement, scanner, role, Production ou merge. Poursuivre la qualification du scope B2 Candidate et les acces fournisseur Papi dans leurs canaux officiels, puis revue juridique et consentement du scanner. L'inscription Google D1 est **verifiee**; une session active dans le navigateur de l'utilisateur reste **non observable** via le navigateur isole.

---

## Checkpoint — feedback login v2 livré, qualification stockage préparée, 12 décembre 2026

- Source 7ff72a5, CI 7/7 success, Linux 564/564, auth bundle 4/4, Worker 24/24, artifact 16618171809. 67/67 ciblés locaux. Déploiement Preview 35dd62ee-c6c0-4924-99ad-a1b237c02bd1 success, v2 et DB candidate inchangées, un secret Turnstile; [alias](https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev/).
- Smoke curl 14/14, HTML feedback login et version asset confirmés, routes anonymes 401 et interdites 503, ancien stable health 200. Dernière D1: 0 membre hors système, 0 referral/produit/achat/média, aucune écriture. Connexion Google réelle toujours non confirmée; opérateur doit terminer challenge sur alias exact.
- B2 candidate privée vérifiée, zéro clé, scope verifier et mode v3 préparés mais non activés. Aucun stockage ajouté au profil v2, token Cloudflare local absent. Canal de secrets sécurisé et scope réel requis avant v3. Aucune activation médias/scan/paiements/production.
- [Preuves](docs/CANDIDATE_STORAGE_QUALIFICATION_FR.md). Ne pas recréer ressources, pas de faux compte/rôle, pas d'upload lourd.

---

## Checkpoint — diagnostic login et qualification B2 v3 préparée, 12 décembre 2026

- D1 candidate relue après déclaration utilisateur: toujours 1 user système, 0 referral/achat/produit/draft, FK 0, aucune écriture. Opera candidate tab 555880668 indique NON CONNECTÉ et bouton Google; pas de cause provider précise. Feedback login persistant ajouté, validation de réponse et attente SDK bornée, gates inchangées. Login réel encore non confirmé.
- Vanessa répond; deux fichiers B2 non suivis précédents retrouvés; erreur device précédente comportait un ID mal saisi. B2 candidate allPrivate/SSE-B2 relue, zéro clé candidate; préflight B2_CREDENTIALS_UNAVAILABLE, aucune requête objet. Token Cloudflare local absent.
- Vérificateur Native v4 exact bucket/ID/préfixe/endpoint et capabilities minimales, mode candidate-storage-v3 non activé (métadonnées seulement, aucun accès objet ni scan/paiement, refuse héritage). Profil déployable toujours v2. Tests finaux 67/67, build/syntaxe/diff PASS; CI nouveau à vérifier.
- [Preuves et suite](docs/CANDIDATE_STORAGE_QUALIFICATION_FR.md). Relire CI, déployer Preview v2 feedback uniquement si validé. Login opérateur, canal sécurisé B2 puis scope réel et profil v3; autres gates scanner/Papi/production fermées. Pas d'upload lourd ni paiement.

---

## Checkpoint — OAuth candidate v2 déployée, 12 décembre 2026

- Source 972c8ea, CI 7/7 success, Linux 551/551 (48975280834), auth bundle 3/3, Worker 24/24 (48975276204), artifact 16617650390. Ancien blocage readiness traité et nouvelle exécution réussie.
- Export OAuth fourni par utilisateur vérifié (client Web dédié/projet/origine exacte); seul ID public utilisé. Config candidate v2 alignée, secret Turnstile conservé. Déploiement Preview be6b3056-7899-4e18-a2f6-6e3a79bff47e success. [Alias v2](https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev/).
- Smoke 20/20: health/config/catalogue et HTML 200, compte privé anonyme 401, routes hors scope/hash 503, stable historique 200. DB candidate + Turnstile configured, storage/scan non configurés, paiements disabled. D1 candidate après smoke: 24 migrations, 1 user système, 0 produit/achat/média/brouillon/reçu. Ancien D1/Production intacts.
- Login Google et Turnstile réels encore NON testés; utilisateur doit se connecter sur alias exact. Workspace métadonnées activé, éligibilité inchangée. B2 clé/canal et phase média, scanner, Papi sandbox, conformité et production restent fermés. Aucun upload, scan réel, paiement, abonnement ni changement production.
- [Preuves et séquence](docs/CANDIDATE_OAUTH_ACTIVATION_FR.md).

---

## Checkpoint — client OAuth reçu et profil v2 préparé, 12 décembre 2026

- Départ fa5bbac: CI 5 success, QA compilée 48974414437 failure job 150632386336 à readiness après build success; logs modules SQL/cache home et reload. Harness isolé runtime/home/tmp/state et diagnostic HTTP; checks 24 conservés et auth test bundle exact ajouté. Cause précise des probes précédents inconnue, nouveau CI à vérifier.
- JSON OAuth téléchargé par utilisateur identifié localement dans Downloads, client Web dédié academie-numerique-2026 et origine candidate exacte; seuls champs publics extraits, aucun secret copié. Profil candidat v2 et audience exacte, Turnstile dédiée déjà installée; autres flags false. Mode authentifié pas encore déployé.
- UI métadonnées évite routes/actions financières et fichiers indisponibles, garde owner/token sur réponses. Tests 79/79 backend + 28/28 UI locaux, 0 fail/skipped; aucun transfert réel.
- [Preuves et séquence activation](docs/CANDIDATE_OAUTH_ACTIVATION_FR.md). Relire CI du nouveau SHA avant alignement config publique et un Preview contrôlé. B2/scanner/paiements/Production fermés. Login réel utilisateur à vérifier.

---

## Checkpoint — transport B2 durci et projet OAuth identifié, 12 décembre 2026

- Base 65f0161 CI 7/7 success; Linux 544/544, Worker local 24/24, artifact 16614233221. Candidate déployée bf68867 health curl 200 (DB configurée, storage/Turnstile non configurés dans le déploiement, paiement fermé). Config projet v1 avec secret Turnstile préparé, aucun client Google, autos désactivés.
- Opera projet academie-numerique-2026 confirmé dans URL Clients, lecture explicitement bloquée par le connecteur. Ne pas contourner. Opérateur doit créer client Web dédié, origine exacte et ID public seulement; pas de client secret. Aucun changement Google.
- B2 candidate relue: allPrivate SSE-B2, ID 48122637d0a36b9ead230917, 0 clé candidate, 4 clés historiques. Transport S3 refuse redirects et texte d'erreur brut, ne bascule pas vers R2 si config B2 partielle; health rapporte adaptateur sélectionné. Tests régression 101/101, puis B2+health finaux 27/27, build/diff/syntaxe PASS. CI nouveau à relire. Aucun upload ou mutation B2.
- [Preuves et suite](docs/CANDIDATE_B2_TRANSPORT_FR.md). Auth v2 non activée, ne pas redéployer v1 avec secrets auth, B2 phase média et canal sécurisé restent à préparer. Scanner/Papi/production restent fermés.

---

## Checkpoint — Turnstile dédié provisionné et auth v2 préparée, 12 décembre 2026

- Départ 199991c, CI 5/5 success, Vanessa Online, repo propre. Pages candidate/D1/B2 existants à conserver.
- Widget Turnstile dédié créé, mode managed, hostname alias candidate exact, sitekey publique 0x4AAAAAAGsKBuJFlV-hr3Fb, 2 widgets compte. Secret installé directement en secret_text dans config Preview du nouveau projet via API Cloudflare sans valeur divulguée. Relecture conforme, ancien widget/ressources intacts, autos désactivés. Déploiement anonyme 35aa692a reste success sans secret; aucun nouveau deploy.
- Code mode candidate-workspace-v2: client Google distinct, widget exact, garde routes métadonnées, inscription seulement GET /api/me avec JWT/Turnstile valide, hostname strict, pas de création via route privée, rôles/éligibilité D1. UI bloque dépôt/fichiers; brouillon/notifications sous droits. Profil reste v1 inactif pour auth, ne pas le redéployer avec nouveaux secrets. 72/72 ciblés SQLite/VM/auth et build/syntaxe/diff PASS; CI nouveau à relire.
- BLOCKED activation Google: Opera clients ouvert, navigation/read timeout 10 s puis connecteur 30 s. Aucun nouveau client Google vérifié. Créer/valider client Web dédié dans projet Google approprié, origine exacte, ID public seulement; ensuite profil v2, CI, Preview et login utilisateur. Aucun secret à demander. B2/scanner/Papi restent séparés.
- [Preuves et procédure](docs/CANDIDATE_AUTHENTICATION_FR.md). Pas de scan, upload lourd, paiement ou production.

---

## Checkpoint — candidate isolée déployée en lecture seule, 12 décembre 2026

- Source bf68867, CI 6/6 success, Linux 541/541 (48967277880), Worker 24/24 et staging 78 fichiers (48967273641), artifact 16613901598. Projet Pages candidat dédié même repo, autos production=false/preview=none, DB Preview candidate, aucun secret/service/AI/R2/DB Production.
- Déploiement Preview ad_hoc 35aa692a-80f5-4fcf-a849-0f4832e049c4, deploy success, uses_functions=true. Alias [candidate isolée](https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev/). Root/health/config/catalogue 200; smoke curl 13/13, routes compte/écriture/admin/scan/paiement/wallet et hash API 503 attendus. D1 configured, storage/Turnstile/scan non configurés, paiements disabled. Premier urllib 403 HTML, curl PASS; cause exacte 403 non établie.
- D1 candidate relue après smoke: 24 migrations, 1 user système, 0 produit/média/achat/brouillon/reçu. D1 historique toujours pending=1/rejected=1, stable e14967a3 et ancien Production da1f1528 inchangés. Aucun upload, scan réel ou paiement.
- [Preuves](docs/DEDICATED_CANDIDATE_HOSTING_FR.md). Isolation runtime anonyme vérifiée. Prochain chantier auth Google origine exacte + widget Turnstile dédié, puis seller workspace après revue; clé B2 dédiée via canal secret sécurisé, scan et Papi gates. Ne pas recréer ressources, ne pas activer Production.

---

## Checkpoint — hébergement candidate dédié, 12 décembre 2026

- Autorisation utilisateur reçue. ee6a735 CI 6/6 success. Nouveau projet Pages academie-numerique-candidate créé et relu, même repo GitHub, root candidate-hosting, production_auto=false, preview setting none, Preview DB d2f844d4-d5dd-46d0-a985-d0d31efeeb13, aucun secret/DB Production. D1 24 migrations, 0 produit/média/achat, 1 user système. Ancien projet et Production inchangés.
- Profil dédié et build par blobs Git exacts, middleware lecture seule (health/config/catalogue), refuse auth/écritures/scanner/paiements et credentials hérités, refuse mode absent sur le domaine candidate. Root legacy intact. 27/27 tests ciblés, syntaxe/diff PASS. CI compile désormais le staging dédié; verdict CI et déploiement à relire.
- [Preuves et contrat](docs/DEDICATED_CANDIDATE_HOSTING_FR.md). Ne pas recréer ressources. Nouveau projet sans release vérifiée; déployer Preview uniquement après revue CI, vérifier alias/bindings. Auth OAuth/Turnstile et clé B2 dédiée restent à établir. Aucun upload lourd, paiement, scan réel ou production.

---

## Checkpoint — garde runtime candidate et transfert sécurisé, 12 décembre 2026

- Vanessa répond, GitHub CLI authentifié, repo initial 539f852 clean. Six noms de secrets GitHub existants, aucun token Cloudflare. Wrangler 4.171.0 déjà en cache mais exit 1 Unsupported platform: android arm64 LE (workerd/miniflare). Cloudflare GET account token permission_groups 403 code 9109. Aucune création de token/clé B2, aucune valeur secrète exposée.
- Pages configuration Preview commune à toutes branches; API confirme DB, clés B2/scanner et service historique toujours présents. Alias PR exact retourné: fix-ops-agent-current-previe.academie-numerique-preview.pages.dev. Production auto=false, stable et historique intacts. Pas de bascule ou suppression de secrets.
- Nouveau profil inactif config/candidate-workspace-preview.toml, middleware API candidat strict: uniquement métadonnées et brouillon/lecture, flags exacts, origine exacte, migration 0024, refus des credentials/bindings hérités et routes stockage/scan/paiement. Mode absent = historique inchangé. Identité D1 réelle à vérifier via métadonnée déploiement. Tests 34/34 ciblés (8 nouveaux), build/syntaxe/TOML/diff PASS; CI compilée du nouveau commit à relire.
- BLOCKED liaison effective: canal officiel sécurisé CF local non établi et configuration Preview partagée; une ressource d'hébergement candidate distincte du même repo ou une bascule sécurisée revue sera nécessaire. Voir [diagnostic et contrat](docs/CANDIDATE_WORKSPACE_MODE_FR.md). Aucun upload lourd, service payant, scan, paiement ou production.

---

## Checkpoint — ressources candidate créées et schéma appliqué, 12 décembre 2026

- Autorisation utilisateur reçue. Source e53c2ca : CI 6/6 success, Worker 24/24, récupération locale PASS; artifact 16612945905 relu (métadonnées/logs, pas de téléchargement).
- D1 candidate digital-learning-marketplace-candidate, UUID d2f844d4-d5dd-46d0-a985-d0d31efeeb13, créée et relue. Migrations 0001–0024 appliquées depuis e53c2ca, journal vérifié après chaque batch et relecture finale 24/24; 30 tables, 0 violation FK, 0 produit/achat/média, seed système users=1. D1 historique toujours 0001–0020 et deux produits (pending/rejected), aucune écriture historique.
- B2 candidate academie-numerique-candidate-20261212 créée allPrivate SSE-B2 et relue; bucket historique intact. Quatre clés Académie existantes limitées au bucket historique/products/, aucune clé candidate générée ou révoquée; 0 upload. Pas de plan payant. Statut subscriptions Cloudflare non vérifiable (403); limites publiques incluses respectées pour ressources neuves.
- BLOCKED liaison runtime/stockage: bindings Pages et wrangler.toml encore historiques, nouvelle base non liée; pas de canal sécurisé de transmission clé B2 depuis Vanessa vers Cloudflare (Wrangler/OAuth local/API token absents). Ne jamais exposer la valeur ni créer de clé orpheline. Préparer origines et config isolées, installation directe en secret store, vérification runtime sans upload. Production auto=false, DB Production absent, gates scanner/Papi inchangées.
- [Preuves et limites](docs/CANDIDATE_RESOURCE_PROVISIONING_FR.md).

---

## Checkpoint — revue backend et isolation, 12 décembre 2026

- Base b922e5e: CI 5/5 success; Preview c208add4 deploy success, health/config GET 200, D1/B2 configurés et nouveaux flags false; main et stable non promus, production auto=false.
- Preuve Cloudflare: détails de c208add4/e6845e88/e14967a3, même identifiant D1 Preview pour les trois, noms B2 présents; 1433 déploiements historiques déclarés. D1 du compte: une base, 544768 octets. Aucun changement distant. Ne pas assimiler alias ou Access seul à l'isolement des écrivains.
- Nouveau package de revue backend: Worker exact testé, assets/migrations conformes aux blobs Git, preuves QA/récupération et SHA-256 relus. CI-only, pas de données, logs bruts, secrets ni déploiement; writerIsolationVerified=false et releaseReviewRequired=true. Tests ciblés 10/10, syntaxe/build/diff PASS; verdict CI du nouveau commit et archive à relire.
- Préférence proposée: ressources D1/B2 séparées dans le même projet Pages, sans suppression des anciens déploiements; autorisation/quota/gestion des données historiques à valider avant mutation. Scanner claim/runner/callback et validation Papi ont des origines Preview spécifiques à aligner avant production. Migrations distantes et activation restent BLOCKED; scanner/Papi gates inchangées.
- [Preuves et procédure](docs/BACKEND_RELEASE_AND_ISOLATION_FR.md). Pas de test upload lourd ou scan réel.

---

## Checkpoint — migration vendeur et récupération, 12 décembre 2026

- Source applicative e3f4ccf : 7/7 workflows push/PR success. Linux 525/525, 0 fail/skipped/cancelled (48962249082), Worker compilé 24/24 (48962245161), Browser, Operations, Devcontainer success. Preview candidate e6845e88 success; six GET config/health sur candidat actuel, ancien et stable, 200. Nouveaux flags false/absents; paiements disabled.
- D1 Preview lecture seule : journal 0001–0020, 1 pending + 1 rejected, 0 approved, aucun multipart/job/achat, 0 violation FK et 0 ligne écrite. Bookmark Time Travel disponible, pas de restauration réelle.
- Nouveau script de répétition locale sur fixtures synthétiques : sauvegarde exacte, migration 0021–0024, conservation 26 tables applicatives/19 lignes, defaults et identité legacy, restauration dans autre base puis migration reproductible. Exit 0; aucun réseau, upload ou accès réel dans ce script.
- BLOCKED activation distante : anciens runtimes accessibles avec D1/B2 configured; source stable ne distingue pas couverture dans catalogue et écrit une part B2 avant UPDATE reçu D1. L'isolement de tous les écrivains n'est pas établi (1432 déploiements historiques déclarés, pas 1432 origines actives vérifiées). Préparer alignement/isolement, fenêtre autorisée, bookmark frais et release backend exacte. Aucun changement distant, main/stable non promus. Gates scanner/Papi inchangées.
- [Procédure, preuves et limites](docs/SELLER_D1_UPGRADE_AND_RECOVERY_FR.md).

---

## Checkpoint — espace vendeur et QA compilée candidate, 12 décembre 2026

- Vanessa Desktop Commander répond de nouveau. Worktree détaché sur 73d0aa6, 13 fichiers non commités du chantier précédent retrouvés et vérifiés; pas de reset ni écrasement.
- Brouillon privé persistant (métadonnées seulement), révision/CAS et consommation atomique à la soumission. Notifications de modération privées, reçus de lecture idempotents. Protection contre les réponses d'un ancien compte et affichage privé pendant une opération concurrente.
- 37/37 tests ciblés, zéro échec/skipped/cancelled; 24 migrations SQLite, invariants financiers et sécurité, build, syntaxe/diff PASS. Aucun upload ou scan réel, aucun fichier client téléchargé. CI complet et Browser QA à relire sur le nouveau commit.
- Workflow candidat compilé distinct de la promotion UI-only: Wrangler épinglé, D1 locale synthétique, 24 requêtes attendues, aucun déploiement; résultat non encore établi.
- Préflight D1 Preview SELECT 4/4, 0 lignes écrites: colonnes resume_manifest_json/is_cover et tables seller_submission_items/seller_drafts/seller_notification_reads absentes, 0 produits approved. Migrations 0021–0024/flags non activés. Préparer sauvegarde/restauration et alignement des écrivains; pas de mutation distante sans autorisation. Main et stable non promus.
- [Détails et limites](docs/SELLER_WORKSPACE_AND_CANDIDATE_QA_FR.md). Suite: relire CI et QA compilée, préparer migration Preview contrôlée, scanner autorisé et Papi sandbox; aucune dépense ou upload lourd.

---

## Checkpoint — lot vendeur persistant et qualification grands fichiers, 12 décembre 2026

- PR #170 draft, base 829da9c: les quatre CI précédentes sont completed/success (Linux 48956066585, Browser 48956066561, Operations 48956066567, Devcontainer 48956066623).
- Lot planned-v1: produit pending, audit et liste ordonnée des fichiers enregistrés atomiquement avant allocation B2; UUID, nom, taille et rôle immuables. Manifeste cryptographique lié à la première admission multipart. Mes dépôts > Voir le lot de fichiers permet la reprise des éléments non commencés et affiche enregistrés/transferts/réconciliation. Aucun doublon automatique ni approbation partielle, propriétaire seul, consentement spécifique maintenu.
- Migration 0023 additive; SELLER_SUBMISSION_PLAN_ENABLED désactivé par défaut, dépend de verified-v1 et du schéma. Migrations 0021/0022/0023 et flags non activés à distance; revue du Worker compilé et alignement des écrivains requis. Le nom/taille ne prouvent pas les octets d'un fichier jamais commencé; après admission, identité SHA-256 immuable. Pas de brouillon avant première soumission, remplacement de lot ou notification push.
- Suite locale Node 515/515, 0 échec/skipped/cancelled; 23 migrations SQLite, invariants sécurité/financiers, build, syntaxe, diff PASS. Ciblés 11/11 SQLite, 7/7 VM, 7/7 config. Browser QA synthétique étendue; résultat Chromium du nouveau commit non encore vérifié.
- Qualification scanner: ClamAV toujours limité à 2 GB/fichier; AWS GuardDuty S3 jusqu'à 100 GB, Azure Defender Storage jusqu'à 50 GB selon documentation, stockage distinct et coûts/conditions. Free tier AWS 1 GB/mois insuffisant pour un essai >2 Gio. Aucun processeur gratuit et autorisé démontré; plafond maintenu, aucun paiement, scan privé ou service activé.
- Preview stable GET curl 6/6 (health/config/products 200, me/wallet/moderation 401); urllib Python 403 sur les six routes, cause précise non établie, aucune modification WAF. Config stable ne contient pas les nouveaux flags; elle n'est pas la preuve d'activation. Main/stable non promus, aucun déploiement manuel ni mutation distante.
- [Lot et preuves](docs/SELLER_SUBMISSION_PLAN_FR.md) · [Qualification scanner](docs/LARGE_FILE_SCANNER_QUALIFICATION_FR.md). Suite: QA compilée candidate distincte de la procédure UI-only, brouillons persistants et notifications, puis activation autorisée; gates scanner et Papi réel inchangées.

---

## Checkpoint — couverture facultative et formats, 12 décembre 2026

- PR #170 draft; base 12b3d9f, quatre CI précédentes completed/success: Linux 48953566144, Browser 48953566185, Operations 48953566156, Devcontainer 48953566148.
- Couverture facultative JPEG/PNG/WebP, 5 Mio pour l'illustration uniquement. Aperçu local, rôle explicite et immuable, transfert privé verified-v1, consentement et scan complets, approbation Admin avant diffusion. Route publique dédiée liée au produit et à l'attestation SHA-256. Couverture exclue des compteurs et accès payants; ne suffit pas seule à publier. Migration additive 0022.
- Correctif EPUB/MOBI: détection existante mais CHECK MIME multipart 0018 incompatible; reçu du premier bloc conserve le type détecté, puis finalisation restaure le MIME exact. Formats inconnus en téléchargement octet-stream; scan complet et modération toujours requis.
- Suite Node locale 510/510, 0 fail/skipped/cancelled; 22 migrations SQLite et invariants, build et diff PASS. Vérificateur Python adapté à l'extraction des deux variantes SQL réelles; aucune assertion de sécurité supprimée. Browser QA étendue, résultat Chromium de ce nouveau commit à relire. Fixtures exclusivement synthétiques.
- Demande utilisateur: supprimer les plafonds arbitraires de taille de contenu. BLOCKED: limite interne ClamAV 2 GB/fichier; plafond actuel 2 Gio maintenu dans l'admission, le manifeste et le scanner. Aucun contournement ni promesse illimitée. Quota de 30 contenus inchangé, couverture distincte. Prochaine étape: preuve d'un processeur autorisé capable de scanner intégralement de plus grands objets et adaptation cohérente des limites/protocole.
- PRODUCT_COVERS_ENABLED et VERIFIED_MULTIPART_RESUME_ENABLED non activés, migrations 0021/0022 non appliquées à D1 distant; alignement écrivains et runtime requis. Main/stable non promus, aucun déploiement manuel, traitement réel ou paiement. Voir [preuves, décisions et limites](docs/PRODUCT_COVER_AND_UPLOAD_CAPACITY_FR.md).

---

## Checkpoint — reprise multipart vérifiée, 12 décembre 2026

- PR #170 draft, base 9257389. Relecture des quatre workflows du correctif Papi précédent: Linux 48952029291, Browser 48952029253, Operations 48952029256 et Devcontainer 48952029269 completed/success.
- Nouveau protocole verified-v1: SHA-256 ordonnés par blocs de 8 Mio, manifeste immuable à la création, validation serveur des octets avant stockage, reçus SHA-256/ETag et CAS concurrent, recherche propriétaire et reprise sans création. UI Mes dépôts pour resélection et reprise avec progression; aucun jeton/fichier conservé dans le navigateur. Les anciens transferts sans manifeste ne sont pas convertis.
- Validation locale 504/504 tests, 0 fail/skipped/cancelled; 21 migrations SQLite, invariants financiers et scan, syntaxe JS, build et diff PASS. 10 tests ajoutés; fixture UI et backend, aucun fournisseur réel. Browser QA lecture seule étendue à 390/1366; syntaxe vérifiée, résultat Chromium du nouveau commit distinct.
- Migration additive 0021 non appliquée à D1 distant; VERIFIED_MULTIPART_RESUME_ENABLED non activé. Avant ouverture réelle, aligner tous les Workers/aliases partageant D1/B2 et vérifier la migration et le runtime compilé. Aucun merge/promotion/deploy manuel, paiement, modification du stockage distant ou scan réel.
- Limites: reprise d'un fichier déjà admis avec manifeste, non du lot entier des fichiers non commencés; legacy, consentement périmé, perte d'identifiant fournisseur, expiration, brouillons et ajout à un dépôt partiellement rempli à traiter séparément. Gouvernance scanner/Papi sandbox/SSH restent inchangés. Voir [dossier reprise](docs/VERIFIED_MULTIPART_RESUME_FR.md).

---

## Checkpoint — réversions Papi et remise, 12 décembre 2026

- Correctif FIN-02 depuis 09b0868: les routes statut/reprise donnent priorité au statut achat; refunded/chargeback retournent 409 et l'interface retire le lien de paiement historique. Régression reproduite avant correctif (200 paid au lieu de 409).
- Tests ciblés locaux 22/22, y compris trois chemins de reprise/statut, replay de callback après réversion sans mouvement, isolation UI par identifiant. SQLite réelle en mémoire: brut 12 001, remise 2 002, net 9 999, frais 137, Admin 5 000 / affilié 4 999, réversion équilibrée et rejet d'un montant/remise arbitraire. Aucun vrai fournisseur, transfert ou paiement.
- La remise est une fixture d'achat préautorisé, pas un moteur promotionnel. La politique de remise côté serveur et le checkout sandbox remisé réel restent ouverts.
- Suite générale locale 494/494, exit 0; 20 migrations SQLite et invariants PASS; syntaxe/build/diff PASS. Preuve CI Linux/Browser et Preview du nouveau HEAD distincte, non revendiquée.
- Voir [preuves et limites](docs/PAPI_REVERSAL_QA_FR.md). PR #170 reste draft; main et stable non promus. Pas de mutation D1/B2 distante, migration, activation scanner ou changement de permissions. Gates scanner SEC-01/03, Papi sandbox réel et Codespace SSH inchangées.

---

## Checkpoint — parcours vendeur résilient, 12 décembre 2026

- Source applicative candidate `25e3fe08555f04706b7f457798d5c619e52081bd`. [Linux CI 48949505199](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48949505199) : **490/490**, 0 échec/skipped, migrations/invariants financiers, syntaxe et build success. [Browser QA 48949505229](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48949505229) : **9/9** largeurs, 320–2560 px, trois thèmes, espaces membre/vendeur, six scènes et rotation réelle, captures synthétiques artifact 16606012813. [Preview candidate](https://47b539b0.academie-numerique-preview.pages.dev/) deployment 47b539b0-5477-4341-a927-47ff943dc785, commit exact, deploy success relu par API Cloudflare. Smoke GET via Desktop Commander autorisé : **8/8**, accueil Mes dépôts, app.js v4/clientMediaId, health/config/catalogue 200, me/seller-deposits/moderation protégés 401. Vérification HTTP publique uniquement, aucun login ni dépôt réel.
- Mes dépôts : liste privée propriétaire seulement, statut et motif de refus, récupération du dépôt pending vide, limites avant envoi, sélection verrouillée pendant reprise. Commits 085c6085 / 27759ea5, 485/485. Premier échec de test navigation dû à l'absence du nouveau binding dans le harness; correction ciblée, aucun gate supprimé.
- Reçu de finalisation authentifié et propriétaire, preuve D1 de média/inspection/consentement et absence de multipart restant. Commit 8fff5ed6, 487/487. Ne prouve pas un nouveau HEAD B2 ou verdict clean.
- Création produit idempotente par UUID v4, même compte et contenu, produit vide et pending, audit unique, reprise d'une réponse D1 perdue. Commit b5f8690c, 488/488. Turnstile et éligibilité conservés.
- Création multipart idempotente par UUID v4 conservé en mémoire. Admission SQL atomique sous quota, propriétaire/statut, absence de média existant; audit conditionné; relecture de la référence avant abandon de l'allocation. Tests SQLite réels avec stockage synthétique : réponse perdue, allocation et audit uniques, conflit, reprise sans renvoyer les blocs confirmés. Aucun nouvel appel B2 réel, pas de nouvelle migration.
- Stable e14967a3 / 0aaad13d conservé et état API success. Ne pas utiliser le workflow UI-only pour ces changements backend; revue/runtime compilé nécessaires avant promotion stable. Production auto=false relu. Main et PR draft préservés. Aucun paiement, retrait, secret, transfert privé, changement de budget ou déploiement manuel.
- La reprise inter-appareil ou après fermeture avec des blocs déjà transférés reste ouverte : vérifier identité des octets et références côté serveur avant une reprise, sans assimiler nom/taille à une empreinte. Si l'identifiant B2 initial n'a jamais été reçu, réconciliation nécessaire. Pas de nouvel essai lourd ClamAV Android. Scanner synthétique GitHub Actions déjà validé; SEC-01/03 gouvernance et consentement réel inchangés. Papi réel sandbox, remises/réconciliation fournisseur, multi-devises/external signing, conformité retraits, notifications durables, statistiques vendeur et lancement restent à traiter selon leurs gates. CS-04 SSH existant bloqué au dernier contrôle; pas de nouvelle tentative SSH sans preuve nouvelle.

Voir [parcours vendeur](docs/SELLER_DEPOSITS_FR.md) et [plan directeur](docs/PLAN_DIRECTEUR_FR.md).

---

## Checkpoint — intégration marketplace, scanner et finance, 12 décembre 2026

- **Source applicative candidate** `6e0fb9b192d328e02d35dda8774142bb7408d16e`, PR #170 draft, main inchangée. [Linux CI 48947142578](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48947142578) : **483/483**, 0 échec/skipped, migrations et invariants SQLite, syntaxe, build success. Browser QA PR 48947147465 completed/success.
- Nouveau test `tests/marketplace-lifecycle.sqlite.test.mjs` : une seule base SQLite réelle en mémoire, migrations complètes, handlers serveur non modifiés pour les tests, jetons RSA et provider/stockage exclusivement synthétiques. Auth/RBAC, éligibilité vendeur après achat de formation, moderation, attribution globale, 3 répartitions de commissions, MVOLA/ORANGE_MONEY/AIRTEL_MONEY simulés, HMAC/idempotence, bibliothèque, accès privé, 2 refunds et 1 chargeback, retrait d'entitlement et ledger équilibré. Aucun appel réel aux fournisseurs, aucun secret ou média vendeur.
- Réservation/retraits : KYC non vérifié et vérifié, hold manuel, limites test-only (8000 MGA/2 demandes), refus approve/paid, propriété, rejeu idempotent, rollback intégral du remboursement qui heurterait une réservation. Aucun payout. Bug d'audit reproduit au run 48946881208 : refus terminal rejoué HTTP 409 mais deux audits. Correctif `8fd1e5d9e3c5c6a38ba7171df7cb9dd8ffa1ef1c` : batch atomique audit conditionné à l'état révisable et UPDATE lié à l'ID audit; refus terminal/inconnu sans nouvel audit et rollback si UPDATE échoue. CI 48946979018 success. Aucune migration ni changement de permission.
- SEC-02 : claim/lease/nonce, consentement périmé/révoqué, callback HMAC exact, couverture complète, hash/metadata, clean/infected/failed et rejet du rejeu exercés avec les vrais triggers sur fixtures. Résultat clean distinct de publication Admin. Ce test simule le verdict, ne relance pas ClamAV; le moteur a déjà passé clean/EICAR (48780839319 attempt 2). La politique réelle reste draft et aucun scan opérationnel n'a été lancé.
- **Preview stable conservée** [stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev/) deployment e14967a3-055e-4979-b509-a64b4a2c67bf, source 0aaad13d622370d520158bbfcec53625a5c44743. Preview automatique candidate [37a6aae7](https://37a6aae7.academie-numerique-preview.pages.dev/), deployment 37a6aae7-e63d-4c16-9b36-f74ba7ae537f, source `6e0fb9b192d328e02d35dda8774142bb7408d16e`, deploy success 10:29:12 Madagascar. Smoke public **9/9 chacune** : health, config, catalogue, 5 routes protégées GET anonymes 401, WebP 06 hash/MIME exacts; paiements désactivés. Production ID da1f1528-f708-46ba-a963-1b88ab4c613f inchangée, production_auto=false. Le correctif backend est sur candidate, pas sur stable. Ne pas utiliser le workflow de promotion UI-only pour un diff backend. Revue et validation runtime du correctif requises avant une promotion stable contrôlée.
- Codespaces : instance unique toujours Shutdown, git metadata clean. L'échec de récupération des logs a été classifié `failed to start ssh server`; ce chemin dépend lui-même de SSH. Opera a renvoyé un timeout sur list_tabs. Aucun nouveau rebuild ni création, aucune dépense autorisée. Reprendre uniquement via accès terminal web à l'instance existante ou preuve nouvelle; CI reste disponible indépendamment.
- Restants réels : revue contractuelle/juridique et consentement avant scan opérationnel; validation SSH du conteneur existant; essais réels Papi sandbox après configuration autorisée, test end-to-end d'upload réel, conformité/risque, intégration wallet externe et préparation lancement. Les tests synthétiques ne prouvent pas ces opérations réelles. Aucun merge, prod, secret, payout, paiement live ou activation scanner.

Voir [preuves d'intégration](docs/MARKETPLACE_LIFECYCLE_QA_FR.md) et [plan directeur](docs/PLAN_DIRECTEUR_FR.md).

---

## Checkpoint prioritaire — Preview stable livrée, 12 décembre 2026, 08:20 Madagascar

- **[Preview stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev/)** : deployment `e14967a3-055e-4979-b509-a64b4a2c67bf`, source applicative `0aaad13d622370d520158bbfcec53625a5c44743`, branche de déploiement Preview `scan-mainline-preview`, étape deploy success à 08:20:47 Madagascar. Main et le ref Git stable historique ne sont pas déplacés. Production `da1f1528-f708-46ba-a963-1b88ab4c613f` inchangée, production_auto=false.
- Smoke stable exécuté via Desktop Commander : **24/24**. 18 assets publics conformes aux sources (HTML après retrait de l'unique enveloppe Analytics injectée de 214 octets), six WebP hashes/MIME conformes; health D1/B2/Turnstile configured, catalogue public 200 vide, membre/wallet/Admin anonymes 401, paiements disabled. Le manifeste 18 assets et les bindings retournés correspondent au déploiement Preview automatique vérifié. Pas de nouveau login réel.
- La cause de non-reproductibilité (un commentaire de chemin temporaire Wrangler) est traitée; la comparaison canonique reste identique sur trois builds. Le Worker brut réellement livré est un **nouveau rebuild validé**, SHA256 8e8a2de525663da3a6f0335853662c6dc9ed979927d1b5a63cb5c74d13045691, 332849 octets. L'ancien fichier historique de 357911 octets n'a pas été retrouvé; aucune prétention d'identité binaire historique. Revue fondée sur diff source complet, égalité canonique, bindings et nouveaux tests runtime. [Linux CI 48935277725](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48935277725) 482/482; [Release QA 48935277727](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48935277727) : 19/19 fichiers statiques, **17/17 requêtes Worker compilé / D1 local avec toutes les migrations**, artifact 16599877702. Tests exclusivement synthétiques, aucune mutation de données réelles.
- Browser QA 48934266088 : 9/9 largeurs, les six scènes réellement décodées à 390 et 1366 px, boucles et rotation réelle 8 s après reprise, artifact 16599895690. [Smoke navigateur stable 48935870304](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48935870304) completed/success sur b2acc56f0d5bf3cc48db80587f017c626ee7b833 : 6/6 scènes à 390 et 1366 px, boucles, fermeture, rotation réelle, deux captures scène 06 (artifact 16600021004). GET/HEAD exclusivement, tiers bloqués, sans login ni mutation. Linux CI 48935870259 success. Pas de test Google réel, Safari/Firefox ou téléphone physique.
- Codespaces : instance unique, budget 0 USD/Usage blocked précédemment confirmé, devcontainer SSH validé en CI. Rebuild ordinaire demandé avec metadata clean; Available ensuite, mais SSH réel a encore échoué `failed to start SSH server`. Logs de création indisponibles; la configuration du worktree réellement utilisée reste à vérifier. Stop ciblé exécuté et état Shutdown relu. Pas de deuxième instance ni de nouvelle relance à l'identique. [Runbook Codespaces](docs/CODESPACES_RUNBOOK_FR.md) : reprendre via terminal VS Code Web, inspecter worktree, fetch/switch détaché uniquement si clean, vérifier Dockerfile et rebuild; ne pas écraser les changements.
- Scanner : GitHub Actions clean/EICAR déjà validé (48780839319 attempt 2), aucun retour à Android lourd. Gates contractuels et protection des données/consentement toujours requis pour traitement réel; aucun transfert de média vendeur, scan réel ou publication. Continuer les intégrations marketplace/finance synthétiques. [Plan directeur](docs/PLAN_DIRECTEUR_FR.md) · [Runbook release](docs/PREVIEW_RELEASE_RUNBOOK_FR.md). Aucune modification de paiement, retrait, Production, secrets ou RBAC.

---

## Checkpoint prioritaire — six fonds launcher et reproductibilité, 12 décembre 2026

- Les six fonds WebP sont intégrés dans le dialogue Espaces (zone décorative, pas un fond global de toutes les pages), rotation 8 s, précédent/suivant/pause. Le [Preview exact 8fe7b42e](https://8fe7b42e.academie-numerique-preview.pages.dev/) a déjà passé le smoke HTTP 13/13 et les six hashes SHA-256. L'alias stable était encore c93f00b2 au dernier contrôle; ne pas confondre les URL.
- Dernière preuve Linux complète sur `3058a0f076c66248edb47444dc1bcfd2b4ce77fa`: 482/482, 0 échec/skipped, migrations/ledger et build success (48934130983). Release QA 48934131023 : 11/11 et 19 assets exacts; artifact 16599622686. Le diagnostic des trois bundles a établi que la différence de reproductibilité venait d'un seul commentaire de chemin temporaire aléatoire de Wrangler. Comparaison des octets après normalisation strictement limitée à cette ligne : success. Le Worker historique réellement déployé a une autre empreinte; ce contrôle historique reste à terminer. Aucun déploiement stable effectué. Voir [runbook release](docs/PREVIEW_RELEASE_RUNBOOK_FR.md).
- Extension de Browser QA dans ce checkpoint : six images effectivement décodées, boucle dans les deux sens, captures scène 06, timer réel après reprise. Résultats à vérifier sur le nouveau SHA; ne pas annoncer de succès anticipé.
- Codespaces : une seule instance, budget 0 USD Usage blocked attesté au checkpoint précédent; état Shutdown vérifié par CLI, metadata Git clean. Correctif openssh-server validé en CI (48933193923, 48933194070, 476/476 tests). La configuration du worktree du Codespace existant doit être actualisée avant rebuild et validation SSH réelle. Ne pas créer une seconde instance ni relancer SSH à l'aveugle. Pas de nouveau coût autorisé.
- Scanner : clean/EICAR en GitHub Actions déjà validé. Pas de scan lourd Android ni nouveau transfert de document privé. Autorisations processeur et gouvernance demeurent les gates du scan réel; avancer les tests synthétiques marketplace et finance indépendamment. Ne pas répéter les anciens problèmes de quota CI ou de RAM téléphone sans preuve nouvelle.

---

## Checkpoint prioritaire — Codespaces créé et diagnostic SSH, 12 décembre 2026

- PR #170 draft, source validée avant ce correctif `6e1847a5945bc4d58c35ad1a5e5ef794934f7c88`, main inchangée. [Linux CI 48932212321](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48932212321) : **475/475, 0 échec, 0 skipped**, SQLite/ledger, syntaxe et build success. [Devcontainer QA 48932212320](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48932212320) : image construite, Node 24.22.3 Linux non-root, SQLite 3.40.1, runtime sans réseau, 4/4 tests. [Browser QA 48932217983](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48932217983) : 9/9 largeurs Chromium, fixtures. [Operations Agent 48932217937](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48932217937) : 6/6, compilation/dry-run sans déploiement.
- [Preview exacte](https://8fe7b42e.academie-numerique-preview.pages.dev/) : déploiement `8fe7b42e-4682-4fd1-900e-22cdd7da5cf9`, source `6e1847a5945bc4d58c35ad1a5e5ef794934f7c88`, cinq étapes success. Smoke HTTP read-only depuis Desktop Commander : 14/14 contrôles attendus, 6/6 WebP SHA-256 identiques au code, health ok, catalogue vide, membre/Admin anonymes 401, paiements disabled. Alias stable encore c93f00b2, son HTML ne charge pas le nouveau launcher. Le diff source c93f00b2 → 6e1847a5 ne change aucun fichier backend/config. Pas de nouveau déploiement stable ni merge. Production automatique false.
- Budget Codespaces du compte personnel réellement relu dans Billing : 0 USD, statut Usage blocked. Aucun élargissement OAuth, budget ni paiement modifié. Une seule création a réussi via gh CLI; machine basicLinux32gb (2 CPU, 8 Gio RAM, 32 Gio stockage), timeout 10 minutes, devcontainer attendu, repo/branche exacts, gitStatus clean et synchronized selon metadata. État Available observé. Le quota inclus restant exact n'a pas été obtenu; protéger le budget et arrêter le Codespace identifié hors usage. Ne pas publier l'identifiant privé de l'instance.
- Premier SSH réel : échec explicite `failed to start SSH server`, serveur SSH absent de l'image. Installer openssh-server via Dockerfile, vérifier le binaire dans le preflight et ajouter un test de non-démarrage automatique. Ne pas désactiver l'authentification, modifier les clés, ouvrir un port public, supprimer ou recréer l'instance pour contourner le diagnostic. L'instance actuelle doit utiliser la configuration corrigée et être reconstruite avant de reprendre SSH; ne pas annoncer le test cloud réussi tant qu'il n'est pas exécuté. Une demande d'arrêt de cette instance pour préserver le quota a été envoyée; relire son état.
- Les références privées connues du média pilote (identifiants, nom de fichier, hash et chemins de rapports) sont absentes des cinq documents publics courants contrôlés à `6e1847a5945bc4d58c35ad1a5e5ef794934f7c88`. Cela ne retire pas l'historique Git ni les copies externes.
- Scanner synthétique GitHub Actions déjà validé; les gates du processeur et de consentement restent bloquants pour le scan réel. Aucun scan lourd sur téléphone, aucun transfert privé, aucune activation financière. Les tâches marketplace/finance sandbox peuvent continuer indépendamment. Le plan directeur et le runbook Codespaces restent les références opérationnelles.

---

## Priorité de reprise — Codespaces et continuité, 12 décembre 2026

- [Plan directeur consolidé](docs/PLAN_DIRECTEUR_FR.md) et [runbook Codespaces](docs/CODESPACES_RUNBOOK_FR.md) : références de séquence. PR #170 draft, code avant ce correctif `b7a0d35d72efd12d769b7545c688a31416ccee5e`. Main inchangée. Connexion Desktop Commander choisie par le propriétaire confirmée, GitHub CLI authentifié, aucun Codespace au contrôle. Machine 2 CPU/8 Gio/32 Gio disponible; facturation API 404 (scope user manquant), solde et plafond de dépenses non vérifiés. Ne pas créer de Codespace payant ni élargir les permissions.
- Devcontainer Node 24/Python/SQLite créé dans `b7a0d35d72efd12d769b7545c688a31416ccee5e`. Construction Docker réussie et runtime non-root hors réseau vérifié dans le [run 48932036530](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48932036530) (Node 24.22.3, SQLite 3.40.1). Un test a échoué à cause d'une expression régulière sans mode multilignes, alors que le Dockerfile et le runtime étaient corrects. Ce correctif vérifie la liste exacte des directives USER root puis node. Attendre les résultats du nouveau CI avant d'annoncer PASS.
- Dernières preuves applicatives complètes : 471/471 Linux CI et 9/9 Browser QA sur `060b4829`. Le Preview du launcher est déployé, mais smoke complet et synchronisation stable restent à vérifier; la branche développement était 166 commits ahead et 16 behind par rapport au ref Git stable lors de la comparaison précédente. Ne pas confondre ref stable Git et SHA du déploiement direct stable.
- GitHub Actions reste la cible des tests ClamAV; succès synthétique 48780839319 attempt 2. Aucun retour à un scanner lourd sur téléphone. Le média pilote privé est déjà uploadé; scan réel encore soumis aux validations de gouvernance et d'usage du processeur. Codespaces est un environnement de développement, pas un serveur opérationnel.
- Réduction des métadonnées privées dans les documents publics courants; les preuves détaillées restent dans le registre privé. Cette correction n'efface pas les commits antérieurs ni d'éventuelles copies. Pas de réécriture d'historique. Le champ Instructions du Project ChatGPT doit toujours être sauvegardé/relu séparément.

---

## Checkpoint vérifié — launcher personnalisé, 12 décembre 2026

- Code applicatif `060b4829d85669fd4b4f79ca8b9abeb55c7818ec`, PR #170 draft/non fusionnée; main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` inchangée au contrôle. Les anciens checkpoints UI décrivent l'historique et ne remplacent pas cette preuve.
- Six illustrations décoratives WebP 1439 × 810, 492 930 octets au total, cinq révisées selon les références du propriétaire. Les originaux ne sont pas ajoutés au dépôt. Rotation 8 secondes, précédent/suivant, pause/reprise, suspension onglet masqué/dialogue fermé, démarrage en pause pour reduced-motion ou économie de données.
- [Linux CI 48927189036](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48927189036) : **471/471 tests, 0 échec, 0 skipped**, vérifications SQLite/ledger, syntaxe et build success; les cinq tests launcher nouveaux sont inclus. [Browser QA 48927188917](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48927188917) : **9/9 largeurs Chromium** (320/360/390/430/768/1024/1366/1920/2560), fixtures synthétiques; vérification des contrôles d'images, contraste ciblé et navigation. [Operations Agent CI 48927193485](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48927193485) : success, bundle sans déploiement.
- [Preview exacte du launcher](https://f07b7752.academie-numerique-preview.pages.dev/) : Cloudflare a confirmé le déploiement `f07b7752-e4d5-4979-89ec-1a72902239be`, source `060b4829d85669fd4b4f79ca8b9abeb55c7818ec`, cinq étapes success, terminé le 12 décembre à 06:49:07 Madagascar. Ne pas confondre avec un smoke navigateur réel ou la validation Google sur cette origine.
- Alias stable `scan-mainline-preview.academie-numerique-preview.pages.dev` : dernière preuve Cloudflare `07f5d751-7969-4bbf-8e5d-f4b3ffc2080e` / `c93f00b2`. Le ref Git `scan-mainline-preview` est divergé (branche développement 166 commits ahead et 16 behind par rapport au ref stable selon la comparaison GitHub du 12 décembre); ne pas forcer son déplacement. Préserver les différences de configuration Preview/OAuth, vérifier le diff réel et effectuer un déploiement stable distinct uniquement après contrôles. Aucun nouveau smoke HTTP complet attesté.
- Scanner : upload pilote privé confirmé; aucun verdict réel ni publication. GitHub Actions a validé le moteur sur fixtures; ne pas relancer de scan lourd sur le téléphone. La connexion de contrôle Desktop Commander a été confirmée depuis ce checkpoint. Les autorisations du processeur et la gouvernance restent à résoudre; Codespaces et Actions sont réservés au développement/test.
- Aucun changement de secrets, de politique approuvée, de paiement, de retrait, de main ou de Production. Le fichier CHATGPT_PROJECT_INSTRUCTIONS.md est une source Git, pas une preuve de sauvegarde dans les paramètres ChatGPT Project.

---

# État prioritaire — 12 décembre 2026 (média pilote privé)

## CHECKPOINT PRIORITAIRE — 12 Desambra 2026, média pilote privé sy UI tena voasedra

**Ity checkpoint ity no ambony indrindra amin'ny snapshots 2–11 Desambra ato ambany.** Aza averina ho sakana ankehitriny ny hoe tsy misy auth/RBAC, D1/B2, Google login, upload privé na ClamAV self-test raha tsy misy porofo vaovao; esory amin'ny tatitra ireo filazana lany daty. Tsy midika anefa izany fa voa-scan na public ilay PDF.

- **Repo tena izy:** `pascalnanousympathie-alt/digital-learning-marketplace`, **public** nanomboka 11 Desambra (tsy private intsony). Source branch `fix/ops-agent-current-preview-origin-20261210`, PR #170 **draft/open/unmerged**, HEAD voamarina talohan'ity checkpoint ity `d6d03b2968104347c15c47163705f8723bff0e2e`; `main` `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` (jereo HEAD indray isaky ny session). Checkout Termux hafa `~/learning-marketplace` dia **`work/commission-ledger-bsc` / `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, clean tamin'ny 12 Desambra; **aza ovaina na afangaro amin'ny PR #170**. Natao ny clone mitokana `~/.cache/academie-qa-20261212-pr170` ho an'ny review.
- **UI stable 11/12:** orange-or chromé `#FFB323`, fond sombre `#000000`, cartes `#080808`, mini-switch soleil/lune 42×22 ao anaty cible 44×44, Automatique ao amin'ny Espaces → Apparence. Code app `c93f00b2`; stable Preview `https://scan-mainline-preview.academie-numerique-preview.pages.dev/`, deployment `07f5d751-7969-4bbf-8e5d-f4b3ffc2080e`. CI [48853202545](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202545) **466/466**, QA [48853202562](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202562) **9/9 largeurs**; pas de nouveau blocage billing. Contraste ciblé ≥4,5:1, pas un audit WCAG complet.
- **UPLOAD PRIVÉ RÉEL RÉUSSI — 12 décembre :** connexion Admin et consentement réalisés; persistance D1 du produit/média, preuve par fichier et lecture Admin confirmées. Hash du fichier source et staging concordants; hash intégral de l'objet B2 non encore vérifié. Les identifiants, nom, titre, taille, prix et preuves détaillées restent dans le dossier privé.
- **Security re-check 12 décembre 05:47 :** catalogue public HTTP 200 vide; accès anonyme Admin au média HTTP 401; health HTTP 200, D1/B2/Turnstile configurés et paiements disabled. Produit et média pending, privés; aucun scan réel, aucune publication.
- **Scanner readiness authentifiée 12 Desambra 05:46:30:** `/api/internal/media-scan-readiness` = **200**, `ready:false`; 25 checks dont **12 vrais / 13 blockers**. B2 bucket `academie-numerique-private`, préfixe `products/`, permission `readFiles` exactement: checks vrais; consentement par média implémenté. Notice/consent `draft-2`, privacyNoticePublished=false, policy et approval records draft/pending, processorReview/ownerApproval non approuvés, scannerEnabled=false. Les secrets sont déclarés en `secret_text`, mais leur valeur runtime n'est pas prouvée par les metadata. **Ne jamais les lire ou exposer.**
- **ClamAV synthétique GitHub Actions validé** le 11 Desambra, [run 48780839319, attempt 2](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48780839319), clean et EICAR. C'est **un test synthétique**, pas l'analyse de média pilote privé. Le workflow privé `.github/workflows/private-media-scan.yml` a un `if` sur `main`, des vars/consents et processor gates; GitHub Actions doit rester réservé au CI/dev/test tant qu'aucune permission contractuelle explicite d'usage marketplace n'est établie. **Ne pas contourner les gates**; étudier un processeur de scan approprié plutôt que déclarer success un transfert non autorisé.
- **Séparation nette des états:** Upload privé = VITA; scan réel = NON FAIT; modération/publication = NON FAIT; paiements/retraits/crypto live = DISABLED. Consentement à l'upload ne remplace pas approbation des conditions de traitement international. Ne pas créer de référence d'approbation fictive. Ne pas merger, publier, déployer production, changer des secrets, payer ou déplacer de l'argent sans autorisation explicite.
- **Traçabilité durable :** preuves détaillées relues dans le registre privé du projet; ne jamais copier les identifiants, noms de fichiers ou chemins de rapports privés vers GitHub public.
- **NEXT exact:** 1) Ne pas relancer le ClamAV synthétique / billing déjà résolu; 2) établir le processeur de scan autorisé et les records de gouvernance, compléter notice/droits/rétention/base légale; 3) implémenter scan réel ciblé avec consentement courant, isolation et attestation, tests; 4) modération Admin après scan clean, jamais approbation anticipée; 5) persistance catalogue/achats et tests régressifs; 6) garder finance live désactivée.
- **Mise à jour ChatGPT Project:** le fichier Git `CHATGPT_PROJECT_INSTRUCTIONS.md` n'est pas en soi le champ « Instructions » du Project ChatGPT. Ne jamais affirmer que le champ ChatGPT a changé sans preuve d'une sauvegarde/relecture dans son interface. Si le champ reste inaccessible, signaler `BLOCKED UI` et fournir le texte à synchroniser; continuer les tâches Git indépendantes.

---

## Checkpoint prioritaire — orange-or chromé, noir absolu et mini-switch, 11 décembre 2026

Ce checkpoint remplace les états UI antérieurs ci-dessous. **Code applicatif : [`c93f00b289b223d4d4b8c38d77fca5261e6b0181`](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/commit/c93f00b289b223d4d4b8c38d77fca5261e6b0181)**, branche `fix/ops-agent-current-preview-origin-20261210`, [PR #170](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/pull/170) draft/non fusionnée. Main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` inchangée. Cette continuation vérifie et applique le code déjà enregistré ; **aucun nouveau changement de logique runtime**.

### Interface et vérifications

- Fond de page sombre `#000000`, cartes `#080808`, accent orange-or `#FFB323` et dégradé chromé à cinq étapes ; texte sombre sur les actions dorées. Le mode clair et les couleurs métier restent disponibles. Assets versionnés `20261211-gold-v3`.
- Mini-switch soleil/lune SVG : piste **42 × 22 px** dans une cible tactile **44 × 44 px**, `role="switch"`, `aria-checked` synchronisé avec le thème effectivement affiché. Le clic bascule Clair/Sombre ; **Automatique reste dans Espaces → Apparence** et suit le système. Seule la préférence `an-theme` est persistée.
- **[Linux CI 48853202545](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202545)**, job `150223929113` : completed/success, **466/466 tests**, zéro échec ; vérifications SQLite/ledger, syntaxe et build réussies.
- **[Browser QA 48853202562](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202562)**, job `150223929040` : completed/success, **9/9 largeurs** — 320, 360, 390, 430, 768, 1024, 1366, 1920 et 2560 px, Chromium 159.0.8154.6. Switch, fond noir, Auto/système, catalogue, filtres, fiche, launcher/focus, membre/vendeur, Admin synthétique et récupération après erreur vérifiés.
- Contrastes ciblés : assertions **≥ 4,5:1** réussies sur couleurs calculées, transparences et étapes des gradients. Les ratios individuels ne sont pas journalisés en cas de succès ; ne pas inventer de minimum mesuré. Ce contrôle n'est pas un audit WCAG complet.
- **20 captures synthétiques**, [artifact 16558328054](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202562/artifacts/16558328054), ZIP SHA256 `b0f38df74f488c0df748859689705fc75c6350bd808a36cd1017169c8664ac32`. Elles utilisent des fixtures loopback ; aucune connexion, donnée privée ou mutation externe réelle n'est prouvée par cette QA.

### Preview et intégrité

- **[Preview stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev/)** : déploiement `07f5d751-7969-4bbf-8e5d-f4b3ffc2080e`, source c93f00b2, environnement Preview, branche `scan-mainline-preview`, alias stable relu dans la réponse Cloudflare. Étape **deploy success à 19:24:08.5029 UTC / 22:24:08 Madagascar**. Les autres étapes du déploiement manuel restent idle/active ; elles ne sont pas présentées comme réussies.
- **Smoke HTTP stable à 19:26:57 UTC / 22:26:57 Madagascar : 9/9 statuts attendus.** Accueil, deux CSS, JavaScript UI, manifest, health et catalogue : HTTP 200 ; `/api/me` et `/api/admin/moderation` sans authentification : HTTP 401. Health `ok:true`, D1/B2/Turnstile configured, dispatch `github-actions-queue`, paiements disabled ; catalogue `items:[]`. `mediaScanner:not-configured` décrit l'absence du binding permanent, sans invalider le dispatch GitHub Actions.
- Les **quatre assets CSS/JS/manifest** relus correspondent exactement aux SHA256 de la source c93. Le HTML livre la version `20261211-gold-v3` et le switch ; la comparaison isole exactement 214 octets injectés par Cloudflare Pages Analytics. Hors ce script analytique ajouté à la réponse HTML par Cloudflare, le document correspond à la source ; aucune configuration Analytics n’a été modifiée.
- **Revue navigateur publique stable réussie :** fond sombre `rgb(0,0,0)`, `backgroundImage:none`, accent `#ffb323`, dégradé à cinq étapes, bouton 44 × 44 px et piste 42 × 22 px, rôle switch et `aria-checked=true`. La touche Espace bascule en clair (`aria-checked=false`, fond `rgb(250,250,250)`), avec focus visible, outline solide de 3 px `rgb(135,88,0)` et offset de 3 px. Espaces → Apparence → Automatique sélectionné suit le système clair ; Sombre puis Escape restitue le focus à `launcher-toggle`. Viewport 1363 px / scrollWidth 1348 px : aucun débordement horizontal. Catalogue public vide observé, sans nouveau login authentifié.
- Captures publiques c93 : [accueil sombre](docs/ui-chrome-20261211/accueil-sombre-stable.jpg) · [accueil clair](docs/ui-chrome-20261211/accueil-clair-stable.jpg). La livraison CSS sur cette Preview stable est vérifiée ; aucun nouveau blocker de livraison identifié.
- Snapshot isolé sans `.git` : **199/199 blobs** identiques à l'arbre Git `f5fbd725f1c0177c82318c6da1df6b3dd3f6e46e`. Package : **61 runtime + 2 build inputs**, **49 backend/config inchangés**, routes et bundle Worker identiques au stable abe4d8a7. Bundle 357 911 octets, SHA256 `322920fdd8d7b7bf6c66ab29f3afdcc4f978f91cf5a221d787143cefce6c24d7` ; 11 assets, aucun nouvel asset ajouté/supprimé. Aucun travail local existant écrasé.

### Diagnostic et limites

Les deux runs annoncés « in progress » sont terminés avec succès : aucune relance identique ni nouveau blocker de billing. Conserver le correctif reduced-motion `transition:none!important` et l'attente de deux frames avant mesure, qui avaient résolu le contraste transitoire de l'ancien thème.

Safari, Firefox, téléphone physique et installation PWA restent non vérifiés. Aucun nouveau login Google/Admin réel, transfert privé, changement auth/RBAC, secret, paiement, retrait, merge ou déploiement Production pendant cette continuation. Les déploiements Production automatiques restent désactivés. [Runbook UI actuel](docs/ADAPTIVE_UI_RUNBOOK_FR.md).

[Rapport technique et mesures](docs/ui-chrome-20261211/verification.json).

---

## Checkpoint prioritaire — interface adaptative appliquée, 11 décembre 2026, 19:43 Madagascar

Ce checkpoint remplace l’état UI f53d82ad ci-dessous. **Code déployé : `f70b267f68fdbb779af1128f2dc0618cf3429225`**, après `0e7ee081f34308b2a0c183525a4a3ebeeaf3eb62`. Les améliorations des commits c509b787 et 5b96160 étaient déjà poussées et déployées automatiquement malgré la rupture de continuation précédente; ne pas les recréer ni rejouer leur update_ref.

### Interface livrée et limites

- Trois thèmes **Automatique / Clair / Sombre**, choix visuels dans Espaces → Apparence, suivi du thème système en mode automatique. Seule la préférence `an-theme` est conservée sur l’appareil.
- Launcher : **9 raccourcis visiteurs**, plus Équipe pour les rôles serveur autorisés. Explorer, Bibliothèque, Profil, Portefeuille, Parrainage, Activité, Créer, Bien démarrer, Apparence; navigation directe vers les sections, fermeture des dialogs et focus cohérent.
- Profil en lecture seule : vrai nom/rôle serveur, indication visiteur, accès à bibliothèque/portefeuille/création. Aucun nouvel enregistrement de credentials, logout ou mécanisme de session ajouté.
- Header allégé : Google et Turnstile sont dans un bloc dédié hors du header sticky, masqué après connexion. Widget login compact à ≤380px, normal au-delà; vendeur compact à ≤980px. Même validation, mêmes actions et callbacks.
- Navigation basse mobile, contrôles tactiles de 44px, zones de sécurité, grilles adaptatives, thèmes appliqués aux vues membre/vendeur/équipe et aux dialogues. Identité bleu nuit/vert pétrole/ivoire/menthe/cuivre, logo et scène 3D CSS du checkpoint précédent conservés et harmonisés avec ces composants.
- Catalogue : filtres format/budget et tri sur les **contenus déjà chargés**, portée explicitement indiquée; remise à zéro, états vide/erreur/chargement et Réessayer. FAQ native et raccourcis de sections.
- Fiche produit : format, description, liste numérotée et statistiques sémantiques dérivées des métadonnées réelles. Aucun avis, produit, vente, compteur ou couverture réelle inventé.
- Dépôt vendeur : progression fondée sur les octets reconnus, reprise des parties déjà envoyées, finalisation distincte; succès seulement après confirmation `media.id`. Les informations de scan/consentement et les gates restent en place. Aucun fichier réellement transféré pendant cette validation.
- Pas de nouveau service de notifications, progression de lecture persistante, lecteur enrichi ou formulaire vendeur à étapes bloquantes. Les quatre étapes visibles décrivent le parcours. Installation PWA sur appareil, Safari et Firefox non vérifiés ici.

### Diagnostic et vérification

- La première QA navigateur du commit 5b96160 a échoué sur un **sélecteur Playwright trop large** (`.product-card` → 3 éléments). Installation du navigateur réussie; aucun nouveau problème billing/spending limit. Helper corrigé et réexécuté avec succès.
- Revue source : couleur de focus masquée par la spécificité CSS et focus perdu après Escape du menu corrigés. Revue visuelle 390px : mots « Automatique » et « Fermer » trop comprimés; corrigés dans f70b267, assertions de ligne et nouvelles captures conformes.
- Suite locale complète sur 0e7ee081 : **466/466**, zéro échec/ignoré; build et invariants SQLite/ledger réussis. Sous-ensemble UI/auth intégré 28/28. Correctif final f70 : sous-ensemble 23/23, build/syntaxe/analyseCSS réussis.
- **CI exacte f70b267 : [Linux push 48827547274](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48827547274), logs job 150132799757 relus : 466 tests, 466 pass, 0 fail, 0 skipped; migrations SQLite en base temporaire, invariants financiers, syntaxe et build réussis.**
- [Browser QA push 48827547385](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48827547385), job 150132800874 : **9/9 largeurs** : 320/360/390/430/768/1024/1366/1920/2560px sous Chromium 159.0.8154.6. Thèmes, filtres, fiche, launcher, focus, profil, membre/vendeur; rôles Admin synthétiques 390/1366, récupération503→Réessayer. Données loopback synthétiques, réseau externe bloqué, aucune mutation réelle. Fin 19:40:43 Madagascar.
- Linux PR 48827561099, Browser PR 48827561082 et Operations Agent PR 48827561220 : **completed/success** sur le même code.
- 20 captures synthétiques téléchargées et vues ciblées inspectées; [artefact 16545381946](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48827547385/artifacts/16545381946), ZIP SHA256 `99ce29bca3a6e3b55d5b3349ff14e9489e0099df11a9bc7270d2f22b9f14ee4c`. Copie durable d’un écran de préférences dans docs; reste des captures soumis à la rétention GitHub de 7 jours.
- Navigateur public stable : accueil, launcher et fermeture Escape observés; préférence et focus également exercés sur le Preview PR. Stable relu avec assets `20261211-adaptive-v3`, largeur 1363px et scrollWidth 1348px, catalogue réel vide. Aucun nouveau login Google réel revendiqué; l’ancien onglet n’a pas été rechargé.

### Preview et Git

- **URL stable : https://scan-mainline-preview.academie-numerique-preview.pages.dev/**
- Déploiement **`f3668679-f0b0-447a-9f65-5eb14ca54353`**, source f70b267, branche `scan-mainline-preview`, environnement Preview, étape deploy **success à 19:41:55.589 Madagascar /16:41:55.589Z**. Déploiement manuel : les autres étapes idle/active ne sont pas qualifiées de success.
- Health public relu à **19:43:01.320 Madagascar /16:43:01.320Z** : `ok:true`, D1 configured, Turnstile configured, B2 configured, dispatch github-actions-queue, paiements disabled. `mediaScanner:not-configured` décrit l’absence du binding permanent; ne pas le confondre avec l’échec du scanner GitHub Actions.
- Package final : **61 runtime + 2 build inputs** vérifiés aux SHAs Git, 11 assets / 365 902 octets. **49 fichiers backend/config identiques** au package stable f53; code Worker identique après normalisation d’un seul commentaire généré, seul main_module varie en metadata. Bundle 357 911 octets, SHA256 `322920fdd8d7b7bf6c66ab29f3afdcc4f978f91cf5a221d787143cefce6c24d7`.
- Assets réutilisés depuis le Preview automatique exact f70, `0a50096a-55dc-4d21-b170-ca76ab790802`; aucun nouveau transfert d’asset pendant le déploiement stable, aucun secret lu/créé/modifié.
- Branche source **fix/ops-agent-current-preview-origin-20261210**, PR#170 **draft/non fusionnée**. Main **`fbc4f4c636b1e325186c299e53b2c95fbe7c4567`** inchangée, production automatique false. Snapshot local isolé sans métadonnées Git; tous les fichiers repris sont comparés aux blobs distants, aucun dirty work utilisateur écrasé.
- Captures de la vraie Preview : [accueil](docs/ui-20261211/accueil-stable.jpg), [launcher](docs/ui-20261211/launcher-stable.jpg). [Préférences mobile sur données synthétiques](docs/ui-20261211/preferences-mobile-synthetiques.png).

### Suite

Aucun blocker de livraison identifié pour cette UI. Le catalogue public demeure vide; la préparation du premier produit et les conditions de transfert/scan privé restent des travaux distincts. Ne pas relancer les anciens diagnostics Google400, secret Turnstile ou billing sans nouvelle preuve. Pas de média vendeur/média pilote privé transféré, migration distante, paiement, retrait, merge ou Production pendant cette session.

Voir [runbook UI adaptative](docs/ADAPTIVE_UI_RUNBOOK_FR.md) pour les commandes et limites de vérification.

---

## Checkpoint prioritaire — accueil, identité visuelle et accès rapides, 11 décembre 2026

Ce checkpoint décrit la refonte UI demandée par le propriétaire. Le **code applicatif déployé est `f53d82ad7ca358a7586cceb08c2c7e80d12c4796`**. Le dernier checkpoint Google/Turnstile/Admin ci-dessous reste valide pour les parcours authentifiés; aucun nouveau login n'a été demandé et l'ancien onglet Admin a été conservé sans rechargement.

### Historique UI réconcilié

- Les premières améliorations commencées le 8 décembre ont bien été intégrées le **9 décembre**: [PR #122](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/pull/122), merge `ddd5abeb8c04e1a7d2eb7db1f6938b3953f1de61`, puis [PR #125](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/pull/125), merge `886600cd5cebe018494c7e69d0d95ece915bf9f4`. Les anciennes PR #118/#120 sont remplacées; ne pas les rouvrir ni les fusionner à nouveau.
- Avant cette reprise, les blobs premium-theme, ui-enhancements, logo et manifest étaient exactement identiques au checkpoint du 9 décembre; le header et l'accueil aussi. Le thème, les reliefs CSS et le launcher PWA étaient présents, mais le travail précédent avait conservé la structure de l'accueil.
- Défauts observés avant correction: le logo `href="#"` ne sélectionnait pas le Catalogue depuis Modération; l'absence de tout produit public était présentée comme une recherche sans résultat.

### Changements livrés

- Nouvelle composition d'accueil avec fond bleu nuit/vert pétrole, ivoire, menthe et cuivre; titre français, scène de livre/document/vidéo en perspective CSS, boutons avec relief au survol et à l'appui, formats, parcours et espace créateurs.
- Logo vectoriel A/livre ouvert renouvelé, icônes PNG192/512 générées et vérifiées; cohérence du manifest et du thème clair/sombre. Le nom Académie Numérique reste un working title.
- Bouton **Espaces** et dialog natif **Vos accès rapides** vers Catalogue, Mon espace, création et équipe. Fermeture avant navigation, Escape et restitution du focus; aucun nouveau droit d'accès.
- Logo et liens de pied de page retournent à l'accueil sans reload; `aria-current` suit la vue. Le skip-link vise le main visible pour toutes les vues. Défilement et transitions respectent reduced-motion.
- États distincts: **Le catalogue prend forme**, recherche/filtre sans résultat et service indisponible. Aucun produit, avis, chiffre de ventes ou contenu de démonstration inventé.
- Launcher **Installer** conservé: il apparaît seulement si le navigateur fournit `beforeinstallprompt`. Aucun service worker/cache offline ni installation effective sur un appareil n'est revendiqué.
- Huit assets publics modifiés; fonctions serveur/config/wrangler conservés. Le rendu 3D est une composition CSS légère, sans dépendance WebGL/Three.js.

### Validation

- `node --test tests/*.test.mjs` → **457/457 PASS**, 0 fail, 0 skipped. Sous-ensemble UI/Google/Turnstile/launcher/catalogue: **25/25 PASS**. Cinq tests comportementaux nouveaux exécutent le vrai code navigation, dialog, reduced-motion, empty states, approved-only et escaping.
- `npm run build` → exit0; syntaxe JS vérifiée. CSS analysé par esbuild → **aucun warning**; HTML sans ID dupliqué ni asset manquant. Revue indépendante: erreur de remplacement CSS footer corrigée avant commit; skip-link corrigé et padding très petit écran ajusté.
- [Linux CI push 48812400918](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48812400918): **SUCCESS**, logs relus **457/457**, invariants SQLite/financiers, syntaxe et build réussis. [Linux PR 48812410892](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48812410892) et [Operations Agent 48812409733](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48812409733): **completed/success** sur ce même commit.
- Browser réel: clair/sombre observés, dialog ouvert/fermé, Escape → focus launcher, raccourci Mon espace → vue correcte et dialog fermé, clic logo → Catalogue, recherche sans résultat puis effacement → catalogue réellement vide. Largeur CSS1363px: aucun débordement horizontal. La page stable a ensuite été rouverte dans l'onglet de revue et son catalogue a terminé le chargement.
- **Limite de QA mobile:** les règles 980/620/360px et le menu ont été revus/testés en code; aucun rendu téléphone réel n'est revendiqué. Le navigateur n'expose pas de redimensionnement documenté et a refusé l'URL `file:` de la fixture locale de contrôle (protocole autorisé HTTP/HTTPS uniquement). Aucun contournement ni publication de cette fixture. Vérification visuelle mobile encore à effectuer avec un environnement autorisé.
- Capture publique du même code UI: [aperçu accueil](docs/ui-accueil-20261211.jpg). Aucun credential, compte privé ou contenu vendeur dans l'image.

### Preview et sauvegarde

- Preview automatique de la PR: `be13f2c0-9023-4226-a7ca-b41552c1c808`, source f53d82ad, deploy SUCCESS.
- Preview stable: **https://scan-mainline-preview.academie-numerique-preview.pages.dev/**, déploiement **`be1a782c-cbda-4e7e-8d72-5d0dd99c7caf`**, source f53d82ad, étape deploy **SUCCESS le 11 décembre à 18:26:52 Madagascar (15:26:52.461851Z)**. Déploiement manuel: ne pas qualifier les autres étapes idle de SUCCESS.
- Package isolé: **60/60 runtime files**, 8/8 assets source et 2/2 build inputs relus dans Git; 10 assets statiques / 312031 octets. Aucun nouvel asset à envoyer, tous déjà présents après le Preview automatique. Bundle SHA256 `e8ce705e5367216c8bfa951a5f157f29196f7e209bb4b2d60be35dd2e2eb37a9`. Le bundle ne diffère du backend précédent que par un commentaire/nom de module générés par Wrangler; code exécutable et configuration identiques.
- Health stable relu à **18:28:36 Madagascar (2026-12-11T15:28:36.079Z)**: `ok:true`, D1 configuré, **Turnstile configured**, B2 configuré, dispatch **github-actions-queue**, paiements désactivés.
- Branche **fix/ops-agent-current-preview-origin-20261210**, PR#170 draft/non fusionnée, main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` inchangée. Snapshot local sans métadonnées Git; aucun reset/pull/clean/overwrite de travail utilisateur. La première création de commit a rencontré un échec interne de review; une reprise du même contrôle a accepté le commit, sans contournement.
- **Suite fonctionnelle inchangée:** premier produit réel et preuves de scan privé à finaliser; catalogue public vide. Aucun fichier vendeur/média pilote privé transféré, paiement, wallet, retrait, merge ou Production déployé pendant cette refonte.

## Checkpoint prioritaire — Google, Turnstile et parcours Admin vérifiés, 11 décembre 2026

Ce checkpoint remplace les blockers Google/Turnstile des essais précédents. Le navigateur existant et le même document applicatif ont été conservés; l'application affiche **CONNECTÉ** et **Connexion réussie** après validation réelle.

### Connexion et secret Turnstile Preview

- Le formulaire sécurisé ChatGPT a présenté le compte Google déjà mémorisé et reçu le choix du propriétaire. Aucun mot de passe ou OTP n'a été redemandé lors de ces reprises par le compte mémorisé; aucune valeur de credential n'a été lue ou enregistrée dans les rapports.
- Le nouvel essai après l'ancien Google400 atteignait `/api/me` puis échouait en **503**, message exact **« Service de vérification momentanément indisponible. »**. Le call path valide d'abord le Google JWT, puis Turnstile; ce message identifie la branche Turnstile et non Google JWKS. Le runtime Preview ne recevait pas de secret Turnstile non vide, alors que les métadonnées contenaient son nom.
- Diagnostic ajouté au commit **`a2993c022304f71abb7c0299ce2ac03e6e3613da`**: `/api/health` expose uniquement `turnstileServerVerification: configured | not-configured`, sans secret, longueur, hash, identité, token ou appel fournisseur. Test réel du Preview PR `60de7e69...` à **17:38:09 Madagascar**: `not-configured`. La mutation historique ayant perdu la valeur n'est pas identifiée.
- Après **autorisation explicite du propriétaire dans le chat**, le secret du widget Turnstile existant `academie-numerique-preview` a été transmis **à l'intérieur de Cloudflare** vers `TURNSTILE_SECRET_KEY` chiffré, **Pages Preview seulement**. Aucun nouveau widget/secret, rotation ou valeur affichée. PATCH puis GET metadata relus: autres variables/bindings Preview préservés, configuration Production préservée, déploiements Production désactivés. Le refus antérieur de lecture/comparaison n'est plus un blocker à réannoncer: l'opération autorisée et réalisée était cette restauration ciblée.
- Stable OAuth autorisé: **https://scan-mainline-preview.academie-numerique-preview.pages.dev**, déploiement **`ec316e79-378e-4e4b-b651-5768181b1401`**, source **a2993c0**, étape deploy **SUCCESS à 17:42:31 Madagascar**. Package isolé, 60/60 fichiers runtime vérifiés, build/syntaxe exit0, 10 assets déjà présents; aucun média privé. Bundle SHA-256 `5a05cdef703b74b9918fc1c606d64184f104f8609f01c3edbbcad33b930be61b`.
- Health stable relu à **2026-12-11T14:43:12.918Z / 17:43:12 Madagascar**: **HTTP200**, `turnstileServerVerification: "configured"`, D1/B2 configurés, dispatch `github-actions-queue`, paiements désactivés. Le Google callback suivant, depuis le même onglet et le compte mémorisé, a terminé avec **CONNECTÉ / Connexion réussie**. **Google Sign-In + Turnstile réels vérifiés**; ne plus présenter cette connexion comme non testée.
- La session Google du navigateur reste réutilisable. La session de l'application demeure en mémoire du document et limitée par l'expiration normale du token; aucune persistance après reload/restart ni stockage durable de credential n'est ajouté. Conserver cet onglet connecté pour la suite, sans le recharger inutilement.

### Parcours Admin réellement exercé

- **Mon espace:** les chargements serveur ont terminé; achats/payments en attente/ledger et demandes de retrait vides pour le compte de test actuel. Les retraits restent désactivés tant que les limites quotidiennes ne sont pas configurées. Aucun ordre, retrait, mouvement de wallet ou paiement créé.
- **Devenir vendeur:** message **« Administrateur — première formation autorisée »** visible. Rôle existant retourné par D1, aucune élévation de rôle. Aucun fichier sélectionné ni proposition envoyée.
- **Modération:** vue protégée accessible, file chargée, aucune proposition en attente ni demande de retrait à examiner. Panneaux IA et Operations Agent Admin visibles. Aucune décision de modération, analyse IA ou lecture de média privé.
- **Historique Operations Agent:** GET authentifié réussi avant le premier diagnostic, puis historique final relu avec **2 diagnostics enregistrés**. Le login a été conservé pendant toute la navigation interne.

### Agent des opérations — deuxième root cause corrigée

- Premier diagnostic enregistré **`c0d9d1a4-2cfb-42fd-ae3f-a11376f1df6f`**, **17:46:43 Madagascar**: les trois probes donnaient `httpStatus:null`. Les anciens libellés health/catalogue indisponibles et scanner non configuré provenaient de cet échec de requête; ils ne prouvaient pas une perte de configuration B2/scanner.
- Cause vérifiée dans le code, les settings deployed et le runtime local: `redirect: "error"` était utilisé avec `compatibility_date = "2026-12-08"`, flags vides. [Cloudflare documente](https://developers.cloudflare.com/workers/configuration/compatibility-flags/#reject-redirects-in-fetch) que `fetch_redirect_error` est requis avant le défaut du 22 décembre 2026. Reproducer **workerd 1.20261207.1 / Miniflare 5.20261207.1**, zéro appel externe: sans flag → TypeError avant HTTP; avec flag → Request créée, redirect error conservé.
- Correctif limité: ajout de **`fetch_redirect_error`** dans `ops-agent/wrangler.toml` et exigence de ce flag dans `ops-agent/scripts/verify-config.py`. PATCH ciblé des settings du Worker **`academie-numerique-ops-agent-preview`**, puis GET de vérification: date inchangée, flag présent, origin stable exacte, AGENT_MODE preview, DO namespace **`12c3d644d45141d88ef589d8fb68a5d7`** conservé, workers.dev et preview URLs **false**. Aucun code upload, migration, namespace, cron ou endpoint public créé. Un premier examen automatique a expiré sans appliquer la mutation; lecture de contrôle puis une seule nouvelle tentative acceptée.
- Un seul nouveau diagnostic après le correctif: **`d89514df-7ae8-475e-bc56-5b7e2ec4cb9c`**, **2026-12-11T14:54:44.776Z / 17:54:44 Madagascar**. **Health200, config200, catalogue200**, tous `endpointOk:true`; D1 et B2 configurés, scanner `github-actions-queue`, paiements disabled. **Seul blocker restant de ce diagnostic: `catalogue_empty`**, publicProductCount0. Les notes de paiement désactivé et de préflight scanner non observable ne sont pas des pannes.
- Historique rechargé via GET: les deux références sont présentes. Le statut global reste **degraded** à cause du catalogue vide; ne pas le renommer PASS ni prétendre que le scanner de médias réels ou un paiement a été testé.

### Tests, Git et suite

- `node --test tests/health.test.mjs` → **9/9 PASS**.
- `node --test ops-agent/tests/readiness-audit.test.js tests/admin-operations.test.mjs` → **14/14 PASS**. Config verifier PASS; fixtures de config sans flag ou avec le flag d'annulation rejetées. Reproducer workerd avant/après exit0, zéro réseau.
- CI du code Pages **a2993c0**: [Linux push48804327023](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48804327023), [Linux PR48804336093](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48804336093) et [Operations Agent48804336081](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48804336081): **completed/success**. Consulter les nouveaux runs du commit de ce checkpoint pour sa CI; ne pas attribuer les anciens runs à un autre SHA.
- Branche **`fix/ops-agent-current-preview-origin-20261210`**, PR#170 draft/non fusionnée; main **`fbc4f4c636b1e325186c299e53b2c95fbe7c4567`** conservée. Snapshot local sans métadonnées Git, pas un checkout déclaré propre. Le code Pages runtime de ce checkpoint reste celui de a299; les changements suivants concernent la configuration Ops et ce journal.
- **NEXT:** préparer le premier produit et les validations de scan privé/publication dans le parcours Admin maintenant accessible. Les gates de consentement/notice/processor, l'approbation de fichiers réels et les contraintes d'usage du runner restent distinctes du self-test ClamAV GitHub déjà réussi. Aucun média réel, média pilote privé, paiement live, retrait, Production publish ou merge n'a été effectué.

## Checkpoint prioritaire — Google 400 après consentement, 11 décembre 2026

Ce checkpoint remplace le dernier état Google « Something went wrong » ci-dessous. La connexion et le parcours Admin restent non validés.

- Le propriétaire a rempli les formulaires sécurisés ChatGPT, approuvé la vérification sur son appareil et atteint le consentement Google. Après Continuer, l'onglet Google affiche `accounts.google.com/gis_transform`, **HTTP 400**, « The server cannot process the request because it is malformed. It should not be retried. » L'application reste **NON CONNECTÉ**. Aucune valeur de credential ni donnée de requête OAuth n'a été collectée dans ce diagnostic.
- Cause précise **non prouvée**. Ne pas transformer ce constat en diagnostic d'origin mismatch, de mot de passe invalide, de token expiré ou de refus Turnstile. Ne pas rejouer la requête rejetée ni ajouter l'URL interne Google `/gis_transform` aux redirects applicatifs.
- Contrôle HTTP en lecture seule à **2026-12-11T14:13:34Z / 17:13:34 Madagascar**: Preview stable `https://scan-mainline-preview.academie-numerique-preview.pages.dev`, `/`, `/api/config` et `/assets/app.js?v=ops-agent-preview-20261210` répondent **200**. Client Google public conforme au client attendu; Turnstile configuré; paiements sandbox et BSC désactivés. HTML et JS: `Referrer-Policy: strict-origin-when-cross-origin`, pas de header CSP/COOP/COEP présent. Le `no-referrer` de l'API JSON ne décrit pas la politique de la page HTML.
- JavaScript servi identique au blob **`9f7b8d000e36373f5d1a80f4eee244dbaa5a295b`**. GIS est initialisé une fois avec `client_id` et un callback JavaScript; aucun `login_uri`, `redirect_uri` ou `gis_transform` construit par le projet. Cela ne remplace pas une vérification du résultat OAuth réel.
- **Correctif séparé:** suppression du suffixe dupliqué après le `src` du script module dans `public/index.html`. Ancien blob `94f1c7be16a0a3ff940ce47f51b9be3eccc753fc`, nouveau blob **`7edb7a9440bc1446e15d2a0ac18c5d3c4fc3cb5a`**. HTMLParser et lxml trouvent désormais exactement les attributs `type` et `src`; l'ancienne balise conservait déjà le bon src. Ce défaut HTML n'est donc **pas une cause démontrée du Google 400**. Le contrôle live ci-dessus précède le déploiement de ce correctif.
- Validation ciblée: `node --test tests/google-signin-ui.test.mjs tests/google-auth.test.mjs` → **28/28 PASS**, zéro échec. Le callback Google des tests UI est simulé; aucun verdict E2E Google/Admin n'en est déduit.
- CI du parent **`403244ae37626088af5ff90c4644f6a7b90a88fe`**, relue: [Linux push 48793563117](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48793563117) **SUCCESS, 450/450 tests**, invariants financiers SQLite, syntaxe et build; [Operations Agent 48793571098](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48793571098) **SUCCESS, 6/6**, configuration Preview et dry-run Wrangler. Les anciens refus de démarrage ne sont pas des blockers actuels pour ces runs.
- Branche `fix/ops-agent-current-preview-origin-20261210`, PR #170 draft/non fusionnée, main inchangée `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`. Snapshot local sans métadonnées Git; ne pas le présenter comme un checkout propre. Correctif limité au HTML et à ce journal, sans modification auth/RBAC, permissions OAuth ou headers. Aucun transfert de média réel ni activation de scan privé.
- **Suite:** conserver le diagnostic Google et reprendre par une nouvelle connexion explicitement initiée dans l'application par le propriétaire, jamais par un rechargement de l'ancienne URL Google rejetée. Vérifier ensuite le callback, Turnstile et les vues Admin avec la session en mémoire avant de conclure.

## Checkpoint prioritaire — GitHub public et verdict moteur, 11 décembre 2026

Ce checkpoint remplace les anciens blocages de runner/ressources locales ci-dessous pour les tests scanner. Le propriétaire a explicitement demandé le dépôt public et GitHub Actions comme hôte du scanner, sans charge antivirus sur Android/Termux.

### Publication et sécurité vérifiées

- `pascalnanousympathie-alt/digital-learning-marketplace`, ID `1480220038`: passage **private → public**, champ `private=false`, GitHub `updated_at=2026-12-11T13:27:48Z` (**16:27:48 Madagascar**). PATCH autorisé, GET authentifié puis GET anonyme **HTTP 200/public** relus. Default branch main, code et HEAD de la branche préservés. Aucune modification de facturation ou abonnement.
- Revue préalable dans un miroir Git temporaire isolé: **1 591 commits, 325 refs, 1 679 blobs / 64 093 241 octets**. Aucun nom de fichier de secret, dump ou média privé trouvé. Les 262 correspondances de patterns sont des fixtures de tests et deux adresses publiques de smart contract, pas des credentials opérationnels. Revue source courant 184 fichiers. L'historique contient des coordonnées de compte du propriétaire; aucune réécriture d'historique effectuée.
- Logs échantillonnés des workflows sensibles: six runs disponibles contrôlés sans candidat credential, trois archives HTTP 404; ne pas présenter cette revue comme une lecture des 2 700 runs. Artifacts distants: **0**. Permissions Actions par défaut `read`, approbation des PR par Actions `false`. Aucun secret chiffré n'a été publié.

### ClamAV réel sur GitHub — SUCCESS

- [Run **48780839319**](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48780839319), workflow `449766485`, **tentative 2**, job **150008252347**: run/job **SUCCESS**, **9/9 étapes SUCCESS**. Une seule relance après la publication; le job a effectivement démarré, installé ClamAV et actualisé les bases officielles.
- Preuve log à **2026-12-11T13:28:33.536Z / 16:28:33 Madagascar**: clean conforme et EICAR détecté, **ClamAV 1.5.5**, base **28208** datée `2026-12-11T06:28:04.000Z`. Runner GitHub Ubuntu; l'ancien mot « Local » dans le message du script ne désigne pas Termux.
- Commit réellement exécuté: **`9d81c2ed90b032e8338e43623874ee8b09f9e971`**. Les trois entrées sont identiques au checkpoint **`25715f2fc7dab7e2373389d9d10295fe426aad59`**: workflow `51b88314e8fad08b65a1fc0d06673b92148a4a66`, selftest `9cf80228775949fa77afabf31186108b1243d74e`, lib `4f17a0fdbafe1fd32b81559b1e138bc444e59462`.
- Zéro scan Termux dans cette reprise, zéro fichier vendeur, objet B2, claim, callback ou dispatch applicatif. Le refus de démarrage antérieur est résolu pour ce run; ne plus demander d'augmenter le budget GitHub pour ce résultat prouvé. Ne pas extrapoler ce succès à des jobs non exécutés.
- [Runbook GitHub](docs/GITHUB_SCANNER_RUNBOOK_FR.md) ajouté; runbook local annoté comme diagnostic historique/facultatif. Les ressources du téléphone ne sont plus un prérequis de la voie choisie. Les contrôles de consentement et de processeur du workflow réel restent nécessaires; aucune activation de scan privé n'est déduite de ce self-test logiciel.

### Google/Admin et suite

- Le formulaire Google a été présenté directement via l'authentification sécurisée ChatGPT; résultat de soumission `submitted`. La page Google a ensuite affiché **« Something went wrong. Sorry, something went wrong there. Try again. »** avec bouton Restart. Erreur de site constatée, cause précise non prouvée; pas de diagnostic inventé de mauvais mot de passe, d'OAuth origin ou de blocage bot.
- Aucune répétition automatique de cette erreur; navigateur conservé pour reprise humaine. Le parcours Admin reste non vérifié. Après connexion, conserver l'onglet application sans rechargement (identité en mémoire), vérifier Mon espace, éligibilité vendeur, Modération et Charger l'historique de l'Agent.
- Tests ciblés cette reprise: Auth/GoogleUI/Turnstile/Admin **49/49 PASS**; selftest/lib simulés **15/15 PASS**. Ils sont distincts du verdict ClamAV GitHub réel ci-dessus. La suite complète du checkpoint précédent reste 450/450; les changements de cette reprise sont documentaires.
- Branche de travail `fix/ops-agent-current-preview-origin-20261210`, [PR #170](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/pull/170) non fusionnée. Base main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`; application Preview `87365b30...`/déploiement `6836934e...` non modifiés par cette reprise. Aucun merge, déploiement Production, paiement ou transfert de média réel.

## Checkpoint actuel — 11 décembre 2026, PR #170

Ce checkpoint prévaut sur les états historiques ci-dessous. Les autorisations techniques demandées sont données. Le responsable a fourni **[responsable identifié dans la notice dédiée]**, **[contact conservé dans la notice dédiée]**, **[adresse du responsable conservée dans la notice dédiée]** pour les drafts publics; ne plus demander ces faits ni les présenter comme manquants. Aucune rue, code postal ou validation juridique n'est déduite.

### Source et validations

- Code applicatif servi: [`87365b30b12c801cfbc0d7c076d6b6f69339180f`](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/commit/87365b30b12c801cfbc0d7c076d6b6f69339180f), branche `fix/ops-agent-current-preview-origin-20261210`, [PR #170](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/pull/170) draft/non fusionnée. Main reste `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`. Les derniers correctifs du préflight local et les docs n'altèrent aucun des 60 fichiers du runtime vérifiés: aucun nouveau déploiement applicatif requis pour ces changements.
- Notice/consentement **draft-2** avec coordonnées réelles fournies; payload UI et versions Wrangler alignés, régression utilisant le véritable code UI. Manifest format numérique reste 1; records draft/pending. Les correctifs précédents restent actifs: versions/hashes exacts dans SELECT et UPDATE atomique, refus d'une preuve périmée ou modifiée concurremment, DELETE de complétion upload vérifié à l'index 5, consentement explicite exigé aussi par readiness, reprise Google/Turnstile et routes internes Admin Agent.
- Validation locale intégrée **450/450 PASS**, zéro échec; préflight **20/20**, build applicatif PASS. Tests sur fixtures, sans média réel. Les tests SQLite appliquent les 20 migrations en mémoire; le schéma D1 distant possède déjà les colonnes de consentement, lecture seulement (`rows_written=0`, `changed_db=false`), aucune migration supplémentaire.
- **CI BLOCKED sur le code applicatif actuel:** run [48785852949](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48785852949), check `149985898656`. Annotation fraîche relue avec le contrôle V6: job non commencé pour paiements récents du compte ou limite de dépenses; aucune step/test exécuté. Elle ne distingue pas les deux causes; l'API d'usage 404 ne permet pas de trancher. Preuve `final-v6-6836934e.json` sauvegardée/relue. Aucun rerun identique ni modification de facturation; aucun nouveau verdict ClamAV Linux.
- CI antérieures **distinctes du head actuel**: `00fab3c...` [Linux 48773472667](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48773472667) SUCCESS 409/409; `2ec3455...` [Linux 48777055029](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48777055029) SUCCESS 417/417 + build/invariants, [Operations Agent 48777064127](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48777064127) SUCCESS 6/6 + config/dry-run.

### Preview final et historique de configuration

- Pages **`6836934e-182b-4658-8de9-5c90aa2e473c`**, source `87365b30...`, SUCCESS le 11 décembre à **15:49:55 Madagascar (12:49:55.445099 UTC)**; [alias stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev) confirmé, Production automatique désactivée. Les huit faits publics ajoutés sont relus exacts dans le déploiement: quatre B2, deux versions draft-2, contrôle par fichier true, scanner false.
- Contrôle final à **15:51:57 Madagascar (12:51:57 UTC)**: readiness authentifiée **200 JSON, 25 checks / 13 blockers / ready=false**. Quatre checks B2 vrais, versions notice/consentement draft-2 exactes, contrôle par fichier vrai; `scannerEnabled=false`. App.js **200, 94051 octets**, blob exact `9f7b8d000e36373f5d1a80f4eee244dbaa5a295b`. Deux GET HTTP + un GET GitHub pour l'annotation, zéro mutation; rapport `final-v6-6836934e.json` relu.
- Blockers exacts: `policyStatusApproved`, `privacyNoticeRecordApproved`, `sellerConsentRecordApproved`, `processorReviewRecordApproved`, `ownerApprovalRecordApproved`, `privacyNoticePublished`, `sellerConsentApproved`, `sellerConsentEvidenceReferencePresent`, `processorReviewApproved`, `processorReviewReferencePresent`, `ownerApprovalGranted`, `ownerApprovalReferencePresent`, `scannerEnabled`. Le contrôle technique par fichier vrai ne vaut pas approbation des records.
- **Historique conservé:** V5 `7426502c... @ 735794f...`, à **15:37:12 Madagascar**, readiness 200 / 25 checks / 13 blockers avec **draft-1**. Ce résultat ne doit pas être réétiqueté draft-2. Le V4 précédent avait 21 blockers/24 checks et seulement huit variables publiques; les faits B2 ajoutés au projet disparaissaient du déploiement. La [configuration Wrangler fait autorité pour Pages](https://developers.cloudflare.com/pages/functions/wrangler-configuration/): les seize variables Preview sont désormais versionnées dans `env.preview.vars`, avec les versions courantes draft-2. Dernière queue agrégée lue sur V4: six compteurs zéro; aucun nouvel audit complet répété après V6.

### Worker interne et stockage résolus

- Worker `academie-numerique-ops-agent-preview` actualisé par contenu seul, déploiement **`c416c00d855b4125a7165860bd0955e5`**. Son ancien origin `preview...` différait du setting `scan-mainline-preview...`, provoquant 503; strict guard conservé. Bundle relu exact **8260 octets**, SHA-256 `160903bb97a19c1036753f43bc674a5caf38904feff31acef64be27fb29bdaf3`; Wrangler 4.172.1, tests 6/6, config/syntax/dry-run PASS.
- Namespace SQLite `12c3d644d45141d88ef589d8fb68a5d7`, classe OperationsAgent, migration v1, compatibilité `2026-12-08`, bindings/settings conservés; workers.dev/Preview URLs false, zéro cron/domaine custom. Aucun nouveau Worker/namespace. Le read-back n'est pas un E2E Admin authentifié.
- Status secret Cloudflare Preview/GitHub aligné; ancien 401 résolu. Runner/callback et uploader non-Master restreint `readFiles/writeFiles/deleteFiles` configurés. Clé scanner distincte revalidée à **15:15:18 Madagascar**: `readFiles` seul, bucket `academie-numerique-private`, préfixe `products/`, aucun objet listé/lu/téléchargé. Preflight antérieur [48773472802](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48773472802) SUCCESS. Ne pas recréer les clés ni utiliser l'ancien uploader général; preuve B2 acquise, aucun verdict antivirus déduit.

### Préflight local réel et conditions restantes

- Préparation hors réseau implémentée: `scripts/private-media-scan-local-preflight.mjs`, tests et [runbook](docs/LOCAL_SCANNER_RUNBOOK_FR.md). Un défaut de détection rejetait Android malgré Termux; correctif limité accepte Linux/Android, régressions 20/20. Version exécutée: base applicative `87365b30...` + script blob **`2f7a54a108bed0372633472dbd4e929b81446a50`**, vérifiée avant son commit d'intégration; ce script n'entre pas dans le runtime Pages.
- Diagnostic corrigé à **15:55:33 Madagascar**: Android, Node **26.4.0**, `localPlatformSupported=true`; durée **22,134 s**, exit **1 attendu**, stderr vide. ClamAV **1.5.5**, signatures **28208 fraîches**, FFprobe **8.1.2**; métadonnées base, permissions temporaires et cleanup vérifiés, zéro canary restant. Rapport privé 0600 `local-preflight-android-fix-report.json`, sauvegardé/hashé/relu.
- Mesures: `MemAvailable=912203776` octets (~870 MiB), `SwapFree=20713472` octets (~19,75 MiB), temporaire disponible `5444706304` octets (~5,07 GiB). Les budgets **du projet**, conservateurs, de 4 GiB disponibles/6 GiB temporaires ne sont pas satisfaits; ce ne sont pas des minima absolus du fournisseur. **Neuf blockers locaux**, `scannerReady=false`, `engineVerdict=unverified`; aucune requête réseau, clé, lecture B2, claim ou analyse antivirus. Les anciennes mesures ~838 MiB à 15:11:56 et ~465 MiB à 15:49:56 sont historiques, pas l'état final. L'ancien essai clean/EICAR de 180,28 s n'avait aucun verdict; aucun OOM prouvé ni nouvelle répétition lourde.
- Coordonnées du responsable connues; rétention, base juridique, procédures des droits/retrait et revue du processeur restent à établir. Les records restent draft/pending, les flags de publication/consentement/processeur/approbation false ou absents, scanner false; contrôle par fichier true. GitHub réservé aux fixtures synthétiques pour les scans; un préflight local ne valide ni processeur ni consentement et ne permet pas de réinterpréter les preuves antérieures.
- Dernière lecture navigateur **NON CONNECTÉ**, bouton Google normal, handoff initial préservé; connexion humaine et parcours serveur/Admin E2E encore non vérifiés. Aucune saisie de credentials ni refresh à la place de l'utilisateur.
- Main ne contient ni `.github/workflows/operations-agent.yml` ni `scripts/operations-agent.mjs`: cycle récurrent inactif; les audits exécutés sont ponctuels. Aucun média vendeur réel, fichier média pilote privé, objet B2 ou claim/callback réel traité; aucun merge, changement Production, paiement, wallet, retrait, payout ou suppression.

## Vérification fraîche — Preview HTTP et gates du scanner (10 décembre 2026, 14:35 UTC)

### Preview HTTP — 4/4 PASS
- Déploiement Preview vérifié par l'API Cloudflare : `d800c56c-06f3-49ae-ab94-60af8111828e`, alias `https://scan-mainline-preview.academie-numerique-preview.pages.dev`, branche `scan-mainline-preview`, commit `c285b7765018935ad6220ce13f359746392c1c5e`, étape Deploy SUCCESS.
- Nouveaux GET via Opera, relancés pendant cette session :
  - `/api/health` → HTTP 200; `database=configured`, `storageProvider=b2`, `mediaScanner=not-configured`, `mediaScanDispatch=github-actions-queue`, paiements disabled.
  - `/api/config` → HTTP 200; Papi Sandbox et BSC checkout désactivés.
  - `/api/products` → HTTP 200; `items=[]`.
  - `/api/admin/moderation` sans token → HTTP 401, refus attendu.
- Ces quatre contrôles prouvent la disponibilité HTTP et le refus d'accès Admin non authentifié; ils ne prouvent pas qu'un scan B2 est configuré ou qu'un parcours Admin authentifié fonctionne.
- Comparaison du commit Preview avec le code HEAD main `d06b90b...` : la branche Preview est divergente dans l'historique Git (16 commits ahead / 5 behind), mais les six fichiers du flux scanner vérifiés ont exactement les mêmes blob SHAs sur Preview et main : `functions/_shared/papi.js`, `functions/api/internal/media-scan-claim.js`, `scripts/claim-private-media-scan.mjs`, `scripts/private-media-scan-lib.mjs`, `tests/media-scan-claim.test.mjs`, `tests/private-media-scan-lib.test.mjs`. Ne pas prétendre que les deux arbres entiers sont identiques.

### Configuration du scanner — état réel
- Cloudflare Pages Preview : les noms `MEDIA_SCAN_RUNNER_SECRET` et `MEDIA_SCAN_CALLBACK_SECRET` sont présents comme `secret_text`; aucune valeur n'a été lue.
- Le code `assertReadOnlyB2Authorization` exige strictement : capability unique `readFiles`, un seul bucket dont le nom est `academie-numerique-private`, et `namePrefix=products/`. Toute capability supplémentaire, bucket multiple, bucket différent ou préfixe différent est rejeté.
- La documentation officielle B2 v4 confirme la structure de réponse `apiInfo.storageApi.allowed` avec `buckets[].name`, `capabilities` et `namePrefix`. Une simple option UI « Read Only » ne doit pas être considérée comme conforme sans vérifier la réponse réelle d'autorisation.
- **Non vérifié** : création de la clé scanner B2 dédiée; présence des cinq secrets GitHub Actions (`MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET`, `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, `B2_READONLY_BUCKET_NAME`); variable GitHub `PRIVATE_MEDIA_SCAN_ENABLED`. Le connecteur GitHub disponible ne donne pas accès aux endpoints Secrets/Variables. Les pages Settings ouvertes dans Opera n'ont pas fourni d'arbre d'accessibilité exploitable. Backblaze redirige actuellement vers son écran Sign In.
- L'audit temporaire PR #169 n'a pas produit de run Actions et a été fermé sans merge; aucune modification de main. Ne pas le traiter comme preuve de présence des secrets.
- Le workflow scanner reste fail-closed et conditionné à `main` + `PRIVATE_MEDIA_SCAN_ENABLED=true`. Ne pas activer cette variable avant les gates de confidentialité.
- Aucun job de scan créé, aucun objet B2 lu/téléchargé, aucun callback de scan réel, aucun média vendeur transféré, aucune écriture D1 distante.

### Confidentialité et validation
- Les preuves disponibles ne démontrent pas encore la présence d'une notice de confidentialité/conditions applicables, d'un consentement vendeur explicite et traçable, d'une revue du sous-traitant GitHub-hosted runner ni d'une validation juridique/owner formelle.
- **Blocage obligatoire** : aucun média privé ne doit être envoyé à GitHub Actions avant ces validations. Les tests HTTP publics et les tests synthétiques ClamAV ne remplacent pas ces consentements.
- Aucune clé Master B2 ne doit être utilisée par le runner. La clé scanner doit être une Application Key dédiée avec les restrictions exactes ci-dessus.
- Aucun déploiement Production, paiement, wallet, retrait, payout ou service payant n'a été activé.

---

## État vérifié — 10 décembre 2026, après merge PR #167 et #168

> Ce checkpoint supersède les anciens états Git/CI ci-dessous lorsqu'ils divergent. Il ne modifie pas les anciennes preuves Preview/Production ni les gates humains.

### Git et intégration
- Branche par défaut: `main`; code HEAD avant les mises à jour documentaires: `d06b90b06f3851f2e2f3d51f3425f992ef9b18ab`. Le runbook a ensuite été actualisé par le commit documentaire `ed65ea5d14be2b9e6f6fe54d74e7f9f202e085bc`; le présent checkpoint est lui aussi documentaire.
- PR #167 — tests d'intégration SQLite du catalogue: MERGED, squash commit `af50c8be6c453653ea64fb3621301f0092142171`.
- PR #168 — tests supplémentaires des claims Google ID token: MERGED, squash commit `d06b90b06f3851f2e2f3d51f3425f992ef9b18ab`.
- Pour synchroniser #168 après #167, un merge commit non forcé `2e12ca045c3dcab86951bcfd451b96e585460854` a intégré le commit #167 dans sa branche; compare GitHub indiquait ensuite `ahead_by=2`, `behind_by=0`. Aucun reset, force-push ou rebase.
- Les deux PR ne changent que des tests; aucune logique applicative n'a été modifiée.
- CI post-merge sur HEAD `d06b90b...`, run `48567944959`: **372/372 tests PASS**, 0 fail; SQLite migrations/financial invariants PASS; JavaScript syntax PASS; build OK. Le job HTTP Preview smoke est SKIPPED car réservé au PR #148.
- GitHub main branch metadata confirme le HEAD ci-dessus. Aucun checkout local n'a été fait; le statut d'un éventuel working tree local n'est pas affirmé.

### PR et gates non modifiés
- PR #5 reste OPEN/DRAFT et non mergeable; elle contient la politique de frais de stockage et débit automatique du wallet MGA. Aucun merge, cron, débit ou activation n'a eu lieu.
- Authenticated Admin E2E nécessite toujours Google Sign-In et Turnstile réels; aucun contournement.
- B2 scanner reste bloqué par les prérequis de clé dédiée readFiles/prefix products/, secrets Actions non confirmés, consentement/notice et revue processeur.
- Aucun déploiement Production, paiement réel, mouvement wallet, retrait, payout, accès B2, écriture D1 distante ou modification de secret n'a été effectué dans cette session.
- Les états Preview/Production plus anciens ci-dessous sont des observations historiques; ne pas les présenter comme re-testés le 10 décembre après ces merges.

---

## État vérifié — 10 décembre 2026, après PR #164

> Ce checkpoint prévaut sur les anciens snapshots. Les déclenchements automatiques Production sont désactivés, mais un ancien déploiement ad_hoc marqué Production existe; il n'est pas fonctionnel et ne doit pas être modifié.

### Git, intégration et Preview
- `main` code: `f6592258c7715996bf46a4f646cae9acdedc7bb7` (PR #164 merged).
- PR #142 scanner, #143 Operations Agent, #144 migration 0009/docs, #145 catalogue fail-closed, #146 EPUB/MOBI, #148 HTTP smoke, #153 purge/object-key fix, #155 buyer e-book tests, #156 B2 suffix fix, #159 catalogue aggregate regression tests, #160 auth/RBAC regression tests et #164 scanner mainline Preview alignment sont fusionnées; checkpoints documentaires #147/#149/#150/#151/#152/#154/#157/#158/#161 sont aussi intégrés. PR #140 et #141 sont fermées comme Drafts obsolètes/supersédés.
- CI main après PR #164, run `48559320017`: **362/362 tests PASS**, 0 fail; invariants SQLite/ledger PASS; syntaxe JS PASS; build OK. HTTP smoke Preview PR #148 run `48532140505`: 4/4 PASS.
- Preview EPUB/MOBI: `https://fix-ebook-mime-detection-202.academie-numerique-preview.pages.dev`, deployment `76e079b8-de7e-4f0e-b9c7-a36f2a9b414b`, cinq étapes SUCCESS.
- Operations Agent Preview: alias `https://feat-ops-agent-preview-integ.academie-numerique-preview.pages.dev`; service binding `OPERATIONS_AGENT` limité à Preview. Worker sans `workers.dev`, route publique ou cron.
- Cloudflare: les nouveaux déploiements automatiques Production sont désactivés (`skip_reason=production_deployments_disabled`). Un ancien canonical deployment ad_hoc marqué Production existe: `https://da1f1528.academie-numerique-preview.pages.dev`, créé le 8 décembre 2026 à 05:46 UTC depuis `3dba2b9d137fa176200b96386d9702408f7da067`, cinq étapes SUCCESS. Il n'a pas de binding D1 ni de service Operations Agent; l'audit HTTP historique signalait `/api/products` en 503 faute de DB. Ne pas le supprimer, modifier ou redéployer sans décision distincte.

### Catalogue, médias et modération
- Le fallback fictif `seedProducts` a été supprimé: si l'API D1 échoue, l'interface affiche un état indisponible et ne présente aucun produit de démonstration comme réel.
- EPUB: détection du ZIP local header + première entrée `mimetype`; MOBI: signature `BOOKMOBI` à l'offset 60. Ces formats sont stockés et classés `ebook`; le runner conserve cette catégorie après ClamAV. EPUB/MOBI restent en téléchargement attachment, jamais inline.
- Le multipart upload examine maintenant 80 octets initiaux pour détecter MOBI. La taille totale et les statistiques catalogue proviennent des métadonnées réelles D1, pas de compteurs manuels.
- Les object keys actuels sont liés aux UUID produit/média et restent sans extension; la validation commune accepte aussi les anciens suffixes PDF/MP4/WebM et EPUB/MOBI uniquement avec le MIME correspondant. Le B2 S3 adapter accepte aussi les suffixes EPUB/MOBI. Les tests acheteur confirment que les EPUB/MOBI sont servis en pièce jointe après achat payé, et qu'un achat non payé n'entraîne aucun accès B2. La demande et le processeur de purge Admin acceptent les clés réelles sans extension; la purge reste conditionnée à Admin, produit/média rejetés, absence d'achat payé et confirmation explicite. Aucun objet B2 n'a été supprimé.
- API catalogue public: seuls les produits approuvés sont retournés. Modération Admin: pending/private; le scan clean ne publie jamais automatiquement.
- D1 Preview, lecture read-only du 10 décembre : 2 users; 1 produit rejected; 1 média rejected (PDF); 0 scan jobs; 0 achats; 1 referral code; 0 wallet transactions; 0 retraits; 0 seller storage accounts/invoices. D1 Studio a listé 26 tables; toutes les requêtes de comptage ont `rows_written=0` et `changed_db=false`.
- Les comptes et médias sont persistants dans D1/B2 Preview, mais ces données ne prouvent pas encore un achat réel, une approbation ou un catalogue public.

### Scanner privé
- PR #142 est fusionnée: queue D1, claim atomique, runner GitHub Actions éphémère, ClamAV/FFprobe, callback HMAC; le scan ne déclenche jamais la publication.
- **Preview scanner mainline** : alias `https://scan-mainline-preview.academie-numerique-preview.pages.dev`, deployment `d800c56c-06f3-49ae-ab94-60af8111828e`, branche `scan-mainline-preview`, commit exact `c285b7765018935ad6220ce13f359746392c1c5e`, cinq étapes SUCCESS. `GET /api/health` via Opera = HTTP 200; D1 et B2 configurés, dispatch `github-actions-queue`, `mediaScanner=not-configured` (pas de binding scanner permanent), paiements désactivés. Claim/callback et allowlist Papi utilisent maintenant cet alias mainline; l'ancien alias scanner divergent n'est plus utilisé par ces constantes. Aucun scan B2 réel.
- Cloudflare Preview: noms `MEDIA_SCAN_RUNNER_SECRET` et `MEDIA_SCAN_CALLBACK_SECRET` présents en secret_text; aucune valeur lue. Les noms/valeurs des secrets GitHub Actions et `PRIVATE_MEDIA_SCAN_ENABLED` ne sont pas vérifiables via le connecteur GitHub disponible; les traiter comme non confirmés/non activés.
- Clé B2 dédiée `readFiles` (bucket unique `academie-numerique-private`, préfixe `products/`) non créée; secrets B2 read-only Actions non configurés/confirmés; `PRIVATE_MEDIA_SCAN_ENABLED` non activé selon le dernier état consigné.
- Aucun scan B2 réel, aucun objet B2 lu et aucun média vendeur transféré. Avant transfert: privacy notice/terms, seller consent/contract, processor review et owner approval. Ne jamais utiliser la Master Key.

### Paiements, commissions et retraits
- Commission sur `net_paid_mga = gross - discount`; frais provider séparés.
- Tests: vendeur + affilié 50/25/25; admin product + affilié 50/50; vendeur auto-affilié 50/50; arrondi résiduel vers admin.
- Papi webhook: signature, read-back, sandbox-only, idempotency et posting ledger. Papi refund/chargeback exige une preuve externe Admin et inverse les commissions/ledger; aucun payout automatique.
- Retraits: demandes désactivées sans limites configurées; si activées, état initial `compliance_hold`; `payout: disabled`. KYC/risk/manual review obligatoires.
- Seller storage: migration 0009 restaurée dans Git et déjà appliquée à D1; 1 policy row, 0 seller storage accounts, 0 invoices. PR #5 facturation automatique reste non approuvée; aucun cron/débit/diversion activé.
- BSC checkout désactivé. Aucun paiement réel, mouvement wallet, retrait, payout, auto-recharge ou service payant.

### Auth/RBAC regression coverage
- PR #160 ajoute des tests montrant que les rôles contenus dans les claims Google ne peuvent pas élever un membre; seul le rôle lu dans D1 fait foi.
- Le bootstrap du compte reste idempotent (`ON CONFLICT(auth_subject) DO NOTHING`). Un échec Turnstile est rejeté avant toute écriture D1.
- CI PR #160: 359/359 PASS; CI post-merge main run `48555623657`: 362/362 PASS.
- Ces tests automatisés ne remplacent pas un vrai parcours Google sign-in + Turnstile dans le navigateur.

### Gates humains restants
- Google OAuth origin du nouvel alias `scan-mainline-preview.academie-numerique-preview.pages.dev` non vérifié/confirmé; ne pas supposer que Google Sign-In fonctionnera. Le propriétaire doit ajouter cet origin au client OAuth existant puis effectuer le vrai login + Turnstile; ne pas créer un nouveau client.
- Authenticated Admin E2E non vérifié: Google sign-in et Turnstile réels requis. Aucun bypass OAuth/Turnstile; le smoke HTTP public ne remplace pas cette validation.
- HTTP smoke read-only du Preview: **4/4 PASS** via GitHub Actions run `48532140505` (health, config, catalogue, Admin sans token = 401).
- PR #140 et #141 sont fermées comme branches divergentes remplacées par #143/#144; PR #5 reste Draft/non approuvée et son auto-débit vendeur reste désactivé.

### Prochaine séquence
1. Terminer l'E2E Auth/RBAC avec une session humaine Google + Turnstile; corriger uniquement les défauts prouvés.
2. Exécuter upload privé réel uniquement après clé B2 restreinte et consentement; vérifier inspection, accès Admin et publication après approbation.
3. Tester les commandes, attribution globale, commissions nettes, ledger et réversions en sandbox.
4. Garder live payments, external wallet settlement, withdrawals et Production désactivés jusqu'aux validations légales et à l'approbation dédiée.

---

## État vérifié après intégration — 10 décembre 2026

> Ce checkpoint prévaut sur les snapshots historiques ci-dessous. Il décrit l'état constaté après les merges #142 et #143; il ne constitue pas une autorisation de paiements réels ou de Production.

### GitHub et CI
- `main` au commit `f079936a7236a41bc83a4dc4b6af2e66e129d7fc`; PR #142 (scanner queue) et PR #143 (Operations Agent) fusionnées.
- CI post-merge #1984 / run `48530319537`: **349/349 tests PASS**, 0 fail; invariants SQLite/ledger, syntaxe JavaScript et build PASS.
- Operations Agent CI #32 / run `48530319585`: **5/5 tests PASS**, config Preview-only PASS, Wrangler dry-run PASS (8.07 KiB, gzip 2.56 KiB).
- PR #141 est un ancien Draft désormais remplacé par l'intégration #143; ne pas tenter de fusionner sa branche divergente. PR #140 est un ancien Draft documentaire divergent; les faits D1 importants sont réconciliés dans ce checkpoint. PR #5 seller-storage billing reste non approuvée.

### Cloudflare Preview
- Pages Preview alias de l'intégration: `https://feat-ops-agent-preview-integ.academie-numerique-preview.pages.dev`; deployment `a455b086-7c68-4338-ac84-2dac43f11a8d`, commit `25f76cc13098862045c55cdc1c2a5ca56652b5ab`, cinq étapes SUCCESS.
- Worker `academie-numerique-ops-agent-preview` déployé avec Durable Object SQLite `OperationsAgent`; `workers.dev=false`, aucun route/domain/cron public.
- Pages Service Binding `OPERATIONS_AGENT` configuré dans Preview seulement. Production n'a aucun service binding; `production_deployments_enabled=false`. Aucun déploiement Production effectué.
- HTTP smoke read-only: **4/4 PASS** via run `48532140505`; l'authentification Admin réelle Google/Turnstile reste à valider séparément.

### D1 Preview et catalogue
- D1 `digital-learning-marketplace-preview`: migrations 0001–0019 appliquées.
- État lu en SELECT seulement: 2 users; 1 product (rejected); 1 media asset (rejected, PDF, 695 bytes); 0 media inspections; 0 media scan jobs; 0 purchases; 1 referral code.
- Les données démontrent la persistance des métadonnées, mais pas encore un catalogue public, un achat ou une inspection approuvée.
- Seller storage: 1 ligne de policy settings, 0 seller storage accounts, 0 invoices. Aucun cron, prélèvement automatique ou diversion de commission n'est activé.

### Réconciliation de migration 0009
- D1 Preview confirme `0009_seller_storage_billing.sql` appliquée le 5 décembre 2026; le fichier source était absent de `main`, mais existe dans la branche Draft PR #5.
- Le schéma `sqlite_master` actuel (3 tables, 2 indexes, 2 triggers) correspond exactement au fichier source restauré ici. Ce commit restaure uniquement l'artefact de migration dans Git; il ne lance aucune migration ni écriture D1.
- **Ne pas réexécuter 0009**, ne pas activer la facturation seller, le cron, les prélèvements wallet MGA ou la diversion de commissions sans approbation distincte. La politique financière de PR #5 reste non approuvée.

### Scanner privé
- PR #142 fusionnée: route de mise en file D1, claim atomique, runner GitHub Actions éphémère, ClamAV/FFprobe, callback HMAC; le scan propre ne publie jamais automatiquement un produit.
- Cloudflare Preview confirme les noms `MEDIA_SCAN_RUNNER_SECRET` et `MEDIA_SCAN_CALLBACK_SECRET` en secret_text; les valeurs n'ont jamais été lues. Le dernier audit consigné indique que les noms runner/callback Actions ont été ajoutés et vérifiés.
- La clé B2 scanner dédiée `readFiles` (un bucket, préfixe `products/`) n'est pas créée; les trois secrets B2 read-only Actions ne sont pas configurés/confirmés. `PRIVATE_MEDIA_SCAN_ENABLED` reste non activé selon le dernier état consigné.
- Aucun scan B2 réel, aucun objet B2 lu et aucun média vendeur transféré. Avant transfert réel: privacy notice/terms, seller consent/contract, processor review et approbation du propriétaire. Ne jamais utiliser Master Key B2.

### Auth, paiements et sécurité
- Google OAuth existant conservé; aucun nouveau client ni origine OAuth n'a été créé. Authenticated E2E reste à faire avec vrai Google sign-in et Turnstile; aucun bypass.
- Papi Sandbox, KYC/compliance, payout provider, limites et retraits restent des gates séparés. BSC checkout demeure désactivé.
- Aucun paiement réel, mouvement wallet, retrait, payout, Production binding/config, paid plan ou auto-recharge n'a été activé.
- Aucun secret/password/OTP/token/cookie/private key lu ou affiché; les audits D1 de ce checkpoint étaient SELECT/PRAGMA uniquement.

### Prochaine séquence
1. Terminer l'E2E Auth/RBAC avec session humaine Google + Turnstile, puis corriger uniquement les défauts prouvés.
2. Tester le flux upload privé, métadonnées dérivées, accès Admin/modération et publication uniquement après approbation.
3. Vérifier commandes, attribution globale, commission nette, ledger double-entry et refunds.
4. Tester uniquement Papi Sandbox après configuration dédiée; garder live settlement et withdrawals désactivés jusqu'aux gates légales et owner approval.

---

## Correctif de vérification — secrets scanner Preview (10 décembre 2026)

Ce correctif remplace uniquement les constats antérieurs sur les noms des secrets; il ne modifie aucune valeur secrète ni n'active le scanner.

- Cloudflare Pages Preview : la relecture des métadonnées du projet confirme maintenant les noms `MEDIA_SCAN_RUNNER_SECRET` et `MEDIA_SCAN_CALLBACK_SECRET` en `secret_text`. Les valeurs n'ont pas été lues.
- GitHub Actions : les noms `MEDIA_SCAN_RUNNER_SECRET` et `MEDIA_SCAN_CALLBACK_SECRET` ont été ajoutés puis vérifiés dans la liste des secrets du dépôt. Leurs valeurs n'ont pas été lues ni affichées.
- B2 scanner : la clé dédiée n'est **pas créée**. La demande de création d'une Application Key strictement limitée à un seul bucket privé, au préfixe `products/` et à la seule capability `readFiles` est bloquée par le contrôle de sécurité en attente d'approbation. Aucun Master/Application Key général n'est réutilisé.
- Les secrets B2 `B2_READONLY_KEY_ID` et `B2_READONLY_APPLICATION_KEY`, ainsi que `B2_READONLY_BUCKET_NAME`, ne sont donc pas encore configurés/confirmés dans GitHub Actions.
- `PRIVATE_MEDIA_SCAN_ENABLED` reste désactivé/non activé. Aucun job D1 n'a été créé, aucun objet B2 n'a été lu, aucun média vendeur n'a été transféré et aucun scan réel/callback n'a eu lieu.
- Le workflow demeure fail-closed; aucune modification Production, paiement, wallet, retrait ou service payant.

## Audit noms de secrets Cloudflare Preview — 10 décembre 2026, 08:34 UTC

- Configuration Preview vérifiée par noms/types seulement : `B2_KEY_ID`, `B2_APPLICATION_KEY`, `MEDIA_SCAN_CALLBACK_SECRET`, `TURNSTILE_SECRET_KEY` sont présents en `secret_text`; `B2_BUCKET` et `B2_S3_ENDPOINT` sont présents en variables publiques.
- `MEDIA_SCAN_RUNNER_SECRET` est absent de la liste Preview. Aucun secret value n'a été lu, affiché, copié ou modifié.
- Les clés B2 présentes sont celles de l'intégration storage applicative; leur scope/capabilities n'a pas été vérifié. **Ne pas les réutiliser pour le scanner.** Le scanner exige sa propre Application Key B2 dédiée, limitée à `readFiles`, bucket privé unique et préfixe `products/`.
- Les GitHub Actions secrets/variables ne sont pas inspectables via la connexion GitHub disponible; l'existence de `MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET` et des trois secrets B2 read-only côté Actions reste non confirmée.
- Preview Pages : D1 binding `DB` présent, aucun R2 binding. Production Pages : aucun D1 binding. BSC checkout reste `false`; aucune configuration Papi Sandbox n'apparaît dans les variables Preview inspectées.
- Aucun B2 object read, D1 write, scan réel, transfert média, paiement ou payout n'a eu lieu.

---

# Checkpoint opérationnel courant — 10 décembre 2026, 08:14 UTC

## Checkpoint vérifié — 10 décembre 2026, 08:14 UTC

- **Main** inchangé : `a9c68a2b68b5a4a496521a391a5f84148ff53881`. HEAD applicatif vérifié de `feat/github-actions-private-media-scan-20261210` : `1c74a4fdbf5a267513ec0892695a3c45c0bb5597`, 86 commits ahead / 0 behind. PR #142 OPEN/Draft, mergeable, non fusionnée.
- **CI exact HEAD** : Linux CI #1927 push (run `48502748932`) et #1928 pull_request (run `48502758708`) : **341/341 tests PASS, 0 fail** sur les deux. SQLite migration/financial reversal invariants, JS syntax checks et build SUCCESS; `Build OK`.
- **Cloudflare Preview exact HEAD** : deployment `d1df8370-9bc8-4e68-814a-6026c325895e`, URL `https://d1df8370.academie-numerique-preview.pages.dev`; all five stages SUCCESS. Alias `https://feat-github-actions-private.academie-numerique-preview.pages.dev` est attaché à ce deployment dans les métadonnées Cloudflare. Aucun Production deploy.
- **Preview routing** : l'ancien `https://preview.academie-numerique-preview.pages.dev` correspond à la branche `preview`, HEAD `66f59f8d129d53bf1d072c56693d95d56eaf8b36` (8 décembre), ancien code sans les endpoints scanner. Claim/callback/tests et Papi checkout allowlist utilisent maintenant l'alias scanner. Ne pas supprimer la branche scanner tant que le runner dépend de cet alias.
- **E2E HTTP** : alias confirmé par métadonnées Cloudflare, pas par HTTP. Browser Rendering API 429 (attente annoncée 57 101 secondes; ne pas réessayer avant expiration), Opera Browser Connector timeout 30 s, web.open inaccessible. Aucun smoke HTTP revendiqué.
- **B2 least privilege** : code/tests imposent exactement `readFiles`, un bucket privé et préfixe `products/`; permissions supplémentaires refusées.
- **Runner preflight** : cinq prérequis (runner secret, callback secret, B2 key ID, B2 application key, bucket name) validés avant claim D1; configuration incomplète ne réserve aucun job.
- **Recovery** : si ClamAV/FFprobe/freshclam setup échoue après claim, callback HMAC dédié libère le lease sans télécharger le média; runner normal utilise aussi callback signé.
- **Papi Preview** : l'allowlist HTTPS `normalizePapiPublicBaseUrl` inclut maintenant l'alias scanner; regression test ajouté. Checkout reste Sandbox-only avec read-back `isTestMode=true` obligatoire avant de transmettre un lien.
- **Root cause corrigée** : regex CR/LF/NUL sur-échappé détecté par CI #1912, corrigé dans `ad67134f...`; CI #1927/#1928 passe ensuite 341/341.
- **Scanner réel** : workflow gated par `PRIVATE_MEDIA_SCAN_ENABLED=true` sur main; activation non vérifiée. GitHub Actions secrets et Preview runner secret/B2 read-only non confirmés configurés. Aucun job D1 créé, aucun B2 object lu, aucun média vendeur transféré, aucune attestation réelle.
- **Privacy/legal** : GitHub-hosted runner est un processeur tiers. Privacy notice/terms, seller consent/contract, processor review et owner approval explicites requis avant tout transfert privé.
- **Auth** : Google OAuth configuration déjà confirmée par le propriétaire pour l'ancien Preview origin; la couverture de l'alias scanner n'est pas vérifiée. Ne pas créer de client ni modifier/demander de modifier les Authorized JavaScript origins sans décision explicite. Admin E2E reste bloqué jusqu'à alignement Preview autorisé; human sign-in/Turnstile restent requis.
- **Autres gates** : Papi Sandbox app/secrets et produit test approuvé; KYC/compliance/payout policy/provider/limits. PR #140/#141 Draft; PR #5 seller storage billing non approuvée.
- **Safety** : aucun secret lu/affiché, aucun D1 write, B2 object access, private-media transfer, payment, wallet movement, payout, Production config/deploy, paid service ou merge.
- **Next** : (1) HTTP smoke via un canal non rate-limited; (2) owner Google origin/login/Turnstile; (3) secrets + privacy gates puis synthetic/controlled scan; (4) poursuivre Auth, Papi Sandbox, persistent catalogue/moderation et ledger sans activer finance live.

---

# Checkpoint opérationnel courant — 10 décembre 2026, 08:12 UTC

## Checkpoint vérifié — 10 décembre 2026, 08:12 UTC

- **Main** inchangé : `a9c68a2b68b5a4a496521a391a5f84148ff53881`. HEAD applicatif vérifié de la branche `feat/github-actions-private-media-scan-20261210` : `e48e5460940ba098fb1a34503dcf2ab0c116bf0f`, 84 commits ahead / 0 behind. PR #142 OPEN/Draft, mergeable, non fusionnée.
- **CI exact HEAD** : Linux CI #1923 push (run `48502408389`) et #1924 pull_request (run `48502419059`) : **341/341 tests PASS, 0 fail** sur les deux. SQLite migration/financial reversal invariants, JS syntax checks et build SUCCESS; `Build OK`.
- **Cloudflare Preview exact HEAD** : deployment `d1514b4e-61cb-4d34-bf84-b294d095d24a`, URL `https://d1514b4e.academie-numerique-preview.pages.dev`; all five stages SUCCESS. Cloudflare deployment metadata associe l'alias `https://feat-github-actions-private.academie-numerique-preview.pages.dev` au branch courant. Aucun Production deploy.
- **Correction de routage Preview** : l'ancien `https://preview.academie-numerique-preview.pages.dev` correspond à la branche `preview`, dont le HEAD est `66f59f8d129d53bf1d072c56693d95d56eaf8b36` (8 décembre) et qui ne contient pas les nouveaux endpoints scanner. Les constantes claim/callback/tests utilisent désormais l'alias de la branche scanner. Ne pas supprimer cette branche tant que le runner utilise son alias.
- **Limite E2E** : l'alias scanner est confirmé dans les métadonnées Cloudflare, pas par HTTP. Browser Rendering API a répondu 429 avec attente annoncée de 57 101 secondes; ne pas réessayer avant expiration. Opera Browser Connector timeout 30 s et web.open ne peut pas accéder à ce Preview. Aucun smoke HTTP n'est revendiqué.
- **B2 least privilege** : code + tests imposent exactement `readFiles`, un seul bucket privé et le préfixe `products/`; les permissions read supplémentaires sont refusées.
- **Runner preflight** : cinq prérequis (runner secret, callback secret, B2 key ID, B2 application key, bucket name) validés avant la claim D1. Configuration incomplète = aucun job réservé.
- **Recovery** : si l'installation ClamAV/FFprobe ou la mise à jour signatures échoue après claim, un callback HMAC dédié libère le lease sans télécharger le média. Les erreurs du runner normal libèrent aussi via callback signé.
- **Root cause corrigée** : CI #1912 a révélé le regex CR/LF/NUL sur-échappé; commit `ad67134f...` l'a corrigé. Le HEAD actuel ajoute aussi la correction d'origine Preview et la récupération de lease.
- **Scanner réel** : workflow gated par `PRIVATE_MEDIA_SCAN_ENABLED=true` sur main; activation non vérifiée. GitHub Actions secrets et Preview runner secret/B2 read-only non confirmés configurés. Aucun job D1 créé, aucun B2 object lu, aucun média vendeur transféré, aucune attestation réelle.
- **Privacy/legal** : GitHub-hosted runner est un processeur tiers. Privacy notice/terms, seller consent/contract, processor review et owner approval explicites requis avant tout transfert privé.
- **Auth** : efa voamarina tamin'ny tompony ny Google OAuth ho an'ilay Preview origin taloha; mbola tsy voamarina ny coverage an'ilay alias scanner. Aza mamorona client vaovao na manova/mangataka fanovana Authorized JavaScript origins raha tsy misy fanapahan-kevitry ny tompony. Mbola BLOCKED ny Admin E2E mandra-pisy alignement Preview nahazoana alalana.
- **Autres gates** : human Google sign-in/Turnstile; Papi Sandbox app/secrets + approved product; KYC/compliance/payout policy/provider/limits. PR #140/#141 Draft; PR #5 seller storage billing non approuvée.
- **Safety** : tsy nisy secret novakiana na aseho; tsy nisy D1 write, B2 object access, private-media transfer, payment, wallet movement, payout, Production config, paid service na merge.
- **Next** : (1) smoke HTTP rehefa afaka ny rate limit; (2) owner Google origin/login/Turnstile; (3) secrets + privacy gates vao synthetic/controlled scan; (4) tohizana Auth, Papi Sandbox, persistent catalogue/moderation ary ledger tsy mampandeha finance live.

---

# Checkpoint opérationnel courant — 10 décembre 2026, 08:07 UTC

## Checkpoint vérifié — 10 décembre 2026, 08:07 UTC

- **Main** inchangé : `a9c68a2b68b5a4a496521a391a5f84148ff53881`. Branche scanner `feat/github-actions-private-media-scan-20261210`, HEAD `ad67134f58a26465b9464033a04e7a3b472c806b`, 81 commits ahead / 0 behind. PR #142 OPEN/Draft, base main, mergeable=true, non fusionnée.
- **CI exact HEAD** : Linux CI #1917 push (run `48501511089`) et #1918 pull_request (run `48501520826`) : **340/340 tests PASS, 0 fail** sur les deux. SQLite migration/financial reversal invariants, JS syntax checks et build SUCCESS; `Build OK`.
- **Cloudflare Preview exact HEAD** : deployment `408fa1af-4af1-4c19-8b3c-cf9c1b67a0b1`, `https://408fa1af.academie-numerique-preview.pages.dev`, commit `ad67134f58a26465b9464033a04e7a3b472c806b`; queued, initialize, clone_repo, build, deploy = SUCCESS. Aucun Production deploy.
- **B2 scanner scope** : le code impose maintenant exactement une capability `readFiles`, un bucket privé et le préfixe `products/`; les permissions read supplémentaires sont refusées. Test de régression ajouté.
- **Runner preflight** : les cinq secrets/prérequis (runner, callback, B2 key ID, B2 application key, bucket name) sont validés avant la claim D1. Une configuration manquante n'immobilise donc pas un job.
- **Root cause corrigée** : CI #1912 a échoué car le regex CR/LF/NUL de validation était sur-échappé et rejetait des valeurs valides. Commit `ad67134f58a26465b9464033a04e7a3b472c806b` corrige le regex; les deux CI suivants passent 340/340.
- **HTTP/browser smoke** : non vérifié. Cloudflare Browser Rendering API a retourné HTTP 429 (rate limit, attente annoncée 57 101 secondes); ne pas réessayer avant expiration. Opera Browser Connector a expiré à 30 secondes et web.open n'a pas pu accéder au Preview. Le déploiement success ne vaut pas preuve HTTP.
- **Scanner réel** : workflow toujours gated par `PRIVATE_MEDIA_SCAN_ENABLED=true` sur main; aucune activation vérifiée. Secrets Actions/B2 read-only et Preview runner secret non confirmés configurés. Aucun job D1 créé, aucun B2 object lu, aucun média vendeur transféré, aucune attestation réelle.
- **Privacy/legal** : GitHub-hosted runner dia processor tiers; privacy notice/terms, seller consent/contract, processor review et owner approval explicites mbola ilaina alohan'ny handefasana média privé.
- **Autres gates** : Google OAuth setup efa voamarina; mbola ilaina ny human sign-in/Turnstile E2E. Papi Sandbox app/secrets sy produit approuvé mbola tsy voamarina. KYC/compliance/payout mbola mila policy/provider/limits. PR #140/#141 Draft; PR #5 seller storage billing non approuvée.
- **Safety** : tsy nisy secret novakiana na aseho; tsy nisy D1 write, B2 object access, private-media transfer, payment, wallet movement, payout, Production config, paid service na merge.
- **Next** : (1) review/fix any remaining scanner runner failure paths and tests; (2) wait for a permitted browser smoke path; (3) owner-only setup of secrets/consent gates; (4) continue Auth, Papi Sandbox, moderation/storage and ledger integration without activating live finance.

---

# Checkpoint vérifié — 10 décembre 2026, 08:01 UTC — GitHub Actions private scan queue

> Ce checkpoint prévaut sur les anciens snapshots ci-dessous pour le code scanner, le workflow d'exécution, les tests CI et le Preview de cette branche. Les anciens états historiques restent conservés mais ne doivent pas être traités comme l'architecture choisie.

## Git / branche / CI

- Repository privé : `pascalnanousympathie-alt/digital-learning-marketplace`; `main` vérifié : `a9c68a2b68b5a4a496521a391a5f84148ff53881`, inchangé.
- Branche dédiée : `feat/github-actions-private-media-scan-20261210`; base exacte main SHA ci-dessus; branche isolée, pas merge. HEAD courant au checkpoint : `da937b712e799cfd8f9a6b16ff407e33cf975a67`; 66 commits ahead, 0 behind par rapport à main. PR #142 est OPEN/Draft, base `main`, mergeable=true, non fusionnée.
- GitHub Actions Linux CI #1891 / run `48500197962` (push) et #1892 / run `48500211209` (pull_request), SHA exact `da937b712e799cfd8f9a6b16ff407e33cf975a67`: **336 tests, 336 pass, 0 fail** pour les deux; migration/ledger invariants, syntax checks for browser/API/scanner runner and build all SUCCESS; `Build OK`.
- Cloudflare Preview deployment `55b56bc9-f19b-48fe-b3dc-6e2af33c08ce`, URL `https://55b56bc9.academie-numerique-preview.pages.dev`, branche scanner, exact commit `da937b7...`; queued/initialize/clone_repo/build/deploy = tous SUCCESS. C'est un déploiement **Preview**, pas Production; aucun smoke HTTP authentifié ni E2E Google/Turnstile.
- Le run scanner workflow sans job des SHA antérieurs provenait du contexte `runner.temp` placé au niveau `job.env`; il a été déplacé dans le `step.env` du runner au commit `c10a494...`. Aucun nouveau run scanner en échec/no-job n'a été observé pour ce commit; son run commit-specific comprend Linux CI success uniquement.
- PR #142 (`feat(media): queue private scans on GitHub Actions`) est OPEN/Draft, base main, mergeable=true, HEAD `da937b7...`; non fusionnée. PR #140/#141 restent OPEN/Draft; PR #5 seller-storage billing reste non approuvée.

## Scanner — architecture choisie, aucun host nécessaire

- **GitHub Actions hosted ephemeral runner** est le runtime du scanner. Ne pas rechercher/demander un permanent scanner host, private ClamAV host, Service Binding `MEDIA_SCAN_DISPATCH`, self-hosted runner ou téléphone/PC. Le Worker ne fait pas d'appel GitHub API et n'utilise pas de PAT/`GITHUB_SCAN_DISPATCH_TOKEN`.
- Admin `POST /api/admin/media/:id/scan-job` crée un scan job D1 durable, nonce/lease HMAC-derived, TTL 24 h, audit entry et statut `queued`.
- `.github/workflows/private-media-scan.yml` est un poller schedule horaire + manual workflow_dispatch. Le job est strictement limité à `main` et à la variable repository `PRIVATE_MEDIA_SCAN_ENABLED=true`. Cette variable n'a pas été activée dans cette session.
- `scripts/claim-private-media-scan.mjs` utilise le Preview runner secret pour demander le plus vieux pending job via `/api/internal/media-scan-claim`; endpoint effectue one-time atomic claim et valide media, object key/size, nonce/lease, status, expiry. Aucune donnée privée ou token n'entre dans workflow inputs.
- `scripts/run-private-media-scan.mjs` utilise dedicated B2 read-only key, ClamAV et FFprobe, compare full byte count, SHA-256, version/signature freshness, puis callback HMAC au endpoint déjà existant. Pas d'artifacts/cache, secrets ou object keys dans logs; claim/media temp files supprimés.
- **Correction B2 v4 importante :** `b2_authorize_account` place `allowed` et `downloadUrl` sous `apiInfo.storageApi`; le code lit maintenant ces champs et garde `authorizationToken` au niveau root. Les tests vérifient la structure v4 et rejettent write capabilities, bucket multiple, préfixe incorrect et endpoint non-HTTPS.
- **Quota GitHub Free :** polling horaire représente environ 720 invocations programmées/mois; les minutes réellement consommées dépendent du runtime. Pas de paid runners ni auto-recharge.
- functions/api/health.js montre `github-actions-queue` uniquement lorsque runner et callback secret strings sont configurés. La présence du status ne prouve ni runner actif ni fichier scanné.
- functions/api/admin/moderation.js renvoie scan job/inspection status; Admin UI affiche queue/scan status et bouton `Analyser via GitHub Actions`. Product approval reste bloqué jusqu'à inspection clean durable et approbation Admin distincte.

## Vahaolana efa vita — tsy averina

- PR #37 EICAR ClamAV self-test dia efa natao; PR #37 nosoloina PR #50. Aza averina ho toy ny scan B2.
- PR #50 merged: scan-job + callback HMAC + nonce/lease + migration 0013.
- PR #117 merged: upload/full scan limit 2 GiB.
- PR #121 merged: recovery jobs/leases expirés.
- PR #134 merged: universal media MIME/upload, UUID keys, callback contract, video metadata + migrations 0018/0019.
- Ireo fixes ireo dia efa ao amin'ny main; tsy misy migration 0013/0018/0019 vaovao ilaina amin'ity branch ity.

## BLOCKED — gates mazava sy asa azo atao

- **Owner secrets/config:** tsy mbola voamarina fa misy Preview `MEDIA_SCAN_RUNNER_SECRET`; existing Preview `MEDIA_SCAN_CALLBACK_SECRET` dia efa nisy tamin'ny metadata taloha (type secret_text), fa tsy novakiana. Ilaina amin'ny GitHub Actions Secrets ny runner secret mitovy, callback secret existing, ary `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, `B2_READONLY_BUCKET_NAME`. Repository variable `PRIVATE_MEDIA_SCAN_ENABLED=true` dia mbola tsy voamarina/activated. Ny owner no mametraka mivantana amin'ny dashboard; tsy asaina mandefa secrets eto.
- **B2 key:** mila dedicated Application Key iray bucket private ihany, prefix `products/`, capability `readFiles` only; tsy azo ampiasaina ny Master Key na app upload key.
- **Privacy/legal:** tsy nisy media privé nalefa. GitHub-hosted Actions no third-party processor; mila privacy notice/terms, seller consent/contract, processor review ary owner approval mazava alohan'ny handefasana seller file réel. Mandra-pahatongan'izany synthetic tests only.
- **Scan real:** D1 Preview counts voamarina taloha dia 0 scan jobs/inspections; tsy nisy B2 object read na callback attestation. Noho izany tsy milaza fa scanner live/real scan PASS.
- Auth E2E, Papi Sandbox, KYC/compliance/payout, approved public catalogue dia mbola miankina amin'ny gates hafa; tsy novaina tamin'ity asa scanner ity.

## Safety / no-op confirmations

- Tsy nisy secrets novakiana/aseho, B2 object nalaina, D1 row nosoratana, private media nafindra, human OAuth/Turnstile bypass, pago/live payment, wallet movement, payout, Production config, paid service, merge na destructive Git action.
- Production deployments enabled state unchanged; all work from branch Preview only.

---

## Checkpoint opérationnel vérifié — 9 décembre 2026, 20:06 UTC

> Ce checkpoint prévaut sur les checkpoints historiques inférieurs. Il ajoute les preuves HTTP obtenues via Cloudflare Browser Run Free après les fusions PR #137 et #138.

### GitHub / Actions
- Dépôt privé pascalnanousympathie-alt/digital-learning-marketplace; HEAD main au début de ce checkpoint : 1c275fd7f32dec9d916045aa6fe8aa5262363d09.
- PR #137 et #138 sont merged. PR #138 a mis à jour les trois fichiers de documentation après le merge #137.
- GitHub Actions #1758 / run 48393264536 sur le SHA main 1c275... : 322 tests, 322 pass, 0 fail; SQLite migration/ledger invariants, browser JS syntax et build SUCCESS; Build OK.
- PR #5 reste OPEN/Draft/non-mergeable, empilée sur une PR antérieure. Elle contient le débit automatique de wallet MGA vendeur et la diversion de commission pendant la facturation storage; cette politique financière n'est pas approuvée. Ne pas merger ni activer cron/automatic debit.

### Cloudflare Preview / Browser Run
- Preview applicatif réellement vérifié : https://be565a61.academie-numerique-preview.pages.dev (branch docs/chatgpt-project-instructions-refresh-20261209, SHA 0ed920811dac78f3825d270db09b8f44dd67ebc5). Le déploiement Preview de la branche checkpoint en cours n'est pas encore confirmé comme réussi au moment de ce contrôle.
- Cloudflare Pages project academie-numerique-preview, source repo correcte; production_deployments_enabled=false.
- Les entrées main marquées environment=production sont queued/idle (dont b163e7ff); elles ne sont pas des déploiements exécutés. L'ancien deployment da1f1528 reste non-configuré D1/B2/auth, sans modification.
- Cloudflare Browser Run REST Quick Actions (Workers Free) a confirmé par navigateur réel : homepage HTTP 200, title « Académie Numérique — Apprendre, progresser, transmettre »; /api/health HTTP 200; /api/products HTTP 200; /api/me HTTP 401; /api/admin/moderation HTTP 401; /api/config HTTP 200.
- Réponse /api/health : database=configured; storage=configured, storageProvider=b2; mediaScanner=not-configured; mediaScanDispatch=not-configured; payments=disabled.
- Réponse /api/products : items=[], limit=20, offset=0. Le catalogue est vide car aucun produit n'est approved dans D1 Preview.
- Réponse /api/config : papiSandboxPaymentsEnabled=false; bscCheckoutEnabled=false. Google client ID et Turnstile site key sont publiés comme client configuration; aucune valeur secrète n'a été lue.
- 401 anonymous sur /api/me et /api/admin/moderation confirme le refus sans session; tsy manaporofo Admin/Member authenticated permissions (200/403) izany.
- Browser Run Free quota: 10 browser-minutes/day; 1 request/10s Quick Actions. Nisy session Live View fohy noforonina miaraka amin'ny allowlist domain ho an'ny Preview Académie Numérique, accounts.google.com, google.com, gstatic.com, googleusercontent.com ary challenges.cloudflare.com. Live View token/URL dia ephemeral, 5 minitra, tsy voatahiry ao Git/logs. Tsy nisy login, cookie na secret nalaina. Human sign-in sy Turnstile dia mbola tsy vita.
- Pages Preview bindings D1 DB + Workers AI AI ihany; tsy misy Service Binding, R2, KV na Durable Object namespaces. Containers API access dia nilaza fa ilaina Workers Paid; tsy nisy plan na resource payant novaina.

### D1 Preview — état SELECT-only farany voamarina
- Database digital-learning-marketplace-preview, UUID 8ff2703d-da67-41ff-8b3d-a933c74fe809; migrations 0001–0019 appliquées.
- users=2 (KYC not_started), products=1 rejected, media_assets=1 rejected; media_inspections=0, media_scan_jobs=0, purchases=0, papi_payment_attempts=0, wallet_transactions=0, withdrawal_requests=0.
- Les requêtes D1 de cet audit étaient SELECT-only : changed_db=false, rows_written=0. Aucune fixture, aucun rôle, KYC, statut produit ou mouvement de ledger n'a été ajouté/modifié.

### Gates et connecteurs
- Auth E2E — BLOCKED : le code Google ID-token/JWKS, RBAC D1 et Turnstile Siteverify existe; Google consent/sign-in et challenge Turnstile humains non terminés. Il n'y a aucun contournement ou impersonation.
- Papi Sandbox E2E — BLOCKED : PAPI_SANDBOX_ONLY, PAPI_SANDBOX_API_KEY et PAPI_SANDBOX_SIGNING_SECRET absents; aucun produit approved fixture; aucune transaction/webhook Sandbox réelle. Pas de paiement réel.
- KYC/compliance/payout — BLOCKED : 2 users KYC not_started; aucun workflow KYC case/documents, aucun payout provider sandbox ni limites quotidiennes validées. Withdrawal API garde compliance_hold/payout disabled.
- Scanner privé — BLOCKED : MEDIA_SCAN_DISPATCH absent, service privé ClamAV/FFprobe absent, clé B2 read-only dédiée absente. EICAR CI, callback HMAC et metadata job ne prouvent pas le scan B2.
- Cloudflare Agent personnalisé non créé : les Workers/Agents SDK et Durable Objects ne remédient pas à OAuth consent, credentials Papi, exigences KYC légales ni à un hôte ClamAV/FFprobe; les secrets resteraient dans Worker bindings si un orchestrateur utile est développé plus tard.
- Mada Commander personal plugin est enregistré en scope USER mais ChatGPT retourne not_installed; aucun outil mada_* n'est disponible dans cette session.
- Desktop Commander compte Pascal : device online Android/Termux aarch64. Aucun commande/build/scanner/repo mutation n'a été lancé sur le téléphone; Mercia n'a pas été utilisé.
- Opera Browser Connector a affiché les tabs mais les appels de contenu/screenshot ont timeout. Google Cloud Console tab pointait vers nanou-cyber-ai-preview, autre projet, et n'a pas été ouvert/modifié.

### Sécurité / changements
- Aucun secret, password, OTP, token ou private key lu/affiché. Aucun media privé transmis à runner/public scanner/tiers.
- Aucun D1 write, B2 object access, payment réel, wallet transfer, withdrawal, payout, KYC mutation, paid plan, Workers Paid, ni production configuration change.
- Aucune commande git destructive (reset/clean/stash/rebase/pull/force-push) exécutée.

---
## Checkpoint opérationnel consolidé — 9 décembre 2026, 20:00 UTC

> Ce checkpoint prévaut sur les anciens snapshots ci-dessous. Il décrit l'état après la fusion de PR #137 et la vérification post-merge CI/Cloudflare.

### GitHub et CI
- Dépôt privé : pascalnanousympathie-alt/digital-learning-marketplace.
- Branche main : HEAD c82d110924c512ec94c212c1358bdfe2f62acc10, squash merge de PR #137.
- PR #137 est fermée/merged. Les trois documents CHATGPT_PROJECT_INSTRUCTIONS.md, PROJECT_STATUS.md et README.md ont été fusionnés dans main.
- GitHub Actions #1750 / run 48391687303, SHA exact c82d110... : 322/322 tests PASS, 0 fail; migration/ledger invariants, browser JS syntax et build SUCCESS (Build OK).
- PR #5 reste OPEN, Draft, non-mergeable car stacked sur une branche PR antérieure. Elle contient une politique avec impact financier : débit automatique du wallet MGA vendeur et diversion de la commission vendeur. Cette politique n'est pas approuvée. Ne pas merger, déployer, appliquer migration 0009 ni activer cron/automatic debit.
- Branche documentation de ce checkpoint : docs/final-current-checkpoint-20261209; aucune modification directe de main dans cette nouvelle série.

### Cloudflare Pages / deployments
- Pages project : academie-numerique-preview, source repo correcte, production_deployments_enabled=false.
- Dernier Preview deployment exécuté avec succès : https://be565a61.academie-numerique-preview.pages.dev, commit 0ed920811dac78f3825d270db09b8f44dd67ebc5 sur la branche documentaire avant merge. Cinq étapes SUCCESS à 19:38:21 UTC.
- Aucun Preview deployment validé pour le commit main c82d110... Cloudflare a créé une entrée b163e7ff-746f-4096-bf73-5a9f6e5278b7, URL https://b163e7ff.academie-numerique-preview.pages.dev, environment=production, stage queued/idle; ce n'est pas un déploiement exécuté. Ne pas l'utiliser ni le modifier.
- L'ancien déploiement da1f1528 marqué Production existe toujours et n'a pas les bindings D1/B2/auth nécessaires. D'autres entrées main sont aussi idle/queued. Ne supprimer, reconfigurer, redéployer ni ajouter des bindings/secrets à aucune entrée Production-labelled.
- Preview bindings : D1 DB et Workers AI AI; aucun Service Binding, R2, KV ou Durable Object namespace binding. Containers API a retourné une erreur d'accès qui indique que Containers exige Workers Paid; aucun plan ni service payant n'a été activé.
- Preview variables présentes par nom/type : B2 key secrets et callback secret, Google Client ID, Turnstile site/secret; les trois variables Papi Sandbox sont absentes. Aucune valeur secrète n'a été lue.
- Smoke HTTP/browser du Preview be565a61 non confirmé dans cette session : Opera tabs list fonctionne, mais tab_content/screenshot/navigation readiness ont timeout. Ne pas dire que les routes ont été testées sur le dernier Preview.

### D1 Preview — SELECT-only state
- Database digital-learning-marketplace-preview, UUID 8ff2703d-da67-41ff-8b3d-a933c74fe809; migrations 0001–0019.
- users=2 (KYC not_started), product=1 rejected, media=1 rejected; inspections=0, scan jobs=0, purchases=0, Papi attempts=0, wallet transactions=0, withdrawals=0.
- Les diagnostics D1 étaient SELECT-only : changed_db=false, rows_written=0. Aucun fixture, rôle/KYC/status ou ledger row n'a été modifié.

### E2E gates
- Auth E2E — BLOCKED : le code Google ID-token/JWKS, RBAC D1 et Turnstile Siteverify existe. Aucun vrai Google consent/sign-in ni challenge Turnstile n'a été terminé. Le navigateur Opera n'a pas permis de lire les pages Google Cloud/Preview (timeouts). Un agent ne peut pas substituer le consentement Google d'un utilisateur.
- Papi Sandbox E2E — BLOCKED : variables PAPI_SANDBOX_ONLY, PAPI_SANDBOX_API_KEY et PAPI_SANDBOX_SIGNING_SECRET absentes; aucun produit approuvé. Aucun checkout/webhook Sandbox réel n'a eu lieu. Ne jamais utiliser une boutique Production ou simplement isTestMode comme substitut au shop Sandbox dédié.
- KYC/compliance/payout — BLOCKED : 2 users KYC not_started; aucun workflow KYC case/documents, aucun payout provider sandbox ni limites quotidiennes définies. Le withdrawal endpoint conserve compliance_hold et payout disabled; admin review accepte hold/reject uniquement.
- Scanner privé — BLOCKED : aucun MEDIA_SCAN_DISPATCH, service ClamAV/FFprobe privé ou clé B2 read-only dédiée. Le test EICAR CI, callback HMAC et metadata scan-job ne prouvent pas qu'un objet B2 a été scanné.
- Production readiness — BLOCKED : aucun Auth E2E, Papi settlement E2E, KYC/payout clearance ou scan réel. Production auto-deploy reste désactivé.

### Agents et connecteurs
- Cloudflare MCP fonctionne pour les API reads et les métadonnées Preview. Aucun nouveau Agent n'a été créé. L'Agents SDK peut fournir un Worker Agent avec Durable Object state, mais il ne crée pas de compte Papi/keys, ne remplace pas Google consent, ne prend aucune décision KYC/légale et ne fournit pas un hôte ClamAV/FFprobe avec CPU/disque.
- Si un Agent personnalisé est construit ultérieurement, ses secrets doivent rester dans Worker secret bindings, hors prompts/chat/logs; outils en allowlist, audit et autorisation par action. Aucun agent ne doit collecter ou réutiliser un mot de passe/OTP ni se faire passer pour l'utilisateur.
- Mada Commander Remote personal plugin existe dans le Plugin Creator registry, mais ChatGPT Plugin Management a indiqué not_installed; aucun outil mada_* n'est présent dans le tool registry. Ne pas inventer les appels MCP.
- Desktop Commander : compte Pascal vérifié; le seul device online est Android/Termux aarch64. Aucun shell, build, scanner ou mutation de repo n'a été exécuté dessus. Mercia n'a pas été utilisé.
- Opera Browser Connector : list_tabs disponible; contenu/screenshot/navigation ont échoué par timeout sur les onglets Google Cloud et Preview. Aucun login/consentement ni changement de paramètres effectué.

### Sécurité et changements
- Aucun secret/password/token/OTP n'a été lu ou affiché.
- Aucun fichier privé de vendeur n'a été envoyé à GitHub Actions, scanner public ou tiers.
- Aucune écriture D1, opération B2, souscription payante, activation Workers Paid, paiement réel, mouvement wallet, retrait/payout, changement KYC, modification Production, ni commande destructive de Git n'a été réalisée.

---
## Checkpoint opérationnel vérifié — 9 décembre 2026, 19:35 UTC

> Ce checkpoint prévaut sur les instantanés historiques ci-dessous. Il documente la branche de mise à jour des instructions, les contrôles GitHub/Cloudflare et les blocages E2E encore réels.

### GitHub, branche et CI
- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; branche de référence `main`, HEAD vérifié : `93c8f2c8b270af7a9725f396244026976278fa26`.
- PR #137 `docs/chatgpt-project-instructions-refresh-20261209`, ouverte et Draft, non fusionnée. HEAD PR : `6b5a7d143a66424355a74aeb9b9e49aefcfbd475`; quatre commits, trois fichiers (`CHATGPT_PROJECT_INSTRUCTIONS.md`, `PROJECT_STATUS.md`, `README.md`). Le fichier a été rouvert après écriture; le contenu actualisé et les règles Mada Commander/Pascal sont présents.
- GitHub Actions #1745 / run `48387887797`, SHA exact PR `6b5a7d...` : **322 tests, 322 pass, 0 fail**. SQLite migrations et invariants de reversal/ledger, syntaxe JS navigateur, production build : SUCCESS; log build `Build OK`.
- Le CI #1741 est un push run sur la branche documentaire; il ne constitue pas un Auth E2E, Papi Sandbox E2E, scanner B2 E2E ou paiement réel.
- PR #137 reste Draft et n'est pas fusionnée; aucune autorisation de merge n'a été déduite.

### Cloudflare Pages Preview — dernier état
- Projet `academie-numerique-preview`, source GitHub exacte `pascalnanousympathie-alt/digital-learning-marketplace`.
- Dernier deployment Preview : `https://452dee4f.academie-numerique-preview.pages.dev`, ID `452dee4f-610a-403b-878a-b2d924c374df`, créé le 9 décembre 2026 à 19:36:26 UTC, branche `docs/chatgpt-project-instructions-refresh-20261209`, SHA `6b5a7d...`; cinq stages terminés, deploy SUCCESS à 19:37:01 UTC.
- Alias de cette branche : `https://docs-chatgpt-project-instruc.academie-numerique-preview.pages.dev`. Ce n'est pas un smoke HTTP : cette session n'a pas pu établir le navigateur Opera ni résoudre l'hôte depuis le shell de l'environnement de travail. Ne pas prétendre que les routes HTTP ont été retestées sur ce nouveau deployment.
- `production_deployments_enabled=false`. Le déploiement ad_hoc historique marqué Production `da1f1528` existe toujours, n'a pas les bindings D1/B2/auth nécessaires et n'a pas été modifié. Ne pas le supprimer, reconfigurer ou redéployer.
- Preview bindings : D1 `DB` et Workers AI `AI`; aucun Service Binding, R2, KV ou Durable Object namespace binding. La liste des namespaces Durable Objects du compte est vide.
- Variables Preview présentes par nom/type : B2 key IDs/secret text, Google Client ID (plain text), Turnstile site key (plain text), Turnstile secret (secret text), callback scanner secret (secret text), et variables de configuration usuelles. Aucune valeur secrète n'a été lue. Les variables `PAPI_SANDBOX_ONLY`, `PAPI_SANDBOX_API_KEY`, `PAPI_SANDBOX_SIGNING_SECRET` sont absentes.
- Le code Turnstile accepte le hostname exact configuré ou un sous-domaine de celui-ci; l'alias Preview est donc compatible avec ce test de suffixe. Cela ne prouve pas la réussite de Siteverify avec un challenge réel.
- Cloudflare Containers API a renvoyé 401 indiquant que le déploiement de Containers exige Workers Paid. Aucun Container/app payant n'a été créé et aucun plan n'a été activé.

### D1 Preview — lecture seule
- Base `digital-learning-marketplace-preview`, UUID `8ff2703d-da67-41ff-8b3d-a933c74fe809`.
- Migrations `0001` à `0019` appliquées; les tables métier et ledger sont présentes. Les compteurs d'API list-database ne sont pas utilisés comme preuve de schéma; `sqlite_master` et `d1_migrations` ont confirmé le schéma/migrations.
- SELECT status counts : users=2, KYC `not_started` pour les deux; products=1 `rejected`; media_assets=1 `rejected`; media_inspections=0; media_scan_jobs=0; purchases=0; papi_payment_attempts=0; wallet_transactions=0; withdrawal_requests=0.
- Toutes les requêtes D1 de ce checkpoint étaient SELECT-only : `changed_db=false`, `rows_written=0`. Aucun fixture, transaction, compte ou statut n'a été ajouté/modifié.

### Blocages et action exacte requise
- **Auth E2E — BLOCKED :** code Google Identity Services ID-token, vérification JWT serveur, Turnstile Siteverify et RBAC présents; Client ID/site key sont configurés par métadonnées. Aucun login/consentement Google ou challenge humain n'a été réalisé. Le propriétaire doit autoriser l'origine JavaScript exacte du Preview utilisé dans son Google OAuth Web Client, puis effectuer lui-même le sign-in et le Turnstile. Tester ensuite Member `/api/me` = 200, Member route admin = 403, Admin route autorisée = 200. Aucun token/cookie à transmettre.
- **Papi Sandbox E2E — BLOCKED :** les 3 variables Sandbox dédiées manquent et le D1 n'a aucun produit approved (seul produit rejected). Le propriétaire doit créer une application Papi Sandbox séparée, saisir les credentials directement dans Cloudflare Preview secrets, puis créer/valider un produit synthétique approuvé et lancer success/failure/expiry/idempotence/webhook/reversal tests. Aucun live payment.
- **KYC/compliance/payout — BLOCKED :** les deux users sont `not_started`, aucun KYC case/document workflow/provider payout sandbox/withdrawal limits configurés. Le modèle juridique, contrat provider, limites, source-of-funds/risk gates et conservation des documents doivent être déterminés avant implementation et payout sandbox. Admin hold/reject uniquement; payout reste disabled.
- **Scanner privé — BLOCKED :** aucun `MEDIA_SCAN_DISPATCH` Service Binding, aucun service privé ClamAV/FFprobe, aucune clé B2 dédiée read-only; pas de R2/KV binding. GitHub Actions sert aux tests synthetic seulement; les fichiers privés vendeurs ne sont pas transférés aux runners ni aux scanners publics. Le test EICAR runner historique ne scanne pas les objets B2. Le téléphone/Termux n'est pas un scanner ni un build host.
- **Production — BLOCKED :** ne pas toucher au déploiement Production-labelled historique. Aucun live payment, payout, wallet custody, production secret ou déploiement Production n'est autorisé par cette session.

### Connecteurs et agents
- Cloudflare MCP authentifié; lectures API Cloudflare du projet/Preview/D1 effectuées. Pas de ressource Cloudflare Agent à créer pour poursuivre : le MCP permet déjà l'administration API; un Agent personnalisé serait un Worker + Agents SDK + Durable Object configuré par du code, pas un simple objet "create agent".
- Cloudflare Agent Lee est le copilote intégré au Dashboard (beta); ce n'est pas une ressource que le MCP crée. Le custom Agents SDK peut utiliser Durable Objects SQLite, mais il ne résout ni l'authentification humaine, ni les clés Papi, ni le scanner lourd.
- **Mada Commander Remote** : plugin personnel privé enregistré en scope `USER`, mais ChatGPT a retourné `not_installed`; aucun outil `mada_*` n'est exposé dans le tool registry de cette session. Ne pas inventer d'appel MCP; l'utiliser uniquement lorsque le propriétaire l'a connecté et que les outils apparaissent.
- **Desktop Commander Pascal** : le device online observé est `localhost` Android/Termux. Aucun travail repo/build/scanner n'a été réalisé sur ce device; ne pas l'utiliser pour le projet tant qu'il s'agit du téléphone. Le compte Mercia n'a pas été utilisé comme compte DC.
- Opera Browser Connector : onglet initial `about:blank`; navigation Preview a expiré et un second listing a timeout. Pas de preuve de navigation/login/consentement.
- Aucun secret lu/affiché, aucune écriture D1, aucun fichier média privé transféré, aucun paiement/retrait/payout, aucun plan payant, aucun changement Production.

---

## Correction de l'état Production — vérification read-only du 9 décembre 2026, 18:36 UTC

**Important :** le contrôle détaillé de Cloudflare révèle qu'un déploiement Pages marqué `environment=production` existe déjà. Il avait été créé en mode `ad_hoc` le 8 décembre 2026 à 05:46 UTC, depuis la branche `main`, commit `3dba2b9d137fa176200b96386d9702408f7da067` (`docs: record live Preview browser and API smoke`). URL : `https://da1f1528.academie-numerique-preview.pages.dev`. Les cinq étapes de création avaient réussi.

### État réel de ce déploiement Production-labelled
- GET `/` : HTTP 200, titre Académie Numérique.
- GET `/api/health` : HTTP 200 mais `database=not-configured`, `storage=not-configured`, `mediaScanner=not-configured`, `payments=disabled`.
- GET `/api/products` : HTTP 503, erreur D1 binding `DB` non configuré.
- GET `/api/me`, `/api/admin/moderation`, `/api/me/wallet` : HTTP 503, service d'authentification non configuré.
- Le projet Cloudflare indique toujours `production_deployments_enabled=false`; ce réglage empêche les nouveaux déploiements automatiques depuis main mais **ne supprime pas** ce déploiement ad_hoc déjà créé.
- Cette URL est donc un déploiement historique portant l'étiquette Production, mais son backend n'est pas configuré et il n'est pas prêt à la production. Ne pas le présenter comme une mise en production fonctionnelle.
- Aucun changement, suppression, correction, secret, binding, DNS ou déploiement n'a été effectué sur cet environnement pendant l'audit. Le statut ci-dessus provient uniquement de GET read-only.

Cette correction remplace toute phrase historique qui affirmerait qu'aucun déploiement Production n'existe. Garder l'environnement intact et demander une décision explicite du propriétaire avant de retirer, modifier ou remplacer ce déploiement.

---

## État opérationnel vérifié — 9 décembre 2026, 18:30 UTC

> Ce checkpoint est prioritaire sur tous les instantanés historiques ci-dessous. Il a été relu depuis GitHub, l'API Cloudflare Preview, D1 en SELECT-only et le smoke HTTP depuis Termux. Aucune écriture D1 n'a été effectuée.

### GitHub, historique et CI
- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; branche de référence : `main`.
- HEAD `main` au moment du contrôle : `b868bcf65c4a38444868903cd7c9652dcf7b56ab` (commit documentaire du 9 décembre à 18:13:26 UTC).
- PR #121 (reprise des leases expirés), #122 (UI premium), #125 (PWA/manifest et breakpoint responsive) et #134 (upload universel + contrat callback scanner) sont fusionnées. PR #134 fusionnée à 18:11:59 UTC dans le commit `b16f8e53b587ac3baedb13f07fdc96681d6e61c3`, 27 fichiers modifiés.
- CI main #1720, run `48371189320`, sur le SHA exact `b868bcf...` : SUCCESS. Le job a terminé les tests, vérification SQLite/migrations et invariants de reversal/ledger, syntaxe JS navigateur et build. Log : **322 tests, 322 pass, 0 fail**; `npm run build` : `Build OK: public/ copied to dist/`.
- La seule PR ouverte recensée est #5, Draft, concernant la facturation de stockage vendeur. Elle reste non approuvée et non activée; aucune facturation n'est configurée. Aucun autre PR ouvert n'a été retourné par la liste GitHub.
- Termux : `~/learning-marketplace` est un checkout séparé sur `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, working tree propre. Il ne correspond pas au `main` GitHub actuel. Il n'a été ni synchronisé, ni changé, ni modifié durant ce contrôle.

### Cloudflare Pages Preview et smoke HTTP
- Projet `academie-numerique-preview`, source GitHub correcte, branche principale `main`, Preview activé; `production_deployments_enabled=false`.
- Dernier déploiement Preview contrôlé : `https://62e5b883.academie-numerique-preview.pages.dev`, ID `62e5b883-f8b2-47d8-a28d-080f783bb28c`, le 9 décembre à 17:56 UTC; étapes queued, initialize, clone_repo, build et deploy : SUCCESS. Alias : `https://verify-final-media-dispatch.academie-numerique-preview.pages.dev`.
- Smoke HTTP réel exécuté depuis Termux à 18:30 UTC : `/` HTTP 200 (titre Académie Numérique); `/api/health` HTTP 200, `ok=true`, D1 configured, storage configured (B2), scanner et dispatch `not-configured`, payments `disabled`; `/api/products` HTTP 200 avec `items=[]`.
- Routes protégées testées sans session : `/api/me`, `/api/admin/moderation`, `/api/me/wallet` retournent toutes HTTP 401. C'est le refus attendu sans jeton; aucun login/consentement OAuth ou challenge humain n'a été effectué.
- Opera DevTools localhost:9247 répond HTTP 200, mais l'onglet de travail était `about:blank`; aucun consentement ou interaction de compte n'a été tenté.

### D1 Preview — lecture seule
- Base `digital-learning-marketplace-preview`, ID `8ff2703d-da67-41ff-8b3d-a933c74fe809`.
- Migrations enregistrées : `0001` à `0019` (19 au total). `PRAGMA foreign_key_check` ne retourne aucune ligne.
- Comptages : users 2 (KYC `not_started` pour les deux); products 1 (`rejected`); media_assets 1 (`rejected`); media_inspections 0; media_scan_jobs 0; media_multipart_uploads 0; purchases 0; papi_payment_attempts 0; wallet_transactions 0; withdrawal_requests 0.
- Toutes les requêtes D1 de cette vérification indiquent `changed_db=false` et `rows_written=0`. Aucun enregistrement métier ni aucun objet B2 n'a été modifié.

### Blocages réellement restants
- **Scanner privé BLOCKED** : configuration Pages Preview relue par métadonnées : D1 `DB` et Workers AI `AI`; aucun Service Binding, aucun binding R2/KV, aucune variable ou clé scanner dédiée read-only. Les noms des secrets existants ont été vus sans lire leur valeur. Ni service privé ClamAV/FFprobe ni clé B2 distincte à accès read-only ne sont raccordés. Le scanner doit rester fail-closed; aucun média non inspecté ne peut être approuvé.
- **Auth E2E BLOCKED** : tests OIDC/Turnstile présents, mais aucun login Google, consentement, challenge Turnstile humain ou matrice RBAC authentifiée en navigateur n'a été exécuté.
- **Papi Sandbox E2E BLOCKED** : le code/les tests synthétiques couvrent signature, read-back, idempotence, règlement, commissions et reversals; les variables d'environnement Papi Sandbox n'existent pas dans la configuration Preview relue. Aucun checkout fournisseur E2E.
- **Retraits BLOCKED** : KYC des deux comptes non commencé; limites opérationnelles, règles de conformité et payout sandbox non configurés. Admin hold/reject uniquement; aucun approve/paid/payout disponible.
- **Catalogue vide** : 0 produit approuvé; contenu vendeur autorisé, upload et inspection réels requis avant publication.
- Aucun secret lu/affiché, aucun contenu privé transféré à GitHub Actions ou scanner public, aucun paiement, wallet movement, retrait, payout, plan payant ni changement Production effectué durant cette session. Le déploiement Production-labelled historique décrit dans la correction ci-dessus existe déjà et reste non configuré.

### Prochaines actions
1. Fournir le prompt du document `docs/CLOUDFLARE_AGENT_PROMPT.md` à Cloudflare Agent pour le diagnostic Preview et l'analyse du scanner privé gratuit; aucune création payante ou modification Production.
2. Laisser le propriétaire effectuer le login/consentement/challenge humain lorsqu'il sera nécessaire; reprendre ensuite les tests authentifiés.
3. Configurer un compte Papi Sandbox dédié par l'interface sécurisée (valeurs jamais copiées dans Git ou le chat), puis faire un checkout E2E Sandbox.
4. Définir KYC/compliance/risk/limits et sandbox payout avant de lever les restrictions de retrait.
5. Refaire le contrôle Preview après toute modification et conserver les contrôles Production/live payments désactivés jusqu'à revue distincte.

---

## Checkpoint opérationnel vérifié — 9 décembre 2026, 18:12 UTC

### Git, merge et CI
- Dépôt : `pascalnanousympathie-alt/digital-learning-marketplace`.
- PR #134 (`verify/final-media-dispatch-20261209`) fusionnée le 2026-12-09 à 18:11:59 UTC.
- Commit de merge : `b16f8e53b587ac3baedb13f07fdc96681d6e61c3`; HEAD `main` vérifié après mise à jour documentaire : `2ddcf0e11e780426f1868341fd8a2a22d099ac2c`.
- CI #1714 push et #1715 pull_request sur le HEAD PR : SUCCESS, **322 tests, 322 pass, 0 fail**; migrations SQLite, invariants commissions/reversals, attestation média, syntaxe JS et build PASS. L'arbre de code du merge est identique au HEAD testé. Les deux commits suivants ne modifient que README/PROJECT_STATUS.
- Aucun worktree local n'a été ouvert; état Git constaté via GitHub refs/PR, pas via `git status` local.

### Cloudflare et D1 Preview
- Pages project `academie-numerique-preview`, source GitHub correcte, previews activés et `production_deployments_enabled=false`.
- Dernier déploiement Preview observé : `https://62e5b883.academie-numerique-preview.pages.dev`, branche `verify/final-media-dispatch-20261209`, SHA `42d5c5d42c61fe125d10f0b360fc7e70bdb99141`; queued/initialize/clone_repo/build/deploy SUCCESS.
- D1 Preview `digital-learning-marketplace-preview` (ID `8ff2703d-da67-41ff-8b3d-a933c74fe809)); migrations 0018 et 0019 appliquées, 19 migrations au total.
- Lecture seule D1 : 2 users, 1 product (status rejected), 1 media_asset, 0 media_inspections, 0 media_scan_jobs, 0 purchases, 0 papi_payment_attempts, 0 wallet_transactions, 0 withdrawal_requests; 0 foreign-key violations.
- La configuration Preview expose les noms des variables B2 et secrets, mais aucune valeur secrète n'a été lue. Aucun binding `MEDIA_SCAN_DISPATCH` n'apparaît dans la configuration Preview. Les variables Papi Sandbox ne sont pas configurées dans la liste relue.
- Le smoke HTTP/UX n'est pas validé : web.open refuse l'URL Preview et Opera Browser Connector a expiré après 30 secondes. Ne pas revendiquer de test navigateur.

### État fonctionnel et gates
- Upload universel privé, MIME par signature, objet sans extension client, contrôle d'accès admin/acheteur, callback HMAC, nonce/lease, métadonnées vidéo et migrations 0018/0019 : intégrés dans main via PR #134 et CI PASS.
- Scanner réel : **BLOCKED** par absence d'hôte privé ClamAV/FFprobe durable et de binding. Workers Free (10 ms CPU, 128 MB) ne garantit pas le scan complet 2 Gio; Containers nécessite Workers Paid. Garder les médias non inspectés privés/pending.
- Auth : tests unitaires OIDC/Turnstile PASS; login OAuth réel et challenge humain E2E non vérifiés.
- Paiements : adaptateur Papi Sandbox et read-back/webhook/idempotence/settlement/fees/commissions/reversal couverts par tests synthétiques; compte/credentials Sandbox et checkout externe E2E absents.
- Retraits : demandes idempotentes, vérification solde/limites, compliance hold si KYC non vérifié, manual risk review si KYC vérifié; admin hold/reject seulement. Aucun approve/paid/payout n'est permis.
- BNB checkout désactivé; aucun paiement réel, wallet movement, retrait ou payout.
- Aucun secret affiché, aucun média privé envoyé à GitHub Actions ou à un scanner tiers, aucun service payant, aucun déploiement Production.

### Prochaines actions
1. Agent Cloudflare : smoke HTTP/UX Preview, vérifier le mapping des bindings et proposer une architecture scanner privée gratuite; ne pas créer de ressource payante.
2. Scanner : ne raccorder le binding qu'après qu'un hôte privé contrôlé et sa clé B2 read-only aient été vérifiés.
3. Auth E2E : navigateur fonctionnel + consentement/challenge humain raha takian'ny fournisseur.
4. Paiement E2E : compte Papi Sandbox et secrets injectés par l'utilisateur via l'interface sécurisée, sans les afficher dans le chat.
5. Retraits : KYC/compliance/risk policy et sandbox, payout maintenu désactivé jusqu'à validation.

---

## Checkpoint opérationnel vérifié — 9 décembre 2026, 17:50 UTC

### Références Git et CI
- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; branche `main` relue via GitHub refs : `9bc3e191dc405652dc0d683b8ac309c61868cd25`.
- PR #134 : branche `verify/final-media-dispatch-20261209`, HEAD `7b75ee62b06d68fdb0d54b5742ee13632e9ea520`; ouverte, mergeable, non fusionnée. Comparaison GitHub : 72 commits ahead, 0 behind; aucun changement dans main.
- CI PR #1708 (push, run `48366177697`) et #1709 (pull_request, run `48366194559`) sur le SHA exact `7b75ee62b06d68fdb0d54b5742ee13632e9ea520` : SUCCESS. Chaque log : **322 tests, 322 pass, 0 fail**; migrations SQLite, foreign keys, invariants commissions/reversals, attestation média, syntaxe JS et build PASS.
- Le document `docs/SCANNER_FREE_TIER_FEASIBILITY.md` a été créé, rouvert et vérifié sur cette branche.

### Cloudflare Pages Preview — relecture API
- Projet `academie-numerique-preview` : source GitHub correcte; `production_deployments_enabled=false`; previews activés.
- Déploiement Preview le plus récent : `https://f06ebbf2.academie-numerique-preview.pages.dev`, ID `f06ebbf2-ad4e-49df-bc44-6f434f371752`, branche `verify/final-media-dispatch-20261209`, SHA `7b75ee62b06d68fdb0d54b5742ee13632e9ea520`; queued/initialize/clone_repo/build/deploy SUCCESS.
- Preview conserve D1 `digital-learning-marketplace-preview` et Workers AI `AI`. Les noms des variables/secrets Google, Turnstile, B2 et callback HMAC sont visibles dans les métadonnées; aucune valeur secrète n'a été lue. Google Web Client ID et Turnstile Site Key sont configurés en texte public.
- Aucun binding de service `MEDIA_SCAN_DISPATCH` n'apparaît dans la configuration Pages Preview. Le secret `MEDIA_SCAN_CALLBACK_SECRET` est de type `secret_text`; cela ne crée pas le scanner.
- Les variables Papi Sandbox dédiées ne figurent pas dans la configuration Preview relue. BNB checkout reste `false`. Production demeure désactivée.
- Tentative récente Opera Browser Connector `list_tabs` : timeout 30 secondes, aucun résultat navigateur exploitable. Aucun login/consentement/challenge E2E n'est revendiqué.

### État réel des sous-systèmes
- Scanner : contrat de dispatch/callback HMAC, nonce/lease, métadonnées vidéo et migrations 0018/0019 présents et testés. Étude de faisabilité confirme que Workers Free (10 ms CPU, 128 MB) ne fournit pas l'environnement requis pour ClamAV/FFprobe sur 2 Gio; Containers n'a pas d'allocation Free et nécessite Workers Paid. Aucun service scanner privé/ClamAV/ffprobe ni binding dispatch raccordé; aucun objet B2 privé n'a été lu ni envoyé à un tiers. Les médias non inspectés restent privés/pending.
- Auth : Google OIDC, validation d'audience/signature/exp/issuer et Turnstile Siteverify sont couverts par tests unitaires; Google Client ID et Turnstile Site Key figurent dans Preview. Aucun login réel, consentement OAuth ou challenge humain E2E n'est revendiqué.
- Paiements : Papi Sandbox adapter, read-back, webhook signé, idempotence, settlement, frais prestataire, commissions et reversal sont couverts par tests synthétiques. Aucun compte/credential Papi Sandbox configuré, donc aucun checkout fournisseur E2E. Aucun paiement réel.
- Retraits : demandes idempotentes, contrôle solde/limites, KYC non vérifié => compliance_hold, KYC vérifié => manual_risk_review_required, admin hold/reject seulement; endpoint et tests confirment qu'aucune action approve/paid ni payout n'est permise. Limites opérationnelles et KYC/compliance réels non configurés.
- CI/tests ne prouvent pas un scan privé réel, une session OAuth réelle, un paiement Papi réel/sandbox externe, ni un payout.

### Confidentialité et périmètre
- Aucun secret n'a été lu, copié ou affiché. Aucun fichier vendeur réel, objet B2, paiement, wallet, retrait ou payout n'a été modifié.
- Aucun merge, changement Production, activation paiement ou service payant effectué.
- L'état de ce checkpoint vient des métadonnées GitHub Actions et Cloudflare lues en lecture seule, pas d'un `git status` local; aucun worktree local n'a été inspecté dans cette session.

---

## État vérifié — 9 décembre 2026 — médias universels et contrat scanner

### GitHub et CI
- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; `main` reste au SHA `9bc3e191dc405652dc0d683b8ac309c61868cd25`.
- PR #134 : branche `verify/final-media-dispatch-20261209`, commit applicatif `0fa6a20861b5e489a9fdd53c0d25201d5743953d`; la tête documentaire testée juste avant ce checkpoint était `305fa1d75febf32d218d265b81a2f5a6a3b8abe1`. PR ouverte, mergeable et non fusionnée; aucun changement dans `main`.
- CI #1695 (commit applicatif), #1701 (checkpoint précédent), #1702 (push) et #1703 (pull_request) : chacun a terminé SUCCESS avec **322 tests, 322 pass, 0 fail**. Vérification SQLite/migrations et invariants financiers PASS; syntaxe JS et build PASS.
- Aucun commentaire ni review de PR n'est enregistré au dernier contrôle. PR #5 seller-storage billing reste Draft/non activée.

### Cloudflare Pages Preview
- Projet `academie-numerique-preview`; build `npm run build`, sortie `dist`; déploiements Production désactivés.
- Preview applicatif : https://cd7670cc.academie-numerique-preview.pages.dev/ — cinq stages SUCCESS.
- Dernier Preview documentaire vérifié : https://db2b0216.academie-numerique-preview.pages.dev/ — commit `305fa1d75febf32d218d265b81a2f5a6a3b8abe1`, queued/initialize/clone_repo/build/deploy SUCCESS.
- Le smoke HTTP direct n'a pas pu être confirmé avec l'outil Web; les preuves disponibles sont les stages Cloudflare SUCCESS. Ne pas présenter cela comme un test HTTP/E2E.

### Médias et migrations
- Upload multipart universel jusqu'à 2 Gio; MIME détecté côté serveur depuis les signatures; inconnus/exécutables classés `application/octet-stream`; objets privés sous des clés UUID sans extension client.
- Prévisualisation inline limitée à PDF/MP4/WebM. Les autres formats sont transmis comme pièces jointes opaques avec `nosniff`; accès admin de revue et téléchargement acheteur restent protégés par rôle/achat/statut.
- Le callback HMAC reçoit `detectedMediaType` et `durationSeconds`, avec nonce/lease/objet/taille liés au job. Une vidéo propre exige une durée positive; la modération et le trigger DB bloquent l'approbation sans durée vérifiée.
- Migrations 0018 et 0019 appliquées au D1 Preview. Vérification lecture seule : migrations 0001–0019 présentes (0009 provient de PR #5 Draft et n'existe pas dans main); trigger `media_video_approval_requires_duration` présent; 4 index multipart; 0 upload multipart; `PRAGMA foreign_key_check` vide. Aucun enregistrement métier modifié.
- Le CI vérifie les migrations et les invariants en SQLite mémoire; cela ne constitue pas un scan antivirus réel.

### Scanner et sécurité — BLOQUÉ
- `MEDIA_SCAN_DISPATCH`, service scanner privé/ffprobe et clé B2 dédiée `listFiles/readFiles` restent absents. Le callback HMAC est configuré par nom côté Preview, mais aucun scanner n'y est connecté.
- Aucun fichier vendeur réel n'a été envoyé à GitHub Actions ou à un tiers ni analysé; conformément à la consigne, les scans réels sont différés au lancement Production. Aucun objet B2 n'a été lu, écrit, supprimé ou transféré pendant cette livraison.
- Le test EICAR antérieur sur Termux a détecté la signature, mais l'exécution n'a pas fourni de preuve de service scanner complet et persistant; le téléphone Android n'est pas retenu comme hôte de scan de production.
- D1 Preview : users=2, products=1 (0 approved), media_assets=1 (0 approved), inspections=0, scan_jobs=0, multipart uploads=0, purchases=0, wallet_transactions=0, withdrawal_requests=0. Aucun secret n'a été lu.

### Autres gates non résolus
- Google OAuth/Turnstile : configuration présente par métadonnées, mais consentement humain, challenge réel et sessions E2E Admin/Moderator/Member non vérifiés.
- Papi Sandbox : application/credentials absentes; aucun checkout sandbox E2E. BNB reste désactivé.
- Retraits : KYC non commencé, limites et payout sandbox non configurés; retrait/payout désactivés.
- Catalogue : aucun produit approuvé/public; contenu autorisé et inspection complète requis.
- Production : aucun déploiement, paiement, wallet movement, retrait, payout ou activation de facturation n'a été réalisé.


---

## État vérifié — 9 décembre 2026, après fusion UI #122 et PWA #125

- `main` = `886600cd5cebe018494c7e69d0d95ece915bf9f4`. PR #119 (documentation), #121 (lease recovery), #122 (UI premium) et #125 (PWA + responsive header) sont fusionnées. PR #118 et #120 sont fermées comme remplacées. PR #123 est le présent checkpoint documentaire; PR #5 seller-storage billing reste Draft.
- CI pré-merge PR #122 #1549 : 308/308 PASS, build OK; CI pré-merge PR #125 #1575 : 310/310 PASS, build OK, migrations/foreign keys, Papi sandbox settlement/reversal et financial invariants PASS. CI post-merge main #1551 pour #122 : 308/308 PASS. Le run post-merge #125 n'était pas encore visible au moment de ce snapshot.
- Preview UI #122 : `https://77fb5c93.academie-numerique-preview.pages.dev/`, deployment `77fb5c93-5f14-42a0-b2f4-8254f0f516fa`, cinq stages SUCCESS.
- Preview PWA #125 : `https://ca6dfba0.academie-numerique-preview.pages.dev/`, deployment `ca6dfba0-0b90-48f7-a0d4-5b67353693a4`, cinq stages SUCCESS.
- UI/PWA : thème clair/sombre, navigation mobile accessible, manifest, icônes SVG/PNG 192/512, bouton d'installation conditionnel, sans service worker ni cache offline. Le breakpoint header/menu est maintenant 980 px avec un test à 950 px. Le hero/catalogue de main est conservé.
- D1 Preview relu en SELECT-only : migrations 0001–0017; users=2, products=1 rejected, media_assets=1 rejected, purchases=0, wallet_transactions=0, withdrawal_requests=0, Papi attempts=0, media_scan_jobs=0. Les deux utilisateurs ont KYC `not_started`; aucune écriture D1.
- Scanner : callback HMAC secret présent par nom/type, valeur non lue; binding `MEDIA_SCAN_DISPATCH`, service scanner privé et clé B2 scanner `listFiles/readFiles` dédiés absents. Aucun objet B2 scanné/transféré.
- Authentification : Google Client ID et Turnstile sitekey présents par métadonnées; aucun consentement/login/CAPTCHA réel ni E2E authentifié confirmé.
- Paiements : Papi Sandbox app/credentials absents; aucune transaction sandbox; BNB désactivé. Ledger/refund invariants couverts par CI mais aucun achat sandbox E2E.
- Retraits : KYC non commencé, limites non configurées, payout sandbox absent; aucun payout réel.
- Catalogue : aucun produit approuvé/public. Il faut du contenu autorisé et une inspection complète avant publication.
- Browser Connector : `list_tabs` a expiré deux fois après 30 s; les outils exposés ne permettent pas click/type/upload. Desktop Commander Pascal est Online, mais `list_processes` a timeout et le diagnostic shell est resté pending. Aucun restart n'a été fait.
- Aucun secret lu, aucun fichier privé transmis à un runner/tiers, aucun objet B2 modifié, aucun paiement/wallet/retrait/payout, et aucun déploiement Production.

---

## Snapshot vérifié — 2026-12-09, après fusion PR #119

- Base main vérifiée avant ce checkpoint documentaire : f041d24d8fc5e63b72a64a48e503b40c4936422e.
- PR #121 (récupération des leases scanner expirés) et PR #119 (documentation/runbook) sont fusionnées. La CI post-merge de PR #119 #48331060893 : 301/301 tests PASS, 0 fail; migrations/ledger, syntaxe JavaScript et build PASS.
- PR #118 (UI premium) reste ouverte. PR #120 (PWA/logo) reste ouverte et dépend de #118. PR #5 (seller-storage billing) reste Draft/non approuvée.
- Preview documentaire #119 : https://20487a65.academie-numerique-preview.pages.dev/ — commit 13b7d7c09694f055b030bf3e0c8762f5792de5d7; queued, initialize, clone_repo, build et deploy SUCCESS.
- Le commit main f041d24 a créé un enregistrement Pages de type production, mais les cinq étapes queued/initialize/clone_repo/build/deploy sont toutes idle; aucun build ni déploiement Production n'a été exécuté.
- D1 Preview : migrations 0001–0017; SELECT-only audit, changed_db=false et rows_written=0. Users=2; produits=1 rejeté; média=1 rejeté; purchases=0; wallet_transactions=0; withdrawal_requests=0; Papi attempts=0; media_scan_jobs=0. Les deux utilisateurs ont KYC not_started.
- Configuration Preview : Google Client ID et Turnstile sitekey présents; les noms des secrets Turnstile, B2 et callback HMAC sont présents par métadonnées, valeurs non lues. Aucun PAPI_* ni limite de retrait configurés. Aucun binding MEDIA_SCANNER/MEDIA_SCAN_DISPATCH; aucune clé B2 scanner read-only dédiée.
- Opera Browser Connector : quatre appels (list_tabs ×2, go_to_page, history) ont échoué par timeout 30 s. Les outils disponibles n'offrent pas click/type/upload; aucun login/consentement/Turnstile E2E n'est confirmé.
- Aucun média privé n'a été transféré à GitHub Actions ou à un tiers; aucun objet B2, paiement, wallet, retrait ou payout n'a été modifié.

---
## Snapshot vérifié — 2026-12-09, après fusion de PR #121 et audit des blocages

### GitHub
- main est au commit 6c2ef5523b7716b130662c8c52693670ea4271d2, résultat du squash merge de PR #121.
- PR #121 est fermée et fusionnée. Son CI préalable a validé 301/301 tests; le check-run post-merge #48330405862 est completed/success avec tests, vérification SQLite/ledger, syntaxe navigateur et build terminés avec succès.
- PR #118 (UI) et PR #119 (documentation) restent ouvertes. PR #120 (PWA/logo) est empilée sur #118. PR #5 (seller-storage billing) reste Draft.
- Aucun merge UI, changement Production, paiement, mouvement wallet ou payout n'a été effectué.

### Cloudflare Preview et D1
- D1 Preview digital-learning-marketplace-preview : migrations 0001 à 0017 présentes. Les vérifications effectuées sont des SELECT uniquement, changed_db=false, rows_written=0.
- Comptages : users=2, products=1, media_assets=1, purchases=0, wallet_transactions=0, withdrawal_requests=0, papi_payment_attempts=0, media_scan_jobs=0. L'unique produit et le média sont rejected; aucun produit public approuvé n'est disponible.
- Les deux utilisateurs ont kyc_status=not_started. Les limites WITHDRAWAL_DAILY_LIMIT_MGA et WITHDRAWAL_MAX_REQUESTS_PER_DAY ne sont pas configurées.
- Les noms des entrées Preview GOOGLE_CLIENT_ID, TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY, B2_KEY_ID, B2_APPLICATION_KEY et MEDIA_SCAN_CALLBACK_SECRET sont présents dans les métadonnées; aucune valeur secrète n'a été lue. Aucun paramètre PAPI_* n'est configuré.
- Aucun binding de service MEDIA_SCANNER ou MEDIA_SCAN_DISPATCH n'est configuré. Le seul Worker Script listé, digital-learning-marketplace, ne possède aucun binding. La clé B2 scanner séparée et limitée en lecture n'est pas disponible.
- Aucun objet B2 n'a été lu, écrit ou supprimé durant cet audit.

### Browser Connector et accès distant
- Trois opérations Opera Browser Connector (list_tabs, go_to_page, history) ont échoué avec UNAVAILABLE: No browser response before the 30-second deadline. Aucune navigation ni lecture de page n'est donc confirmée.
- Les outils Opera disponibles permettent de lister/lire les onglets, l'historique, les captures et la navigation; ils ne fournissent pas d'action click/type/upload. La connexion ne peut donc pas, à elle seule, effectuer un consentement Google, résoudre un challenge humain ou remplir un formulaire.
- Desktop Commander: l'appareil du compte Mercia est Offline; l'appareil Online listé sous le compte Pascal n'a pas répondu à list_processes (timeout). Aucun processus n'a été redémarré ni modifié.

### État des sept blocages
1. Scanner privé : toujours bloqué par l'absence du service scanner, du binding dispatch et d'une clé B2 dédiée read-only.
2. Authentification E2E : configuration Google/Turnstile présente par métadonnées, mais aucun consentement, challenge réel ni session authentifiée vérifiée.
3. B2 E2E : upload, inspection, modération et téléchargement d'un objet réel non démontrés; le média rejeté n'a pas été modifié.
4. Papi Sandbox : application/credentials absentes; aucune transaction de test.
5. Ledger E2E : invariants couverts par CI, mais aucune transaction d'achat sandbox réelle.
6. Retraits : KYC non commencé pour les deux utilisateurs, limites non configurées, payout désactivé.
7. Catalogue : aucun produit approuvé; du contenu réel et une inspection complète sont nécessaires avant publication.

Aucun fichier privé n'a été transmis à GitHub Actions ou à un service tiers. Aucun secret n'a été affiché. Production, paiements réels, retraits et payouts restent désactivés.

---
## Snapshot vérifié — 2026-12-09, après audit Cloudflare et contrat scanner

### GitHub et CI
- HEAD `main` confirmé : `75ea4abd10fa880ff08c4c0522d3829695eaf6ed`.
- PR #118 (UI), #119 (documentation), #120 (PWA/logo, empilée sur #118) et #121 (récupération des jobs de scan expirés) sont encore ouvertes et mergeable; aucun merge n'a été fait pendant ce contrôle.
- CI des commits HEAD actuels : PR #118 run 48116349953 SUCCESS; PR #119 run 48252214421 SUCCESS; PR #120 run 48249452178 SUCCESS; PR #121 run 48251908276 SUCCESS.
- Les changements des PR restent hors de `main` jusqu'à revue/merge distincte.

### Cloudflare Pages Preview — état lu et contrôlé
- Projet `academie-numerique-preview`, source GitHub correcte. `production_deployments_enabled=false`; aucun déploiement Production n'a été lancé.
- Preview conserve le binding D1 `DB` vers `digital-learning-marketplace-preview` (`8ff2703d-da67-41ff-8b3d-a933c74fe809`) et le binding Workers AI `AI`.
- Preview contient les secrets `B2_KEY_ID` et `B2_APPLICATION_KEY` (type `secret_text`), ainsi que `TURNSTILE_SECRET_KEY`. Les valeurs n'ont jamais été lues ni affichées.
- Un secret aléatoire HMAC de 256 bits a été créé et enregistré comme `MEDIA_SCAN_CALLBACK_SECRET` de type `secret_text` **dans Preview seulement**. Une copie privée de la matière de clé est stockée sous `~/.config/academie-numerique/` dans Termux avec permissions `0600`; la valeur n'est pas présente dans GitHub ou dans ce document.
- Les secrets B2 existants sont restés intacts. Aucun identifiant/secret B2 scanner dédié, restreint au bucket en lecture seule, n'est configuré.
- Pas de `services` binding `MEDIA_SCAN_DISPATCH`, pas de queue producer, pas de R2 binding et pas de service scanner. Le code de production de jobs utilise `MEDIA_SCAN_DISPATCH`; `MEDIA_SCANNER` est seulement observé par le endpoint health comme indicateur de présence.
- Cloudflare exige que `fail_open` soit identique en Preview et Production; après rejet d'une modification Preview seule, les deux valeurs ont été passées à `false` puis relues. Les variables/bindings Production restent vides et `production_deployments_enabled` reste `false`. Aucun déploiement n'a été déclenché par ce changement de configuration.
- Les 20 derniers déploiements lus sont tous de type Preview; aucun ne provient de `main`. Le dernier est issu de la branche documentaire, pas de Production.

### D1 Preview — audit lecture seule
- Lecture Cloudflare API réussie (contrairement à la session Agent Lee précédente): `d1_migrations` contient les migrations `0001` à `0017`.
- Les tables `media_assets`, `media_inspections`, `media_scan_jobs` et les triggers d'attestation complète sont présents. Le contrôle a lu `sqlite_master` et `d1_migrations`; `rows_written=0`, aucune migration ou donnée n'a été modifiée.
- Aucune donnée privée de membre n'a été exportée.

### Contrat scanner et authentification — lecture du code `main`
- La route admin `functions/api/admin/media/[id]/scan-job.js` exige `env.MEDIA_SCAN_DISPATCH.fetch`; elle adresse le service interne `https://media-scan-dispatch.internal/jobs`.
- Le callback est `POST /api/internal/media-scan-callback`; secret attendu : `MEDIA_SCAN_CALLBACK_SECRET`; en-tête : `x-media-scan-signature: sha256=<64 hex>`, calcul HMAC-SHA256 sur le corps JSON brut.
- Le callback exige un job encore actif, une échéance non expirée, nonce/lease correspondants, l'identité exacte de l'objet, le nombre d'octets total, SHA-256, `scanComplete=true` et `limitsExceeded=false`. Le trigger D1 empêche de déclarer `clean` sans attestation complète.
- `functions/_shared/b2-storage.js` utilise les variables B2 globales `B2_S3_ENDPOINT`, `B2_BUCKET`, `B2_KEY_ID`, `B2_APPLICATION_KEY`. Ces secrets servent au stockage applicatif; le scanner doit avoir une clé distincte limitée en lecture au bucket privé.
- Google OIDC vérifie la signature RS256, l'issuer, l'audience unique exacte, la fenêtre temporelle et `email_verified`; les rôles sont chargés depuis D1. `/api/me` exige Turnstile action `login`; la soumission vendeur exige `seller_submission`. L'E2E réel avec consentement/login/CAPTCHA humain reste à faire par le propriétaire.

### Blocages et limites confirmés
- Le seul appareil Desktop Commander actuellement Online est Android/Termux ARM64 (`isLinux=false`); les autres appareils listés sont Offline. Le diagnostic précédent ClamAV sur ce téléphone a expiré; il ne constitue pas un hôte Linux privé adéquat pour une analyse intégrale fiable. Aucun daemon ClamAV n'a été lancé.
- Le secret HMAC est prêt côté Preview et sauvegardé localement, mais il n'est pas configuré sur un scanner car aucun hôte scanner privé approprié n'est disponible. Aucun test HMAC end-to-end ou scan antivirus n'est revendiqué.
- Une clé B2 dédiée `listFiles` + `readFiles` limitée au bucket `academie-numerique-private` doit encore être créée dans Backblaze puis configurée côté scanner. Ne pas réutiliser les clés applicatives existantes.
- Papi Sandbox: aucune variable Papi n'existe dans Preview; paiement reste désactivé (`BSC_CHECKOUT_ENABLED=false`). Une application Papi Sandbox dédiée et ses deux secrets restent à fournir/configurer.
- Aucun changement 2FA au niveau du compte Cloudflare: `enforce_twofactor` reste un réglage de compte nécessitant l'enrôlement préalable de l'administrateur.

Aucune donnée D1, aucun objet B2, aucun paiement, wallet, retrait, payout, Production deployment ou credential existant n'a été modifié lors de cet audit, hormis le nouveau secret HMAC Preview et le réglage `fail_open=false` requis par Cloudflare.

---

## Snapshot vérifié — 2026-12-09, après CI #1507/#1508 et audit D1 Preview

### Dépôt, branches et PR
- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; branche principale `main`.
- HEAD `main` vérifié : `75ea4abd10fa880ff08c4c0522d3829695eaf6ed`. PR #117 (plafond d'upload aligné sur la capacité de scan complet) est **merged** depuis le 2026-12-08 à 16:12:42 UTC; PR #115 (synchronisation stable Preview) est aussi merged.
- PR #118 (UI premium) reste ouverte et non fusionnée. PR #120 (logo SVG, icônes et manifeste PWA) reste ouverte et non fusionnée, empilée sur PR #118. Aucun de ces changements UI n'est dans `main`.
- PR #121 (`fix/expire-stale-media-scan-jobs`) est ouverte et mergeable, basée directement sur `main`, HEAD `5a684520c37698e147f3e744410cabc859c4a8a3` (commit documentaire après le commit de code `1ea61046ad4ac1cbf51cca30612aefde34cbe253`). Elle corrige la récupération des jobs de scan asynchrones expirés; aucun merge n'a été effectué.
- PR #119 (documentation) reste ouverte; ce snapshot met à jour sa branche uniquement. Le worktree Termux est distinct et n'a pas été changé.

### CI et Preview
- PR #121 : CI #1507/#1508 sur le correctif applicatif et #1510/#1512 après la mise à jour de documentation : **SUCCESS**. Logs #1507/#1510 : **301 tests, 301 pass, 0 fail**, vérifications SQLite/migrations et invariants de ledger, syntaxe JavaScript et build `Build OK: public/ copied to dist/`.
- Preview isolé de PR #121 : `https://492269ad.academie-numerique-preview.pages.dev/`; Cloudflare Pages API a confirmé le stage `deploy: success` pour le commit `1ea61046ad4ac1cbf51cca30612aefde34cbe253`.
- Smoke HTTP confirmé sur ce Preview : `GET /api/health` retourne HTTP 200, `ok=true`, DB et stockage B2 configurés, scanner et dispatch `not-configured`, paiements `disabled`. Les autres routes n'ont pas toutes été revalidées pendant ce checkpoint.
- Preview UI PR #120 distinct : dernier déploiement vérifié `https://8b53bf5a.academie-numerique-preview.pages.dev/`. Il ne s'agit ni de `main` ni de Production.

### D1 Preview — lecture seule, 2026-12-09
- Base `digital-learning-marketplace-preview` identifiée par son nom/UUID connu. Les migrations distantes **0001 à 0017** figurent toutes dans `d1_migrations`; aucune n'a été réexécutée.
- Comptages relus en SELECT : users=2, products=1, media_assets=1, media_inspections=0, media_scan_jobs=0, purchases=0, papi_payment_attempts=0, wallet_transactions=0, withdrawal_requests=0.
- L'unique produit et son unique PDF (695 octets) sont tous deux `rejected`. Aucun achat, entitlement ou scan en cours n'a été observé. Aucun backfill d'inspection, changement de statut, purge ou lecture d'objet B2 n'a été effectué.
- Les requêtes D1 étaient en lecture seule : `changed_db=false`, `rows_written=0`.

### Stockage, scanner et configuration Preview
- Pages Preview : DB D1 et stockage B2 général `configured`; secrets B2 généraux présents par nom/type, sans lecture de leurs valeurs. Cela ne constitue **pas** une clé scanner dédiée read-only.
- Aucun binding `MEDIA_SCANNER` ni `MEDIA_SCAN_DISPATCH`, aucun service scanner et aucune clé B2 séparée en lecture seule au scanner. `MEDIA_SCAN_CALLBACK_SECRET` est bien présent dans Cloudflare Pages Preview (type `secret_text`, confirmé par audit API en lecture seule); sa valeur n'a pas été lue. Le endpoint scan échoue toujours fermé faute de dispatch/service et de clé B2 dédiée; les médias ne peuvent pas passer à `clean` par défaut.
- Les migrations de cycle de vie/attestation/jobs sont déjà en place. Le scan reste bloqué sur l'infrastructure de confiance, pas sur une migration absente.
- Diagnostic Termux/Android : ClamAV 1.5.5 installé mais aucun service `clamd` actif/socket; configuration actuelle `MaxFileSize/MaxScanSize=128M`, pas de service runit clamav. RAM disponible observée ~955 MiB, swap presque saturé, stockage libre ~12 GiB. Le test EICAR antérieur a expiré après 90 s. Ce téléphone n'est pas une cible fiable pour scanner des médias jusqu'à 2 GiB. Aucun fichier utilisateur n'a été envoyé à un scanner tiers ou à GitHub Actions.
- Fail-closed demeure impératif : aucune inspection propre simulée, aucun scan partiel/hash seul, aucun média pending/rejected rendu public.

### Authentification et paiements
- Variables Preview Google OIDC et Turnstile configurées par nom/type, mais aucun flux interactif de consentement/login/CAPTCHA ni test E2E authentifié Admin/Moderator/Member n'a été accompli.
- Papi Hosted Checkout est dans le code; l'application Papi Sandbox et ses variables dédiées Preview restent absentes. Aucun achat sandbox E2E. BNB est désactivé; health indique payments disabled.
- Aucune transaction, reversal, entrée wallet ou demande de retrait n'a été créée. Les retraits restent dépendants des gates éligibilité, limites, KYC/compliance et risk review.

### Phases restantes
1. **Scanner de confiance — BLOCKED** : disposer d'un hôte privé suffisamment dimensionné, d'un Service Binding dispatch/scanner, d'un secret callback HMAC saisi dans Preview et d'une clé B2 dédiée read-only; exécuter EICAR, faux positif/négatif contrôlés et scan complet PDF/MP4/WebM avec hash/taille exacte. Ne pas utiliser le téléphone actuel ni un service public tiers pour contourner ce blocage.
2. **Authentification E2E** : consentement Google et résolution du challenge Turnstile, puis tests de session et RBAC. Une action interactive/consentement de l'utilisateur sera requise.
3. **B2/modération E2E** : après scanner fonctionnel seulement, upload Preview, inspection complète, review admin, approbation/rejet et accès acheteur. Le média QA rejeté actuel reste intact.
4. **Papi Sandbox** : application Sandbox dédiée + secrets Preview saisis directement par le propriétaire; tests checkout/callback/idempotence/reversal sans argent réel.
5. **Ledger/retraits** : scénarios synthétiques de commissions et reversal; définir KYC/compliance, risk, limites et payout sandbox. Aucun payout réel.
6. **Seller storage billing** : PR #5 reste non approuvée; besoin d'une décision métier sur quota, prix, cycles, litiges et consentement.
7. **Brand final et Production** : le nom et logo restent provisoires; revue finale, PR UI séquencées, et autorisation Production distincte avant toute publication.
- PR #121 corrige également le traitement des jobs de scan expirés : lors d'une nouvelle demande admin, seuls les jobs non consommés dont le TTL 30 min est échu deviennent `expired`; le lease d'inspection n'est libéré qu'après expiration et absence de job actif, avec audit. Un lease encore valide reste protégé. Ce changement ne crée pas de scanner.

### Limites et sécurité
- Aucun secret n'a été affiché ni lu; seules les noms/types de variables ont été listés.
- Aucune migration D1, modification de donnée distante, lecture/écriture/suppression d'objet B2, connexion Google, paiement, mouvement de wallet, payout, merge ou déploiement Production n'a été exécuté.
- `PARALLEL_ORCHESTRATION_RUNBOOK.md` a été ajouté dans cette branche de documentation (PR #119); il ne sera dans `main` qu'après fusion de la PR.
- Worktree local Termux : branch `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, clean et synchronisé avec son propre upstream; il est distinct de GitHub `main` et n'a pas été modifié.

> Les snapshots historiques qui suivent sont conservés pour traçabilité; ce snapshot du 2026-12-09 prévaut pour l'état courant.

---

# PROJECT_STATUS — Académie Numérique

## Snapshot vérifié — 2026-12-08, après merge PR #117 et CI main #1459

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`.
- `main` HEAD : `75ea4abd10fa880ff08c4c0522d3829695eaf6ed` (merge PR #117, alignement upload/scan).
- PR #114 (Papi Hosted Checkout), #115 (synchronisation de la branche stable `preview`), #116 (documentation) et #117 (plafond d'upload compatible avec scan complet) sont **merged**. PR #117 a été fusionnée dans main à 2026-12-08 16:12:42 UTC.
- GitHub Actions sur le HEAD main : run #1459 (push) **SUCCESS**, run #1457 (pull_request) **SUCCESS**. Les jobs ont terminé les étapes tests, invariants SQLite/ledger/reversal, syntaxe JavaScript navigateur et build. PR #117 CI #1446 : **298/298 tests PASS**. Aucun échec n'est rapporté pour ces runs.
- PR #115 a synchronisé le code Papi vérifié vers la branche stable `preview`. Smoke post-merge exécuté dans Opera sur `https://preview.academie-numerique-preview.pages.dev/` : la page française charge; `GET /api/health` renvoie `ok:true`, D1/B2 `configured`, scanner/dispatch `not-configured` et payments `disabled`; `GET /api/config` renvoie le Google Client ID public et le Turnstile sitekey, avec Papi Sandbox et BSC désactivés; `GET /api/products?limit=50&offset=0` renvoie `items:[]`. Les routes `/api/me`, `/api/admin/moderation` et `/api/me/wallet` renvoient le message d'authentification requise sans jeton. Le formulaire affiche le conteneur Turnstile et l'iframe Google Sign-In, mais aucun challenge humain ni login interactif n'a été terminé.
- Cloudflare Pages project `academie-numerique-preview` : les contrôles antérieurs confirment `production_deployments_enabled=false`. Le smoke public du Preview stable est passé pour les routes listées ci-dessus, mais il ne prouve pas le login interactif, le scan média, le cycle B2 complet ni les paiements. Aucun déploiement Production n'a été autorisé.
- D1 Preview `digital-learning-marketplace-preview` : migrations distantes vérifiées `0001` à `0014` seulement. Papi migrations `0015`–`0017` passent en SQLite isolé mais ne sont pas appliquées à D1 distant. Aucun achat réel ou sandbox E2E n'est prouvé.
- Papi Hosted Checkout est présent dans main pour MVola, Orange Money, Airtel Money et BRED; le checkout reste désactivé tant que l'application Papi Sandbox dédiée et les variables Preview nécessaires ne sont pas configurées. Ne jamais utiliser une boutique Papi Production comme substitut sandbox. Aucun paiement, remboursement externe ou transfert n'a été exécuté.
- BNB checkout reste protégé par deux gates et désactivé : `BSC_CHECKOUT_ENABLED=false`; `BSC_LIVE_PAYMENTS_APPROVED` n'est pas configuré. Aucun mouvement wallet, retrait payé ou payout n'a eu lieu.
- Retraits : l'API et l'interface de revue admin existent; toute demande reste en `compliance_hold`. Aucun mécanisme d'approbation vers paiement ou de transfert externe n'est implémenté. Les limites, KYC/compliance/risk et payout sandbox restent à finaliser.
- Wallet multi-devises : API et affichage des soldes natifs sont disponibles; aucune conversion FX MGA fictive n'est calculée.
- Turnstile : l'intégration fail-closed est fusionnée dans main (PR #62), avec Siteverify, contrôle hostname/action et tests. Les secrets restent Preview-only. Un challenge humain réel et un login Google interactif n'ont pas encore été validés de bout en bout.
- Google OAuth Web Client ID dédié est configuré en Preview selon PR #36; le formulaire Google Sign-In a été vu, mais aucune session authentifiée réelle n'est prouvée dans ce contrôle.
- Stockage B2 : bucket Preview privé `academie-numerique-private`; aucun secret n'a été lu. Aucun cycle complet upload → GET/checksum → preview modérateur → modération → téléchargement acheteur n'est encore démontré.
- Scanner : le workflow asynchrone fail-closed et migration `0013_async_media_scan_jobs.sql` sont dans main via PR #50. Le plafond partagé de PR #117 refuse désormais les fichiers de plus de 2 GiB avant création multipart; 26 MiB reste accepté et la limite exacte de 2 GiB est couverte par tests. Cela empêche les fichiers non scannables d'entrer dans le flux, mais ne fournit pas un scanner opérationnel.
- Les bindings `MEDIA_SCANNER`/`MEDIA_SCAN_DISPATCH`, le secret de callback HMAC et une clé B2 read-only dédiée au scanner ne sont toujours pas configurés. La migration `0013` n'est pas appliquée au D1 Preview distant. Aucun objet B2 réel n'a été scanné; les médias restent privés/pending jusqu'à attestation complète.
- Diagnostic ClamAV/Termux du 2026-12-08 : ClamAV 1.5.5 et bases officielles (168 MiB) sont présents, mais aucun service runit `clamav` n'existe (`sv status clamav` → service directory missing). Le `clamd.conf` existant limite `MaxScanSize`/`MaxFileSize` à 128 MiB. Un test isolé avec limites temporaires 2 GiB a laissé `clamd` charger la base sans créer de socket après plus de 60 s; RSS a atteint ~793 MiB alors que la mémoire système disponible était ~863 MiB et swap libre ~118 MiB. Le daemon de test a été arrêté pour protéger l'appareil et les fichiers temporaires supprimés. Ce diagnostic indique une contrainte de mémoire/initialisation; il ne prouve pas que ClamAV est définitivement inutilisable, mais aucun scan local PASS ni service persistant n'est revendiqué.
- Worktree Termux `~/learning-marketplace` : branche `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, clean et synchronisé avec son upstream local; il reste un ancien checkout distinct du main GitHub `75ea4ab`. Aucun switch, fetch, pull, reset, stash ou changement local n'a été effectué. Le runbook `PARALLEL_ORCHESTRATION_RUNBOOK.md` n'existe pas dans le dépôt.
- Issue #38 reste ouverte comme checklist Preview readiness; issue #41 décrit le périmètre Turnstile mais l'implémentation a été fusionnée via PR #62. Les PR #37/#42/#53/#54 sont fermées comme superseded; PR #50 et PR #62 sont fusionnées.
- Aucun secret n'a été affiché ou lu. Aucun D1 write/migration distante, B2 object operation, live payment, wallet movement, payout, seller billing, Production configuration ou Production deployment n'a été effectué pendant ce contrôle.

### Phases restantes — critères de sortie

1. **Scanner privé** : PR #50 fournit le contrat async fail-closed, PR #117 limite l'admission à 2 GiB, mais le scanner reste absent. Choisir et provisionner un service de scan fiable; fournir une clé B2 read-only dédiée, un dispatch Preview et un callback HMAC nonce/lease-bound. Ne jamais exposer le média publiquement ni publier un artifact. L'essai ClamAV local du 2026-12-08 n'a pas atteint le socket après plus de 60 s et a consommé ~793 MiB RSS; retester seulement avec une stratégie mémoire sûre. Appliquer la migration 0013 distante uniquement après revue et vérification du service.
2. **Google/Turnstile/RBAC E2E** : réaliser un vrai challenge Turnstile et un login Google dans le navigateur, puis vérifier /api/me, les rôles Admin/Moderator/Member, les refus d'accès et l'absence de side effects sur échec. Ne pas demander ni copier de mot de passe, OTP ou secret dans le chat.
3. **B2 lifecycle E2E** : avec un objet privé jetable uniquement, vérifier multipart upload, read-back, identité exacte de l'objet, taille/checksum, preview admin, rejet/approbation et suppression de l'objet de test. Garder les médias réels pending/private tant que l'attestation complète n'est pas vérifiée.
4. **Papi Sandbox** : créer une application Papi Sandbox dédiée et saisir les deux credentials directement dans Cloudflare Preview; ne jamais les transmettre dans le chat. Revoir le code, appliquer 0015–0017 au D1 Preview seulement après contrôle, puis exécuter checkout/callback/retry/status/commission/reversal en sandbox sans argent réel.
5. **Ledger** : effectuer un achat de test sandbox autorisé pour prouver les répartitions 50/50 et 50/25/25, le net payé, les frais provider séparés, le double-entry, l'idempotence et les inversions. Aucun transfert wallet réel.
6. **Retraits** : définir et configurer les limites métier, l'éligibilité, KYC/compliance/risk, revue manuelle et adaptateur sandbox. Les demandes restent en compliance_hold; aucun payout réel ni bouton d'approbation-vers-paiement.
7. **Seller billing** : PR #5 reste Draft/non approuvée. Obtenir une décision métier explicite sur quota, prix, cycle, litige et prélèvement avant toute activation.
8. **Preview stable** : smoke post-merge exécuté le 2026-12-08 sur l'alias stable; health, config, catalogue vide et refus des routes protégées sans jeton vérifiés. Reste à terminer le challenge Turnstile et le login Google interactifs.
9. **Production** : revue sécurité finale après les phases précédentes et autorisation explicite distincte. Production, live payment, custody, automatic payout et seller billing restent désactivés.

> Les sections historiques ci-dessous documentent les anciennes phases; ce snapshot vérifié prévaut pour l'état courant.

## Implemented prototype
- Static HTML/CSS/JavaScript marketplace UI and local demo data.
- Catalogue/search and product cards.
- Media statistics derived from metadata: video count, document/PDF count, total duration, total bytes.
- Seller submission eligibility: at least one paid purchase of an approved product with an approved video; ebook/document-only purchase is insufficient. Profile and seller API use the same D1 rule.
- Global referral URL helper.
- Commission split helpers for 50/50 and 50/25/25 policies, net of discount with provider fees separate.
- Wallet D1 schema/migrations; last commit adds triggers requiring pending same-currency transactions and balanced debit/credit entries before posting.
- Cloudflare Pages Functions include health, public product-read, Google-authenticated member, paid-purchase-gated seller submission and reviewer-only moderation endpoints with invalid-body and refusal-reason validation (prototype; cloud bindings not configured).
- Real payments, withdrawals, KYC, custody and external-wallet signing are not enabled.

## Verified on 2026-12-02 in Termux
- Git: branch main, HEAD d25a75f before project documentation; working tree was clean before documentation additions.
- Historical Termux checks below are an early prototype baseline, not the current test count. Latest GitHub Actions evidence is recorded in the final checkpoint below.
- npm run build: PASS; public/ copied to dist/.
- SQLite in-memory migrations: PASS for 0001_initial_schema.sql and 0002_payments_referrals_audit.sql; 14 tables created; no production database was modified.
- Local preview: http://127.0.0.1:4173/ returned HTTP 200 during verification.
- Public Cloudflare Quick Tunnel: https://dawn-consortium-swing-transactions.trycloudflare.com/ returned HTTP 200 on 2026-12-02 at 07:53 local time. This URL is ephemeral, not a production deployment and has no uptime guarantee.
- These checks do not prove production deployment or full E2E/auth/payment readiness.

## Current runtime and limits
- Local preview process observed at port 4173: python3 -m http.server 4173 --bind 127.0.0.1 --directory public.
- Cloudflare Quick Tunnel process observed running at PID 14870 for the local preview. Keep in mind the URL changes if the tunnel process is restarted.
- Opera DevTools endpoint observed on localhost:9247. noVNC uses Xvnc display :1 (1280x800). Do not restart noVNC or unrelated service processes as a shortcut.
- ChatGPT account was signed in within Opera, but the Projects/Recents sidebar remained in a skeleton/loading state; a fresh ChatGPT tab remained at Loading. Browser clicks did not respond and Opera Browser Connector reported the tab not ready within 10 seconds. This runtime snapshot predates the dedicated ChatGPT Project setup; see the verified setup section below.

## Important production gaps (must not be hidden)
- Google OAuth remains unconfigured because no real Web OAuth Client ID has been created/entered into Cloudflare Pages. The code now gets the public Client ID from `GET /api/config`, supplied by the Preview variable `GOOGLE_CLIENT_ID`; no API Key or Client Secret is needed for the current GIS ID-token flow.
- Cloudflare Pages Preview is not configured or deployed. `wrangler.toml` intentionally has no D1/R2 IDs; create a Preview D1 database and private R2 bucket, then attach bindings `DB` and `MEDIA_BUCKET` to Preview.
- Migrations 0001–0007 have not been applied to remote D1. Apply them only to a newly created Preview database after verifying it is empty and the database name is correct. Keep Production database separate. The BNB schema migrations do not activate payment while `BSC_CHECKOUT_ENABLED` is absent/false.
- `BSC_CHECKOUT_ENABLED` remains absent/false; the checkout and confirmation endpoints return 503 by design. No real wallet transfer or payment has been performed.
- The accounting refund/chargeback endpoint reverses internal commission entries only. It does not send tokens back to a payer or perform an external blockchain refund.
- No end-to-end browser test against configured Cloudflare Pages + D1 + private R2 + Google OAuth + BNB RPC has been completed. CI tests use isolated mocks and do not prove deployed runtime readiness.
- Antivirus/content inspection for uploads and cleanup of abandoned R2 multipart uploads remain outstanding.
- No payout/withdrawal execution or KYC provider is enabled. Do not turn on billing, live settlement, wallet custody or production deployment as part of routine code work.

## Next engineering steps
1. Create a Google OAuth 2.0 Client ID of type **Web application** and add the exact Preview branch origin `https://feature-live-catalogue-api.<project>.pages.dev` to Authorized JavaScript origins. No Google API Key, Client Secret or redirect URI is needed by the current GIS callback flow.
2. Connect the GitHub repository to Cloudflare Pages with `main` as Production branch and `feature/live-catalogue-api` as a Preview branch. Set the Preview variable `GOOGLE_CLIENT_ID`; configure Preview-only D1 `DB` and private R2 `MEDIA_BUCKET` bindings.
3. Create a new, separate D1 database named `digital-learning-marketplace-preview`; inspect that it is empty, then apply migrations 0001–0007 in order once. Do not touch Production D1.
4. Deploy only the Preview branch and run authenticated E2E tests for sign-in/RBAC, catalogue, seller multipart upload, moderation, purchase library and API fail-closed behavior; keep `BSC_CHECKOUT_ENABLED` false and do not send a test payment.
5. Add upload content inspection and abandoned multipart cleanup, then repeat the targeted security and regression suite.

## ChatGPT Project setup — 2026-12-02
- Created the dedicated ChatGPT Project named Académie Numérique; it appears in the Projects sidebar.
- Project instructions were populated from CHATGPT_PROJECT_INSTRUCTIONS.md, saved, and verified by closing/reopening Project settings: 5,482 characters persisted and the repository reference remained present.
- PROJECT_STATUS.md was uploaded and is visible in the Project's Sources tab.
- Project memory setting remains Default (shared memory), not Project-only.
- No starter chat was successfully submitted inside the Project; the draft composer remained unsent. The Project itself, instructions and status source are in place.

## Earlier prototype verification baseline — 2026-12-02
- Work was continued after reconnecting the Android/Termux device to Desktop Commander account Pascal (`nhmireille@gmail.com`); the Nanou account was logged out. The device is online under Pascal.
- Fixed SQL product search wildcard handling: `LIKE` patterns now explicitly use `ESCAPE '\\'`, and the helper escapes literal backslash, `%`, and `_` characters.
- Fixed demo moderation consistency: approving or rejecting a product also propagates the matching review status to its media metadata; the helper validates statuses and does not mutate the input array.
- Regression tests added for both fixes.
- Latest full verification: JavaScript syntax PASS; 12/12 Node tests PASS (0 failures, 0 cancellations); `npm run build` PASS; both SQL migrations PASS in a fresh in-memory SQLite DB (15 tables); SQL `LIKE ... ESCAPE` assertions PASS for literal `%`, `_`, and backslash; `git diff --check` PASS; local Preview HTTP 200; public Quick Tunnel HTTP 200.
- These are prototype checks only. Google OIDC and D1-backed seller/moderation APIs have since been added below, but browser login, Cloudflare bindings, private R2 media, order entitlements, payment webhooks/providers, refund reversals and controlled withdrawals remain unimplemented or unconfigured.

## Backend authentication and seller/moderation increment — 2026-12-02

- Added Google OpenID Connect ID-token verification: RS256 signature, Google issuer, configured audience, signing-key ID lookup, expiry/issued-at checks and verified-email requirement. Google signing keys are cached according to the provider cache-control header.
- GET /api/me provisions a first-time D1 account with role member; returning accounts keep their database role. Token claims never assign admin/moderator privileges.
- POST /api/products requires a verified identity and at least one paid purchase, validates server-side fields, persists a pending product and writes its audit event in one D1 batch.
- GET /api/admin/moderation is limited to moderator/admin, returns pending-product and media metadata without private object keys. POST /api/admin/moderation updates product/media states and writes a moderation event in one D1 batch; refusal requires a reason.
- Targeted regression coverage includes valid/invalid Google tokens, role-spoofing denial, reviewer-only queue access and paid-purchase seller eligibility.
- Latest full checks after adding seller-submission and moderation-action regression coverage: 30/30 Node tests PASS; JavaScript syntax PASS across Functions/assets/tests; npm run build PASS; both migrations PASS in an in-memory SQLite database (14 tables); git diff --check PASS; local static preview HTTP 200.
- This remains a backend prototype, not a production deployment: GOOGLE_CLIENT_ID and the D1 binding are not configured in Cloudflare; browser Google sign-in has not been wired; R2 uploads/private review, orders/entitlements, payments and withdrawals remain incomplete.


## Browser authentication and API wiring — 2026-12-02

- Replaced the demo profile header with Google Identity Services sign-in UI. Historical implementation initially read a blank Client ID from `public/assets/config.js`; this has been superseded by the 2026-12-03 runtime config endpoint `GET /api/config`.
- Google ID token is held only in page memory and sent as a Bearer token to `GET /api/me`; it is not persisted in localStorage/sessionStorage.
- Seller form now submits title/description/category/price to `POST /api/products`; the server performs the paid-purchase eligibility check. Local fake purchase eligibility and localStorage seller submissions were removed.
- Moderation queue and approve/reject actions now call the protected moderation API. Rejection requires a reason in the UI; server-side role checks remain authoritative.
- At the earlier browser-wiring checkpoint, selected media metadata was read locally only; the seller upload workflow was subsequently implemented in the 2026-12-02 section below. Seed catalogue remains explicitly prototype/demo data; the Python static preview does not execute Pages Functions.
- OAuth Client ID and Cloudflare Pages bindings are not configured here. No live login, D1 operation, production deployment or payment action has been claimed or performed.


## Cloudflare deployment preparation — 2026-12-02

- Added `CLOUDFLARE_SETUP.md` with Google OAuth, D1 binding/migration, Pages Preview deployment and private R2 prerequisites. It explicitly does not deploy or enable billing.
- Corrected README to reflect that browser Google Sign-In and protected seller/moderation API wiring now exist; actual OAuth/D1 runtime remains unconfigured.
- `wrangler.toml` contains Pages build output only. No D1 database ID or R2 bucket binding is available in this workspace; no placeholder IDs or secrets were added.
- Cloudflare Pages deployment remains BLOCKED pending authorized account configuration: OAuth Client ID, D1 database/binding, and Preview environment. No Wrangler CLI or authenticated Cloudflare session was established during this step.
- Build PASS; Node tests 30/30 PASS; `git diff --check` PASS.


## Private media upload API — 2026-12-02

- Initial implementation of `POST /api/products/:id/media` used a single streamed request and a 25 MiB cap. This version was superseded on 2026-12-02 by the multipart upload implementation documented below.
- The current implementation uses R2 multipart with 8–64 MiB adaptive parts and D1 upload state; it retains the 30-media quota, ownership/status checks, MIME/signature validation, private object keys and audit logging.
- Uses server-generated object keys; on D1 batch failure, attempts to delete the staged R2 object. No public object URL or private key is returned.
- Added 9 isolated upload tests: 9/9 PASS (valid upload, auth, signature, MIME, ownership, product state, quota, D1 rollback).
- Runtime remains BLOCKED until Cloudflare Pages binds a private R2 bucket as `MEDIA_BUCKET` and D1 as `DB`. Moderator media review/download, signed short-lived URLs and deeper file inspection remain to implement; do not expose uploads publicly.

## Accès privé des médias pour la modération — 2026-12-02
- Ajout de `GET /api/admin/media/:id`: authentification Google existante + rôle D1 `moderator`/`admin`, média limité au statut `pending`, types PDF/MP4/WebM en liste blanche, lecture en flux depuis `MEDIA_BUCKET` privé.
- La réponse ne révèle jamais `private_object_key`; nom de fichier généré côté serveur, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` et CSP restrictive.
- 7 tests dédiés ajoutés. Vérifications complètes: 46/46 tests PASS, syntaxe JS PASS, `npm run build` PASS, `git diff --check` PASS.
- Toujours non opérationnel en environnement Cloudflare tant que les bindings D1 `DB`, R2 privé `MEDIA_BUCKET`, OAuth et déploiement Pages ne sont pas configurés. Le flux de revue est prêt côté API, mais l'interface de modération n'a pas encore été reliée à cet endpoint.


## Interface de prévisualisation des médias de modération — 2026-12-02
- Vérification de départ: branche `main`, HEAD `66d9e3e`, worktree propre et synchronisé avec `origin/main`.
- L'interface de modération affiche les médias attachés avec type, nom, taille et statut. Les boutons de prévisualisation n'apparaissent que pour les médias `pending` dont le MIME est PDF, MP4 ou WebM.
- Le navigateur récupère le contenu via `fetch` avec l'en-tête Bearer Google en mémoire; le serveur vérifie le rôle D1 et diffuse depuis R2 privé. PDF dans iframe, vidéo avec contrôles natifs. Aucun lien R2 ni object key n'est envoyé au navigateur.
- La prévisualisation utilise une Blob URL locale temporaire, révoquée à la fermeture de la boîte de dialogue.
- Vérifications après modification: `npm test` 46/46 PASS; `npm run build` PASS; `node --check public/assets/app.js` PASS; `git diff --check` PASS.
- Aucun test E2E navigateur ni déploiement Cloudflare n'a été effectué. L'aperçu réel reste bloqué tant que `DB`, `MEDIA_BUCKET` privé, `GOOGLE_CLIENT_ID` et Pages Functions ne sont pas configurés dans Cloudflare.


## Formulaire vendeur et upload privé multipart — 2026-12-02
- Le formulaire crée la proposition via `POST /api/products`, récupère l'ID produit, puis transfère les fichiers PDF/MP4/WebM en multipart vers `/api/products/:id/media`.
- Actions API: `POST action=create`, `PUT action=part`, `GET` état des blocs, `POST action=complete`, `DELETE` annulation. Le serveur vérifie le JWT Google, le propriétaire, le statut du produit, MIME/extension et signature binaire du premier bloc. Aucun lien public ni objet-key R2 n'est renvoyé.
- Aucun plafond fixe de 25 MiB. Blocs adaptatifs de 8 à 64 MiB et maximum de 10 000 blocs (625 GiB théoriques); les limites Cloudflare par requête, mémoire, durée et plan restent applicables.
- La migration `0003_media_multipart_uploads.sql` conserve l'état de reprise, les ETags et la taille des blocs dans D1. Les médias ne sont insérés dans `media_assets` qu'après finalisation, avec statut `pending` et audit.
- En cas d'échec après création, l'ID du transfert et les fichiers sélectionnés restent en mémoire de page; une nouvelle soumission reprend les blocs manquants sans créer de produit doublon. Un rechargement de page n'est pas encore pris en charge comme reprise automatique.
- Tests ciblés multipart: 9 cas couvrant création, fichier >25 MiB, adaptation gros fichiers, signature, reprise, finalisation, annulation, authentification, MIME, propriété, statut produit, quota et rollback D1/R2. La suite complète et le build restent à confirmer.
- Runtime BLOCKED jusqu'à application de la migration 0003 et configuration des bindings privés Cloudflare `DB` et `MEDIA_BUCKET`, OAuth et Pages Functions. Aucun déploiement n'a été réalisé.

## 2026-12-02 — Bibliothèque des achats débloqués
- Ajout de `GET /api/me/purchases`: liste privée des achats payés du membre, regroupés par produit, avec uniquement les médias approuvés.
- Ajout de `GET /api/purchases/:purchaseId/media/:mediaId`: vérification serveur du propriétaire de l'achat, statut `paid`, statut `approved` du produit et du média, type MIME et stockage R2 privé. Réponse inline pour consultation et `?download=1` pour téléchargement.
- Espace membre: compteur réel d'achats payés, bibliothèque, lecteur PDF/vidéo et téléchargement.
- Limitation restante: aucun webhook/provider de paiement ne crée ou ne confirme encore le statut `paid`; la bibliothèque ne se débloquera qu'après une confirmation fiable enregistrée côté serveur. Paiements toujours désactivés; aucun déploiement réalisé.


## 2026-12-02 — Checkout idempotent et récepteur webhook normalisé
- Migration `0004_payment_attempts.sql`: tentatives rattachées à l'acheteur et à la commande, prestataire MGA, montant attendu, référence marchand unique, expiration, idempotency key unique par acheteur, transaction prestataire unique.
- `POST /api/checkout`: authentification Google, validation produit approuvé, interdiction auto-achat, montant calculé serveur, création atomique commande + tentative + audit, idempotence. Aucun montant venant du navigateur n'est accepté.
- `POST /api/webhooks/payments/:provider`: HMAC-SHA256, timestamp anti-rejeu ±5 min, contrôle provider/référence/montant/MGA/expiration/transaction unique, événement idempotent, confirmation du statut `paid` uniquement sur succès signé.
- Tests ciblés du webhook: 7/7 PASS (signature invalide, timestamp expiré, provider/type invalides, montant incohérent, succès, replay identique, réutilisation d'event ID).
- Limitation: aucun appel API MVola/Orange Money/Airtel Money et aucun adaptateur de callback natif n'est connecté. `paymentInitiation=provider_adapter_required`; paiement réel désactivé. Il faut intégrer et vérifier les formats/signatures officiels de chaque prestataire, configurer secrets Cloudflare et tester sandbox avant toute activation. Migration D1 distante non appliquée, aucun déploiement effectué.


## 2026-12-02 — BNB Chain crypto checkout (préparation)
- Checkout modifié pour n'accepter que les paiements crypto; mobile money rejeté et webhook mobile money désactivé (404).
- Migration `0005_bsc_crypto_payments.sql`: tentatives BNB Chain, Binance-Peg BSC-USD, 18 décimales, cotation MGA figée, idempotence et expiration.
- `POST /api/checkout` calcule le montant USDT depuis le prix MGA et le taux serveur `MGA_PER_USDT`; adresse de réception `BSC_PAYMENT_WALLET`.
- À cette étape initiale, le flux de confirmation on-chain et Connect Wallet n’étaient pas encore implémentés; voir le checkpoint suivant pour leur ajout. Migration distante non appliquée, aucun déploiement ni transaction réelle.


## 2026-12-02 — Vérification on-chain BNB et Connect Wallet
- Ajout `POST /api/crypto/confirm`: vérifie chain ID 56, receipt status, événement Transfer du contrat exact, wallet expéditeur, wallet destinataire, montant en unités exactes, 12 confirmations et hash non réutilisé. Mise à jour de l'achat + tentative via batch D1 et audit.
- Ajout UI Connect Wallet EIP-1193: demande l'accès au compte, demande le réseau BNB Chain et peut ajouter le réseau; adresse gardée uniquement en mémoire de page.
- Limitation: pas encore de bouton d'achat relié au catalogue réel ni d'envoi BEP-20 automatisé; les produits seed sont des exemples. Pas de migration D1 distante, paiement live ou déploiement.
- Vérification locale après ces changements: suite complète 62/62 PASS; build `npm run build` PASS; syntax checks JS PASS; `git diff --check` PASS; 5 migrations SQL appliquées sur SQLite mémoire PASS (sans toucher à D1 distant).

## 2026-12-02 — Affichage du wallet interne MGA

- `GET /api/me/wallet` fournit au membre connecté le solde MGA calculé depuis le ledger double-écriture `posted`, les commissions encore `pending`, les retraits réservés et les 20 derniers mouvements comptabilisés. Les chiffres simulés du tableau de bord ont été supprimés. Cette API est en lecture seule hors création d’identité par le middleware d’authentification; elle ne crédite aucun fonds et n’active ni dépôt, ni transfert, ni retrait.


## 2026-12-02 — GitHub Actions Linux CI
- Added .github/workflows/linux-ci.yml to main through PR #1 (squash commit 6b49e1f20dba1070f97421cb8a8d8d655b1680c7).
- Ubuntu 26.04 / Node.js 24.22.3; actions/checkout@v6 with persisted credentials disabled; actions/setup-node@v5; read-only contents: read; no deployment, secrets, remote migrations or payment activation.
- Verified run: 65/65 tests PASS, 0 failures; npm run build PASS.
- Evidence: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/46933212437

## 2026-12-02 — API-backed catalogue and BNB checkout safety gate (PR #2)
- Branch: feature/live-catalogue-api; PR #2 remains open and is not merged.
- Catalogue UI now requests approved records from GET /api/products in 50-item pages, with server-side search, category filtering and load-more pagination, maps server-provided video/document counts, duration and byte size, and labels online catalogue versus local demo fallback. The fallback remains for environments without configured Pages Functions/D1.
- Added pure normalization and regression tests for valid API rows, aggregate statistics, malformed counters, invalid price and unsupported category.
- Added a strict default-off gate to POST /api/checkout: BNB checkout returns 503 unless BSC_CHECKOUT_ENABLED is exactly true, even if rate and receiving address exist. Existing positive checkout tests explicitly opt into the flag; a regression test checks false/missing flag behavior.
- Updated README and Cloudflare setup guide; migration 0005 is optional and must not be applied blindly.
- Latest successful CI checkpoint before pagination changes, PR #2 head 8be48682d919734538b5a1fb1a7d7b2bc5f94670: 68/68 tests PASS, 0 failures; npm run build PASS; check conclusion success, 0 annotations. Evidence: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/46933862026
- Server-side pagination/search and the browser-script syntax-check step were added afterward. GitHub currently returns no check-run for latest head 512ae501737c01f8387d2ad884b3173925489312; these newest changes are therefore not yet verified by CI. A clean clone/test attempt was blocked because this execution environment cannot resolve github.com.
- No production settings, remote D1/R2 resources, wallet signatures, payments, or deployments were changed.
- Remaining: catalogue pagination/detail and checkout UI; order-to-commission posting and refund reversal; Cloudflare OAuth/D1/R2 configuration and Preview E2E. BNB checkout remains disabled by default.

- Latest hardening on PR #2: `POST /api/crypto/confirm` now also requires `BSC_CHECKOUT_ENABLED === "true"`; when the flag is absent/false, confirmation returns 503 before querying payment attempts or calling the BNB RPC. Regression coverage added; not yet CI-verified because GitHub reports no workflow run for the latest commits.

- PR #2 adds `GET /api/products/:id` for approved product details and approved media metadata only. The route never returns private R2 object keys. Catalogue `Découvrir` now opens a responsive product detail dialog. The payment CTA remains disabled in the UI; BNB checkout and confirmation are server-side fail-closed unless explicitly enabled. New product-detail tests are present but await a fresh CI run.

## Product detail and commission posting increment — PR #2
- Added public `GET /api/products/:id`; only approved products and approved media metadata are returned. Private R2 object keys are excluded. The catalogue **Découvrir** action opens a responsive detail dialog; the purchase CTA remains disabled in the UI.
- Added `functions/_shared/commission-posting.js`: server-side split calculation (50/25/25 seller/affiliate/admin, 50/50 without affiliate, seller-as-affiliate 50/50, admin-owned content 50/50 affiliate/admin), balanced MGA wallet postings and idempotency keys.
- BNB confirmation now prepares commission rows and wallet ledger entries in the same D1 batch as the paid transition. Every commission, wallet-account, transaction and ledger-entry insert is gated on the purchase actually being `paid` at the exact confirmation timestamp. Frozen/closed beneficiary accounts and missing clearing-account migration fail closed.
- Added optional migration `0006_commission_wallet_posting.sql` for a non-login system clearing identity, frozen MGA clearing wallet, and unique commission idempotency index. It is not applied remotely. A real admin user is still required for admin commission allocation.
- Added product detail and commission posting regression tests. GitHub Actions currently exposes no run/status for the latest branch head, so all changes after the earlier 68/68 checkpoint remain unverified. No payment flag, migration, wallet signature, merge or deployment was activated.
- Remaining: CI validation; Cloudflare OAuth/D1/R2 Preview integration and end-to-end sandbox verification. The checkout UI/transaction/confirmation path is implemented but not CI-verified. Product detail, referral attribution and accounting-only refund/chargeback reversal are present in PR #2. BNB checkout stays disabled by default. Product detail, referral attribution and accounting-only refund/chargeback reversal code are now present in PR #2 but not CI-verified. BNB checkout stays disabled by default.
- Referral increment: `GET /api/me` now provisions a unique code in `referral_codes`; `POST /api/checkout` validates an optional referral code, rejects unknown/self-referrals, and records `referral_attributions` in the same D1 batch as the pending purchase. This makes the affiliate recipient available to the commission posting calculation. New member-referral and checkout regression tests were added; CI has not yet run on this branch head.

## Accounting reversal increment — PR #2
- Added admin-only `POST /api/admin/purchases/:id/reverse` for `refund`/`chargeback` decisions with a required reason. It updates purchase entitlement state, reverses original commission rows and posts balanced wallet debit/credit reversals atomically.
- It refuses reserved commissions and insufficient unreserved MGA; migration `0006` adds a database-level active-wallet no-overdraft trigger and a unique `reversal_of` index for concurrency/idempotence. The route explicitly reports `externalRefund: false`: no on-chain refund or external transfer is sent.
- Added six route regression tests for admin RBAC, insufficient funds, reserved commissions, idempotence and reason validation. Not CI-verified; no remote migration applied.
- Payment expiry safety: confirmation now reads the mined block timestamp. An exact matching transfer is not discarded solely because confirmations arrive after quote expiry; late confirmations are marked in the audit and surfaced to the member. The UI prevents starting a new transfer from an expired quote. Regression cases were added; CI still pending.

## Validation evidence — 2026-12-03
- Latest PR head: `f7745a3b8845e5804b57df51a52e9acc31ef1fa6`; branch `feature/live-catalogue-api`; PR #2 open, not merged.
- GitHub Actions PR run #110 / ID `47019318060`: **96/96 Node tests PASS**, 0 failures; `node --check public/assets/app.js` PASS; `npm run build` PASS. Run #104 / ID `47018937931` also passed on the immediately preceding application-code commit.
- Root causes fixed during this validation:
  - Checkout returned 503 because its audit metadata referenced an undefined exchange-rate identifier; it now explicitly records the validated `rate` value.
  - Refund-route test mock omitted the SQL text from prepared-statement objects; the mock now records it so the assertions inspect the real prepared SQL.
  - Crypto-confirmation tests matched the generic `FROM users` substring inside a commission query before matching the purchase query; the purchase matcher now runs first. Production confirmation logic was not weakened.
- Ledger/schema review: migration 0005 has a unique transaction-hash constraint; migration 0006 has unique original commission-per-beneficiary-role and unique reversal references, plus a wallet no-overdraft trigger that subtracts pending/compliance-hold/approved withdrawal reservations.
- These checks are CI/unit/build evidence only. There has been no Cloudflare deployment, D1 remote migration, R2 live upload, live wallet signature, BNB payment, or external refund.
- Operational blocker: OAuth Client ID and Cloudflare D1/R2 bindings/Preview remain unconfigured; BNB checkout stays disabled by default.


## 2026-12-03 — Reprise durable du checkout BNB (PR #2)
- Ajout de la migration facultative `0007_checkout_resume.sql` pour conserver l'adresse publique du wallet expéditeur avec le hash de transaction.
- `POST /api/crypto/confirm` enregistre maintenant le hash et l'adresse wallet sur la tentative D1 avant toute interrogation RPC. Une reprise ultérieure accepte uniquement le même hash et la même adresse; une seconde transaction ne peut pas remplacer la première.
- Ajout de `GET /api/me/checkouts`, authentifié par Google, limité aux commandes pending du membre courant. Il renvoie uniquement les données nécessaires à la reprise, sans unités internes exactes ni clé d'idempotence.
- Après réception du hash EIP-1193, l'interface appelle immédiatement l'API de confirmation pour enregistrer le suivi. L'espace membre recharge les paiements en attente depuis D1 après une nouvelle authentification et propose **Reprendre** / **Vérifier à nouveau**.
- Le Google ID token reste uniquement en mémoire de page; aucune clé privée, seed phrase ou token n'est écrit dans localStorage/sessionStorage. Seuls le hash de transaction et l'adresse publique expéditeur sont persistés côté serveur, liés à l'acheteur authentifié.
- Pré-requis avant Preview: appliquer les migrations 0001 à 0007 dans D1 Preview, configurer Google OAuth Client ID et les bindings; conserver `BSC_CHECKOUT_ENABLED` absent/faux. Aucune migration distante, aucun paiement et aucun déploiement n'a été effectué.
- CI spécifique à ce changement: en attente du run associé au nouveau HEAD; le run #123 (96/96, syntaxe et build PASS) porte sur le commit précédent et ne certifie pas cette reprise.


## Validation finale — reprise checkout — 2026-12-03
- HEAD vérifié: `2ab50db7855e83e76d7f403084e5d26d22d0efd8`, PR #2 toujours ouverte et non mergée.
- GitHub Actions push run #144 (`47021059202`) et PR run #145 (`47021064667`): **101/101 tests PASS**, 0 échec; `node --check public/assets/app.js` PASS; `npm run build` PASS.
- Échec intermédiaire run #143: 3 assertions de tests vérifiant l'enregistrement du hash/sender comptaient également l'`INSERT` d'authentification Google dans le mock DB. La fixture a été corrigée pour ne comptabiliser que l'`UPDATE crypto_payment_attempts`; les 3 tests passent ensuite. Aucun assouplissement du code de sécurité production.
- Les tests couvrent la conservation du hash/sender avant le polling RPC, le refus du changement de hash, le refus du changement de wallet, l'authentification/scoping de la récupération checkout et l'absence de métadonnées internes dans la réponse.
- La migration `0007_checkout_resume.sql` est ajoutée mais non appliquée à Cloudflare D1. La fonction de reprise requiert les migrations 0005 et 0007 sur la même base Preview que les autres tables d'achat.
- Aucun déploiement, migration distante, paiement réel, signature wallet, ni activation de `BSC_CHECKOUT_ENABLED` n'a été effectué. OAuth Client ID, bindings D1/R2 et Preview restent des prérequis externes.

## 2026-12-03 — Configuration OAuth Google centralisée
- Suppression du Client ID vide codé dans `public/assets/config.js`; le navigateur lit désormais `GET /api/config`.
- La même variable Cloudflare Pages `GOOGLE_CLIENT_ID` est utilisée côté navigateur et Pages Functions pour vérifier l'audience. L'endpoint public ne retourne que ce Client ID, jamais un Client Secret, un token ou d'autres variables.
- Le flux GIS actuel nécessite un OAuth Client ID de type Web application, sans Google API Key, sans Client Secret et sans redirect URI pour le callback JavaScript.
- Tests ajoutés pour vérifier que l'endpoint ne retourne que le Client ID et reste sûr lorsque la variable n'est pas configurée.
- Origines Google à autoriser: domaine Preview stable/alias de branche et domaine Production, en HTTPS, sans chemin; configurer Preview en premier. Les variables et bindings Cloudflare doivent être configurés séparément pour Preview et Production.
- Aucun identifiant réel, secret, credential ou domaine supposé n'a été ajouté au dépôt.


## CI validation — Google OAuth runtime config + Preview guide — 2026-12-03
- Latest HEAD: `717f1e03de161fea3289e28f1736bb16c29429b7`; GitHub PR #2 remains open and unmerged.
- PR run #166 (`47022610151`) and push run #165 (`47022605411`): **103/103 tests PASS**, 0 failures; `node --check public/assets/app.js` PASS; `npm run build` PASS.
- Added public `GET /api/config` that returns only `GOOGLE_CLIENT_ID`; regression tests verify that client secrets, wallet address and unrelated environment values are never returned and that an unset variable produces an empty safe configuration.
- Browser sign-in now fetches this endpoint. The duplicate blank static config file was removed, so the same Cloudflare variable feeds the Google GIS button and backend token-audience verification.
- Updated Google/Cloudflare instructions with exact Preview OAuth origin, D1 Preview database name, D1/R2 binding locations and migration order 0001–0007. No real credential or infrastructure identifier was added.
- Cloudflare account authorization, Google Client ID creation, Preview bindings/deployment and D1 remote migrations remain BLOCKED pending operator setup. No production change or billing action occurred.


## Diagnostic Cloudflare/Opera — 2026-12-03
- Browser Connector itself responds: `list_tabs`, `screenshot` and `tab_content` work on a simple same-origin API JSON page. The failure is specific to the Cloudflare Dashboard SPA route: it stays at `Loading dashboard` or shows `Timeout — Request timed out`; `tab_content` on the SPA times out.
- Resource pressure was observed during the diagnosis: 15 renderer processes against the launcher's soft limit of 4; `MemAvailable` fell to about 142 MB and `SwapFree` to about 0. A renderer used about 32% CPU and about 551 MB RSS. Closing only the test/debug tabs removed that renderer and raised `MemAvailable` to about 921 MB. The Dashboard SPA still timed out after cleanup, so memory pressure contributed but is not the only cause.
- Authenticated read-only same-origin API checks succeeded: `GET /api/v4/accounts/{account_id}/pages/projects` returned `success: true`, `total_count: 0`; `GET /api/v4/accounts/{account_id}/d1/database` returned `success: true`, `total_count: 0`.
- `GET /api/v4/accounts/{account_id}/r2/buckets` returned `success: false`, error 10042: `Please enable R2 through the Cloudflare Dashboard`.
- One attempted D1 Preview create (`digital-learning-marketplace-preview`) returned HTTP 403. A fresh GET confirmed the database list remained empty. No repeated POST was sent.
- No Cloudflare Pages project, D1 database, R2 bucket, binding, migration, deployment, production change, or payment was created/performed. Do not infer a Pages project from the repository name or an assumed Pages URL.
- Current practical workaround: use read-only same-origin API JSON routes through the authenticated Opera session when possible; avoid the Dashboard SPA while it is timing out. Write operations need a valid Cloudflare authorization with the specific D1/R2 write permissions; no API token is present in Termux and no secret was requested or copied.


## 2026-12-03 — Backblaze B2 Preview alternative
- PR #3, branche `feature/backblaze-b2-private-storage`, ajoute un adaptateur S3 privé Backblaze B2 et conserve la priorité du binding R2 `MEDIA_BUCKET` lorsqu'il existe.
- Le guide `CLOUDFLARE_SETUP.md` a été mis à jour pour documenter les deux options de stockage Preview: R2 privé ou B2 privé. Pour B2, les quatre paramètres sont `B2_S3_ENDPOINT`, `B2_BUCKET`, `B2_KEY_ID` et `B2_APPLICATION_KEY`; les identifiants sont des Secrets et aucun secret ne doit être commité. Ne pas configurer `MEDIA_BUCKET` dans Preview si B2 est choisi.
- Le guide rappelle les règles Lifecycle B2 recommandées et la séparation Preview/Production. Aucun bucket, clé, binding, migration distante ou déploiement n'a été créé.
- La documentation a été modifiée sur la branche PR #3 et revalidée sur le nouveau HEAD `3e236d24c1e04476ec8fbb21e96f38c8237dc30d`: GitHub Actions push run #211 et PR run #212 réussis, **108/108 tests PASS**, syntaxe navigateur PASS et build PASS.
- Blocages Cloudflare confirmés: aucun projet Pages ni base D1; une création D1 précédente a renvoyé HTTP 403; l'activation R2 exige une action dans le Dashboard. Aucun abonnement, moyen de paiement, merge ou changement Production n'a été accepté.

## 2026-12-03 — B2 SigV4 / multipart protocol hardening (PR #3)
- Latest PR #3 HEAD: `4b4066242fc2211c2e517b88921c074266cb2ac6`; branch `feature/backblaze-b2-private-storage`; PR remains Draft/Open and unmerged, targeting `feature/live-catalogue-api`.
- Corrected AWS Signature Version 4 canonical header ordering: `host` is included in the same lexicographically sorted canonical-header list as the signed request headers.
- Multipart completion XML now includes the S3 namespace `http://s3.amazonaws.com/doc/2006-03-01/`, matching Backblaze's official Complete Multipart Upload request example. Regression tests assert the namespace and exact sorted `SignedHeaders` sequence.
- Confirmed that the initiation query `?uploads=null` is intentional: Backblaze's official S3 Create Multipart Upload documentation uses that exact request form. No change was needed there.
- Latest GitHub Actions push run #223 (ID `47052801544`) and PR run #224 (ID `47052805623`): **108/108 tests PASS**, 0 failures; browser JavaScript syntax check PASS; production asset build PASS.
- An intermediate test commit had a malformed escaped newline and failed at test-file parsing; it was corrected in the next commit. The latest HEAD above is the one with both CI runs successful.
- Read-only Cloudflare Dashboard check: D1 page reports no databases and usage `0/10`; navigation to the D1 create route did not become ready in the 10-second browser deadline. No create request was retried. R2 page still presents `Get started with R2`; terms show `$0.00` due now, but subscription automatically renews and usage beyond free limits is billable. The R2 subscription button was not activated.
- No Pages project, D1 database, R2 subscription/bucket, B2 bucket/key, binding, remote migration, payment, merge or deployment was created.


## Latest verified checkpoint — 2026-12-04

### GitHub and CI
- Repository visibility is currently **public**; do not change visibility without explicit operator authorization.
- PR #2 (feature/live-catalogue-api) remains OPEN and not merged at HEAD 2760e875d88604f5d1f30e21012bf7171b6d583a. Latest inspected PR CI run #175 / ID 47036102594: 103/103 tests PASS, 0 failures; browser JavaScript syntax check PASS; production asset build PASS.
- PR #3 (feature/backblaze-b2-private-storage) remains OPEN and Draft at HEAD b526a49bbb610a0c499d36a1eea55815eec6bf14, based on PR #2 HEAD. Latest inspected PR CI run #226 / ID 47052919362: 108/108 tests PASS, 0 failures; browser JavaScript syntax check PASS; production asset build PASS.
- PR #2 and PR #3 have no submitted reviews or inline review threads at this checkpoint. Keep the dependency order: review/merge PR #2 before considering PR #3. No merge has been performed.
- The CI jobs completed all required steps successfully. These are isolated test/build checks, not live Cloudflare or B2 integration tests.

### Cloudflare Preview
- The Dashboard session displayed the D1 database named digital-learning-marketplace-preview; a previous direct API read identified database ID 8ff2703d-da67-41ff-8b3d-a933c74fe809. The database schema has **not** been authoritatively inspected. Do not infer emptiness from the deprecated num_tables field.
- Attempts to query/write D1 through the authenticated browser session were blocked by HTTP 403 / Dashboard security challenge. Migrations 0001–0007 passed isolated SQLite validation only; they have not been applied to remote D1.
- Cloudflare Pages project creation and Preview bindings remain unverified/not completed. Keep Production separate. Keep BSC_CHECKOUT_ENABLED absent or false.

### Backblaze B2
- Existing bucket: academie-numerique-private, bucket ID 2862564770e34b0ead230917, region endpoint https://s3.us-east-005.backblazeb2.com, access **Private**, encryption enabled, object lock disabled, currently 0 objects.
- No restricted Application Key is active for this bucket. The earlier over-broad key was deleted and verified absent.
- B2 API access is blocked by the account state (grace period ended / account not in good standing) and required phone verification. Do not create a key until B2 API access is restored and the key can be scoped to this bucket with read/write/delete only.
- A Master Application Key was exposed in chat. Treat it as compromised, never use or repeat it, and rotate/revoke only after the operator confirms dependent services have been migrated safely.

### Security and limitations
- Read-only mirror audit inspected 4 branch refs and 194 commits. The targeted current-tree secret-pattern scan found no matches; the history scan found one false positive consisting only of the environment-variable name B2_APPLICATION_KEY. No sensitive credential filenames were found. This is a targeted scan, not a full Gitleaks certification.
- No real BNB payment, external refund, Production deployment, remote D1 migration, repository visibility change, or merge was performed.
- The local Termux project worktree was not located by the bounded read-only search in this session; no local worktree files were modified.

### Next safe sequence
1. Restore Backblaze account/API eligibility and phone verification; then create a bucket-scoped read/write/delete Application Key and store it only in Preview secrets.
2. Obtain an authoritative D1 schema listing via an authenticated, permitted Cloudflare path; reconcile existing tables before any migration.
3. Create/configure Cloudflare Pages Preview and bind only the Preview D1 and private storage backend.
4. Run authenticated Preview E2E tests for Google sign-in, RBAC, catalogue, multipart upload/resume, moderation preview, paid-content access and fail-closed checkout.
5. Keep Production, live payments and BNB activation disabled until separate explicit approval.

## 2026-12-04 — nouveau checkpoint après réparation Termux et création de la clé B2

### Backblaze B2
- Termux réparé: python-pip 26.3-1, libexpat 2.11.0; pyexpat PASS. B2 CLI 5.0.4 / b2sdk 2.13.6 installé et b2 account get retourne 0 avec l'autorisation Master déjà confirmée par l'opérateur.
- Clé permanente academie-numerique-preview créée avec succès. Restrictions vérifiées par b2 key list --long: bucket academie-numerique-private (ID 2862564770e34b0ead230917), préfixe products/, capacités listBuckets,listFiles,readFiles,writeFiles,deleteFiles, aucune expiration.
- Le secret n'est conservé que dans un fichier local Termux protégé en mode 0600. Aucun secret ni clé complète n'a été commité. Le Master est utilisé uniquement pour l'administration B2; la clé restreinte est celle prévue pour Pages Preview.
- Une clé limitée à ce bucket ne doit pas être utilisée pour bucket list global; toujours fournir le bucket et le préfixe. L'intégration réelle S3 SigV4 et le cycle multipart n'ont pas encore reçu un test de bout en bout. Aucun objet n'a été uploadé ni supprimé.

### Cloudflare
- D1 Preview demeure migrée (migrations 0001–0007 déjà appliquées; 17 tables; contrôle des clés étrangères sans violation). Ne pas réappliquer les migrations.
- La session Cloudflare est authentifiée, mais Workers & Pages reste sur « Loading dashboard » avec le conteneur React principal vide lors du dernier diagnostic. Le listing Pages précédent renvoyait total_count=0; la tentative de création antérieure avait reçu HTTP 403/WAF (Ray ID a64b6d5f0bdfaec8). Aucun nouveau POST identique, contournement WAF, projet Pages, binding ou déploiement n'a été effectué.
- GOOGLE_CLIENT_ID Preview et les quatre variables B2 Preview restent à configurer après création légitime du projet Pages. La variable MEDIA_BUCKET ne doit pas être configurée si le backend B2 est choisi.

### État général et garde-fous
- Local worktree /data/data/com.termux/files/home/learning-marketplace toujours dirty sur work/commission-ledger-bsc, HEAD d9243563535b49d746620dde412f548ab305bfac; les 12 fichiers modifiés et 13 entrées untracked sont préservés. Aucun pull/checkout/reset/stash/clean n'a été fait.
- PR #2 reste OPEN/non mergée; PR #3 reste Draft/Open/non mergée. Aucun déploiement Production, paiement, transfert wallet ou activation BNB. Garder BSC_CHECKOUT_ENABLED absent/faux.
- Suite sûre: vérifier la liste products/ avec la clé restreinte, achever un GET S3 SigV4 sans écriture; ensuite rétablir le Dashboard SPA Pages, créer/configurer uniquement Preview, ajouter les secrets Preview, puis effectuer les tests E2E Preview. Production reste isolée.


## 2026-12-04 — validation S3 SigV4 avec l'adaptateur du PR #3
- L'adaptateur exact du dépôt, functions/_shared/b2-storage.js (blob SHA 983afc2efd68b9252dd5e2cc8542792e73045633), a été copié temporairement hors du worktree puis exécuté localement avec la clé restreinte; aucune modification du repo local n'a eu lieu.
- GET SigV4 vers un chemin absent sous products/ a reçu HTTP 404 attendu et l'adaptateur a retourné null (**PASS**). Cela confirme l'acceptation de la signature et des restrictions bucket/préfixe par le endpoint S3 Backblaze.
- Aucun objet n'a été uploadé, modifié ou supprimé. Le cycle multipart write/complete/abort doit être validé dans Pages Preview, une fois le projet Pages créé.


## CI after latest operational/documentation updates — 2026-12-04
- Latest PR #3 HEAD: 4b19b916a1fda94d38a69fc7ba70ff1f765a4eed.
- GitHub Actions push run #264 (ID 47401253840) and pull_request run #265 (ID 47401261849) both completed with conclusion **success**.
- The Ubuntu job reported **109 tests passed, 0 failed**; browser JavaScript syntax check PASS; production asset build PASS. All required job steps completed successfully.
- These are isolated CI tests/builds only. They do not prove Pages deployment, D1 binding, live B2 multipart writes, or production readiness.


## Duplicate-key audit — 2026-12-04
- A subsequent read-only b2 key list found **two** separate Application Key records with the same name academie-numerique-preview. Both records show the same bucket academie-numerique-private, prefix products/, capabilities listBuckets/listFiles/readFiles/writeFiles/deleteFiles, and no expiration.
- The locally protected key file matches the second record; that exact saved key was used by the successful read-only S3 SigV4 GET test above. No secret or full key identifier is recorded here.
- The other matching record was not used or revoked. No key deletion was performed because its dependency/ownership is not established. Do not create another duplicate; review the unused record before any revocation decision.


## Cloudflare Dashboard / Pages investigation — additional checkpoint 2026-12-04

- Rechecked the authenticated Dashboard in Opera. The Workers & Pages route and the official Support route (including the documented `?to=/:account/support` route) both render only “Loading dashboard”; the React root remains empty.
- The current Dashboard entry bundle `/assets/app.855531ae.js` returns HTTP 200 with JavaScript content type (1191 bytes), but its imported chunks `/assets/cf-rolldown-runtime.1e8a5d20.js` and `/assets/cf-init.e0a8b10e.js` return HTTP 200 with `text/html`, `cf-cache-status: BYPASS`, and `cache-control: no-store`. In the authenticated browser, `cf-init-core` reports `TypeError: Failed to fetch`; other Dashboard API requests time out or report `ERR_TUNNEL_CONNECTION_FAILED`. Read-only same-origin probes returned HTTP 200 for `/api/v4/system/bootstrap`, account organizations, and the Pages projects list; the Pages projects result array remains empty. The account Access-organizations endpoint returned HTTP 403.
- The public Cloudflare status page currently lists Dashboard, API, and Pages as Operational. The separate Cloudflare Observability Dashboard/API incident on Dec 4, 2026 (12:52–15:29 UTC) is resolved and does not establish the cause of this persistent account/session-specific Dashboard failure. Do not describe this as a confirmed global outage.
- The external support URL attempted in the browser redirected to developer documentation; the Dashboard Support route remains on “Loading dashboard”. The Cloudflare Community site showed a “Just a moment...” challenge. No challenge was bypassed, no support case was submitted, and no public post was published.
- The account is on the Free plan. Cloudflare's current support guidance limits Free-plan support cases to billing, account, and registrar issues; technical issues are directed to the Community/Discord. This Dashboard access problem may need to be raised as an account-access issue if the Support portal becomes available.
- Wrangler CLI installation was attempted only in a temporary directory outside the repository. npm/pnpm installs did not finish within reasonable resource use and were terminated; no Wrangler binary or OAuth credential was installed. No API token was created or requested.
- **Do not create a Direct Upload Pages project as a workaround.** Cloudflare's current documentation states that a Direct Upload project cannot later be switched to Git integration. The intended GitHub-connected Pages project therefore remains the required architecture; preserve it until the authenticated Git integration flow is working.
- No identical POST to the blocked Dashboard endpoint was repeated; no WAF challenge was bypassed. No Pages project, binding, Preview secret, or deployment was created.

References: Cloudflare Status (https://www.cloudflarestatus.com/services); incident history (https://www.cloudflarestatus.com/incidents/d8gph0w0uzdx); Pages Git integration (https://developers.cloudflare.com/pages/configuration/git-integration/); Direct Upload limitations (https://developers.cloudflare.com/pages/get-started/direct-upload/); Cloudflare support plans (https://developers.cloudflare.com/support/contacting-cloudflare-support/).


## Cloudflare Pages Git integration progress — latest check 2026-12-04

- The authenticated Workers & Pages Dashboard has recovered from the earlier blank/loading state. Current UI shows the main Workers & Pages content and the account's empty project list.
- The official creation menu exposes **From Git repository**, with the GitHub submenu option. The GitHub integration flow was opened at `/workers-and-pages/create?method=github-repository` and the repository-selection dialog appeared. This is the required Git-connected route; Direct Upload was not selected.
- The dialog indicates that no GitHub provider connection exists yet and provides a **Connect GitHub account** action. That action redirected to the official GitHub OAuth sign-in page (“Sign in to GitHub to continue to Cloudflare Workers and Pages”). The operator must complete GitHub sign-in and explicitly review/approve OAuth consent in the browser. No password, OTP, passkey, or consent was handled by the assistant.
- No repository has yet been selected, and no Pages project, binding, Preview secret, or deployment has been created. The next step after user-controlled OAuth consent is selecting `pascalnanousympathie-alt/digital-learning-marketplace` and configuring the Preview-only settings.
- Keep the Git integration architecture. Do not choose “Upload your static files” or Direct Upload; Cloudflare documents that Direct Upload projects cannot later be converted to Git integration.
- Support portal still failed to render its account page; Community remains gated by a Cloudflare challenge. No case/post submitted and no challenge bypassed.


## 2026-12-04 — correction critique de l'upload multipart

- Root cause confirmé dans `functions/api/products/[id]/media.js`: `uploadRecord()` sélectionnait `total_size`, mais omettait `part_size`, pourtant consommé ensuite par les handlers PUT, GET et complete. La valeur manquante devenait `NaN`, ce qui bloquait la validation de taille de chaque bloc.
- La migration `0003_media_multipart_uploads.sql` contient bien la colonne `part_size INTEGER NOT NULL CHECK (part_size >= 5242880)`; le défaut était exclusivement dans la projection SQL de lecture.
- Correction appliquée dans PR #3: `part_size` ajouté à la projection `uploadRecord()`. Le mock de `tests/media-upload.test.mjs` simule désormais la projection D1 en ne renvoyant que les colonnes explicitement sélectionnées, afin de détecter ce type de régression.
- La première PR CI après la modification du mock (#282) a échoué à cause d'un échappement incorrect dans le regex du mock; ce test-only problème a été corrigé immédiatement. La PR CI suivante **#284** est SUCCESS: **109 tests passés, 0 échec**, syntaxe JavaScript navigateur PASS et build production assets PASS.
- Le commit actuel de PR #3 après ce correctif est `9e482137bae3a7a0ddf383672acc3c41cf999487`. PR #3 demeure OPEN/Draft/non fusionnée, base `feature/live-catalogue-api`.

## 2026-12-04 — statut du raccordement GitHub Pages

- L'interface Cloudflare Workers & Pages fonctionne de nouveau. Le flux GitHub integration est ouvert et affiche la boîte de dialogue de sélection du dépôt.
- Le bouton `Connect GitHub account` redirige vers la page officielle GitHub sign-in. Aucun compte GitHub n'est authentifié dans cet onglet pour le moment; le propriétaire doit faire le login et accepter explicitement l'autorisation OAuth.
- Après autorisation, sélectionner `pascalnanousympathie-alt/digital-learning-marketplace`; configurer le projet Git Pages en Preview uniquement et suspendre les déploiements automatiques de la branche de production avant toute publication Production. Aucun projet Pages, binding ou deployment n'existe encore.


## Correction — choix du workflow Git Cloudflare (2026-12-04)

- Le menu général `Create application → From Git repository` ouvre le nouveau flux Workers Builds (« Create a Worker »), et non le flux Pages historique. Il avait été ouvert pour diagnostic; aucun Worker ni projet n'y a été créé. L'onglet OAuth correspondant à ce premier essai a été fermé.
- Le workflow Pages approprié a été identifié sur la page `/workers-and-pages/create/pages`, qui affiche « Get started with Pages » et deux options distinctes. Le lien « Get started » de la carte **Import an existing Git repository** cible `/pages/new/provider/github`; la seconde carte « Drag and drop your files » (upload) n'a pas été choisie.
- Sur la page Pages GitHub, le bouton « Connect GitHub » a ouvert un nouvel onglet GitHub Sign in. Cet onglet est maintenant actif dans Opera et correspond au flux Pages. Il attend la connexion et le consentement OAuth du propriétaire du compte.
- Après login et autorisation, le flux Pages affiche les étapes « Select repository → Set up builds and deployments → Deploy site ». Sélectionner le dépôt `pascalnanousympathie-alt/digital-learning-marketplace`; vérifier la configuration Preview et le contrôle des déploiements Production avant toute action « Deploy site ».
- Aucun dépôt n'a encore été sélectionné, aucun Pages project/binding/Preview secret n'a été créé, et aucun déploiement n'a été déclenché.


## Superseding operational checkpoint — 2026-12-06

### Git and pull requests
- Private repository: `pascalnanousympathie-alt/digital-learning-marketplace`. Verified GitHub `main` HEAD: `6b49e1f20dba1070f97421cb8a8d8d655b1680c7`.
- Local Termux worktrees are clean: `work/commission-ledger-bsc` at `1863d565` (2 commits ahead and 1 behind `main`); `work/commission-ledger-integration` at `e1306d5`; PR #6 sync detached at `6cfb3fe`; B2 test-fix worktree at `3bea623` (code correction commit `b9df58f`). No reset, clean, stash, rebase, or pull was used.
- PR #2 OPEN/Ready for review; PR #3 OPEN/Draft; PR #4 OPEN/Draft; PR #5 OPEN/Draft; PR #6 OPEN/Draft. No PR has been merged. PR #5 storage-fee and automatic MGA wallet-debit policy is not approved; PR #6 depends on it and stays Draft.

### Preview evidence
- Stable Pages Preview alias: `https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev/`. Root HTTP 200; `GET /api/products?limit=1&offset=0` HTTP 200; `GET /api/health` HTTP 200. Health reports D1 configured, B2 configured (`storageProvider=b2`), and payments disabled.
- Unauthenticated `GET /api/admin/media/:id` returns HTTP 401 with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. Unauthenticated moderation, product submission, checkout, crypto confirmation, and admin reversal requests returned HTTP 401.
- Health and catalogue checks do not prove the B2 object lifecycle. Prior controlled Preview test verified multipart create/part/abort; completion, private object GET, moderator stream, and buyer-only download remain outstanding. No test product or object is retained.

### Latest B2 test correction
- Fixed the B2 multipart unit test: completion path now ends with object deletion and does not abort an already-completed upload; a separate test covers create → part → abort on an active upload.
- Commit `b9df58fb69b08f1a3a755a4e0c0786d26f068487` on PR #3. CI runs `47641706490` (code correction) and `47642022020` (documentation checkpoint): 110/110 tests PASS, browser JavaScript syntax PASS, production build PASS. Targeted Termux B2 tests 6/6 PASS; Termux build and diff checks PASS.

### Review findings
- PR #2 review comment `6210199293`: an existing pending idempotency-key checkout can be returned before the `BSC_CHECKOUT_ENABLED` guard. Decide whether disabled mode must hide existing checkout details or whether read-only recovery is intended; add a regression test and align confirmation behavior.
- PR #3 review comment `6210189473` identified a fake test aborting an already-completed multipart upload; corrected by commit `b9df58f`.

### Safety and blockers
- `BSC_CHECKOUT_ENABLED=false`. No Production deployment, remote Production migration, live payment, external refund, wallet transfer, withdrawal, or merge.
- Malware/content inspection and abandoned multipart cleanup are still required before real seller uploads.
- Full live B2 completion/GET/moderator/buyer-download integration remains BLOCKED until authenticated admin/member Preview sessions are available; user-controlled sign-in/consent is not automated.


## Superseding engineering checkpoint — 2026-12-06 (latest session)

### Git / PR state
- Repository is private. Verified GitHub `main` remains `6b49e1f20dba1070f97421cb8a8d8d655b1680c7`; no merge was made.
- PR #2 `feature/live-catalogue-api` HEAD `cc353154ac4d8ddb8c08fb0f1f969c3aa7d0aae3`, OPEN/Ready for review. Added a regression test proving that when `BSC_CHECKOUT_ENABLED=false`, an existing pending idempotency attempt is not queried or disclosed; response is 503 with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
- PR #3 `feature/backblaze-b2-private-storage` HEAD `65e466d2b397a14fa47336d7be9f585108437dca`, OPEN/Draft. Added first-part signature tests for valid MP4/WebM and rejection of PDF bytes mislabeled as video.
- PR #4 `work/commission-ledger-integration` HEAD `e1306d5f459fe38e20ad308ac8d243c2cd992bf1`, OPEN/Draft. PR #5 and #6 remain OPEN/Draft; seller storage automatic MGA debit policy remains unapproved, so #6 stays dependent and Draft.
- Worktrees are isolated; latest PR #2 and PR #3 fix worktrees were clean after push. No reset, clean, stash, rebase, force-push or dirty-file overwrite was performed.

### Verification
- PR #2 commit `cc353154...`: Termux checkout tests 10/10; full suite 104/104; build, syntax and diff checks PASS. GitHub Actions run `47642861999`: 104/104, browser syntax and build PASS.
- PR #3 commit `65e466d...`: Termux media-upload tests 11/11; full suite 111/111; `npm run build`, `node --check tests/media-upload.test.mjs`, and `git diff --check` PASS. GitHub Actions run `47643543083`: 112/112, browser syntax and build PASS.
- PR #4 run `47488690703`: 106/106 tests PASS; migrations 0001–0008 and SQLite financial reversal invariants PASS, foreign-key check clean, syntax and build PASS. Termux `verify-purchase-reversal-schema.py` PASS; full 106-test run and build PASS; `git diff --check` PASS.
- The earlier PR #2 review comment `6210199293` described a code-ordering defect no longer present at current HEAD. The current guard is already before the idempotency lookup; regression coverage is now added and the PR conversation has a follow-up note.

### Preview recheck — 2026-12-06
- Stable alias `https://feat-admin-first-formation-b.academie-numerique-preview.pages.dev/`: root HTTP 200, `GET /api/health` HTTP 200, `GET /api/products?limit=1&offset=0` HTTP 200.
- Prior health response indicated D1 configured, B2 configured (`storageProvider=b2`), and payments disabled. These public GET checks do not prove object-level B2 access.
- Authenticated Preview smoke test later verified multipart create/part/complete and moderator private-object streaming with a synthetic 695-byte PDF. The synthetic product was rejected and removed from the pending/public catalogue; its B2 object remains private because no safe media purge workflow exists. Buyer-only download remains unverified; its route returned HTTP 503 before purchase authorization while the admin media route returned HTTP 200.

### Remaining blockers and safety
- No malware/content scanner or automated abandoned multipart cleanup is implemented. First-part magic-byte validation is only basic file-type validation, not antivirus or deep content inspection. Do not accept real seller uploads until these controls are designed and verified.
- `BSC_CHECKOUT_ENABLED=false`. No Production deployment, Production migration, live payment/refund transfer, wallet movement, withdrawal, merge, paid upgrade or billing change was performed.
- Google Sign-In is now verified in Opera for the requested admin account. Multipart completion and moderator streaming are verified; buyer-only media access still needs a valid paid buyer and route-specific storage configuration diagnosis. Do not automate future OAuth consent.
- PR #7 follow-up commit `27533f424a04d3f19ab3054e258cd11a28862a85` moves purchase authorization ahead of storage readiness and adds a regression test against configuration disclosure. GitHub Actions run `47648299296` (Linux CI #410) SUCCESS; Termux full suite 119/119 PASS, targeted purchased-library tests 7/7 PASS, build/syntax/diff checks PASS.
- Next: verify the buyer route after the authorization-order patch is deployed to Preview; design safe cleanup for rejected media objects and stale multipart uploads with activity timestamps and bounded aborts; then add a malware/content inspection gate that fails closed before moderation/publication.


## 2026-12-06 — Admin bootstrap isolé du stockage facturé

- Nouveau worktree `/data/data/com.termux/files/home/learning-marketplace-admin-bootstrap`, branche `feat/admin-bootstrap-independent`, basé sur PR #3 `feature/backblaze-b2-private-storage` au commit parent `6badbba14acffd052e1bab2a1450f63d47f35ece`. Le HEAD code avant la présente note était `5cbd55dec9cfb5af076ff3091d2d57ff0dd3843a`.
- Porte le bootstrap de formation admin hors de PR #5: seul le rôle `admin` chargé depuis D1 peut soumettre sans achat; les produits restent `pending` et l'audit utilise `admin_bootstrap_product_created`. Les membres standards conservent l'exigence d'un achat `paid`. `GET /api/me` expose le nombre d'achats payés et l'éligibilité dérivée du rôle D1.
- Le navigateur masque le bouton Google après connexion réussie et les assets d'auth/éligibilité ont des versions cache-bustées. Les erreurs d'auth ajoutent `X-Content-Type-Options: nosniff`. Le health check décrit l'état de configuration D1 et du stockage sans révéler les détails de bindings ou credentials.
- Vérification Termux: **118/118 tests PASS**, 0 échec; `npm run build` PASS; `node --check` des modules navigateur/tests PASS; `git diff --check` PASS. Aucun changement de migration; aucun code de frais de stockage ou de débit automatique wallet n'est inclus.
- Preview recheck: `/api/config` retourne un Google Web Client ID; `/api/health` retourne D1/B2 configurés et paiements désactivés. Après rechargement de l'onglet Opera, l'UI affiche `NON CONNECTÉ`; `/api/me`, `/api/me/purchases` et `/api/admin/moderation` renvoient 401 sans jeton. L'ID token étant conservé uniquement en mémoire, la session Google du navigateur ne suffit pas après rechargement: le propriétaire doit relancer le bouton Google dans le Preview et terminer lui-même tout choix de compte/consentement.
- Pas de merge, déploiement, migration distante, paiement, mouvement de wallet ou retrait. PR #5 reste non approuvée et non activée; PR #3 reste Draft, donc cette branche reste dépendante de PR #3.

## 2026-12-06 — Authenticated Preview B2 smoke test and buyer-route hardening

- Google Sign-In completed in Opera using the explicitly requested admin Google account; application UI changed to `CONNECTÉ` / `Connexion réussie.` and admin moderation view loaded with HTTP 200 semantics (`Aucune proposition en attente` before test submission).
- Created one synthetic PDF QA submission in Preview (`TEST QA B2 Preview 2026-12-06`, 695 bytes). Multipart create/part/complete succeeded through the seller form; UI reported `1 fichier(s) transféré(s) dans le stockage privé et soumis à modération.` Product and media remained `pending`.
- Admin moderation returned the pending product and its media metadata. Clicking `Voir le fichier` streamed the PDF successfully from the private object store (Network response HTTP 200, `application/pdf`; Blob-backed preview opened). No object key was exposed in the moderation list.
- A synthetic authenticated non-buyer request to the buyer media endpoint returned HTTP 503 `Stockage privé non configuré.` before checking purchase ownership, while the admin media endpoint returned HTTP 200 for the same media. This exposes storage readiness before authorization and is inconsistent with the successful admin read. Root cause of the route-specific configuration result is not yet confirmed.
- Hardened `functions/api/purchases/[id]/media/[mediaId].js` to query and authorize the paid purchase / approved product / approved media before checking storage configuration. Added regression test that an unknown/non-buyer purchase gets HTTP 404 without disclosing storage configuration.
- Termux: purchased-library tests **7/7 PASS**; full suite **119/119 PASS**, 0 failures; build `Build OK`; browser/test syntax and diff checks PASS.
- Buyer-positive download remains unverified because no real paid purchase exists and payments remain disabled. Preview QA product/media remains pending until a safe rejection/cleanup path is completed; it has not been approved or made public.

- Preview QA disposition: synthetic product `7da82c3e-b828-40ce-984c-f1ca3e551142` was rejected via the admin moderation UI; pending count is 0 and catalogue count is 0. Its private B2 object was not deleted because no safe purge operation exists.

## 2026-12-06 — Preview binding regression diagnosed on PR #7

- Verified PR #7 HEAD `3571aad17762e38d1b73398a1f41ca3fb82da42d` had a successful Cloudflare Pages Preview deployment (`df5b42af-7f3e-4373-9cac-47bf8e1c7585`), but runtime checks returned `/api/health` HTTP 200 with `database=not-configured` and `storage=not-configured`, `/api/products` HTTP 503, and `/api/config` with an empty Google Client ID.
- Compared the deployment with the last known-good Preview deployment (`b38981d0-6e72-428f-ba54-ddde928067bb`, commit `6cfb3fe6d6f924575c451fece76f69d7e6fa592e`). The older deployment carried D1 binding `DB` to `digital-learning-marketplace-preview` and Preview variables `B2_BUCKET`, `B2_S3_ENDPOINT`, `BSC_CHECKOUT_ENABLED=false`, `GOOGLE_CLIENT_ID`, and `NODE_VERSION`; the new deployment did not.
- Root cause confirmed from Git history: PR #7's branch was based on the B2 branch before commit `60637b4` (`Fix preview Pages runtime bindings and OAuth config`) and its `wrangler.toml` had only a placeholder comment. The Preview-only binding/variables were therefore absent from the branch's Wrangler source configuration. This is a deployment configuration regression, not a test or D1 migration failure.
- Restored the previously verified Preview-only `[[env.preview.d1_databases]]` binding and non-secret `[env.preview.vars]` values in `wrangler.toml`. No B2 key ID/application key, OAuth secret, token, or other credential was added to Git. Production configuration remains untouched; BSC checkout remains explicitly false.
- A temporary Cloudflare API binding patch followed by retry did not make the runtime binding available while the branch's Wrangler file still omitted the binding. The source-of-truth correction was committed as `c0a794d56fb51db4250bee4aa40bf941d77c1ec8` and pushed to PR #7; the subsequent Preview deployment confirms the binding is active.
- Retry deployment `e98b90f1-9dff-4f44-8ea2-dcc43758ab73` predates the `wrangler.toml` correction and still reported missing bindings; it is superseded and is not accepted as verification.
- The original rejected 695-byte QA PDF remains in private B2 storage; it was not deleted. Buyer-positive download remains unverified because no paid purchase exists and checkout is disabled.


## 2026-12-06 — Preview runtime bindings restored and verified

- Commit `c0a794d56fb51db4250bee4aa40bf941d77c1ec8` pushed to `feat/admin-bootstrap-independent`; branch clean after push. Only `wrangler.toml` Preview-only runtime config and this status documentation changed.
- Termux verification on the code/config branch: `npm test` **119/119 PASS** (0 failures), `npm run build` `Build OK`, `node --check` for the buyer-media function and purchased-library tests PASS, `git diff --check` PASS.
- GitHub Actions push run #413 (`47649843677`) and PR run #414 (`47649847764`): both SUCCESS; test suite, browser JavaScript syntax and asset build steps completed.
- Cloudflare Pages Preview deployment `06b1ef18-6bce-4ffd-8c0a-7412739bb53d` for commit `c0a794d` completed all stages successfully. Deployment metadata includes D1 binding `DB` to `digital-learning-marketplace-preview` and the non-secret Preview variables; B2 credentials remain encrypted secrets.
- Runtime recheck: root HTTP 200; `/api/health` HTTP 200 reports D1 configured, B2 configured (`storageProvider=b2`), payments disabled; `/api/products?limit=1&offset=0` HTTP 200; `/api/config` HTTP 200 with Google Client ID.
- Unauthenticated buyer-media request returns HTTP 401 with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. The authenticated non-buyer 404 behavior has not yet been retested on this deployment because the Opera page is currently signed out; do not automate user OAuth consent. Positive buyer download remains unverified because no paid purchase exists and checkout remains disabled.
- PR #7 remains OPEN/Draft, based on PR #3. No merge, Production deployment, migration, payment, wallet movement, or withdrawal was performed.

## 2026-12-06 — Private media lifecycle plan saved

- Added `PRIVATE_MEDIA_LIFECYCLE_PLAN.md` in commit `0ba379da7ff73864b5c02f9a7e72e31939fa47b0`. This is documentation only: no purge endpoint, scheduled cleanup, antivirus integration, migration, or object deletion was implemented or executed.
- The plan records the observed multipart orphan risk, missing `last_activity_at`, missing durable cleanup retries, idempotent B2 DELETE requirement, rejected-media admin purge gates, fail-closed malware inspection, and the migration-number dependency conflict (`0008` on PR #4, `0009` on PR #5).
- Preview deployment for that commit: `0081cac5-dc41-4933-b990-a78de36b76ef`, all stages SUCCESS. Root HTTP 200; health reports D1/B2 configured and payments disabled; catalogue and config APIs return HTTP 200; unauthenticated buyer-media returns HTTP 401 with `no-store`/`nosniff`.
- CI remains verified on the code/config commit `c0a794d56fb51db4250bee4aa40bf941d77c1ec8`: push run #413 and PR run #414 SUCCESS. The later `0ba379d` commit only adds documentation.
- Browser Connector was unavailable during navigation to the latest Preview. Do not automate OAuth consent; authenticated non-buyer 404 and positive buyer download remain unverified. No real paid purchase exists and BSC checkout remains disabled.


## 2026-12-06 — authenticated buyer-route Preview verification and response-header hardening

- Verified current PR #7 Preview deployment a435f111 via its short deployment hostname and branch alias feat-admin-bootstrap-indepen. Root, /api/health, /api/products?limit=1&offset=0, and /api/config return HTTP 200; health reports D1/B2 configured and payments disabled.
- Reused the already authenticated Google admin session on the previously authorized Preview alias without printing or persisting its in-memory ID token. From Termux, sent authenticated requests to the current PR #7 Preview: /api/me HTTP 200 (D1 role admin), /api/admin/moderation HTTP 200, /api/me/purchases HTTP 200 (empty), and a syntactically valid unknown/non-buyer purchase media request HTTP 404. The response does not disclose storage configuration; this verifies the authorization-before-storage behavior on the current Preview deployment. No purchase or product was created.
- That authenticated 404 response exposed a separate response-header omission: Cache-Control: no-store was present but X-Content-Type-Options: nosniff was absent on authenticated buyer-route error responses. Added a shared errorResponse() helper to apply both headers to all buyer-media error paths and added regression assertions for 400/404 responses.
- Termux full suite after this patch: 119/119 PASS, 0 failures; purchased-library targeted tests 7/7 PASS; npm run build Build OK; route/test syntax and git diff --check PASS. Latest patch is awaiting commit, GitHub Actions and Preview deployment verification.
- The current Preview branch alias differs from the older OAuth-authorized alias. A Google OAuth attempt on a deployment-hash origin previously returned origin_mismatch; do not automate account choice or consent. The authenticated runtime test used the existing admin session on the previously authorized origin and sent its bearer token to the current Preview host without printing the token.


## 2026-12-06 — fail-closed moderation inspection gate

- Added a server-side approval gate in functions/api/admin/moderation.js: every attached media item must have an audit_log record with resource_type media_asset, its exact media ID, and action media_content_inspected_clean. No media means no scan requirement; any uninspected media blocks product approval with HTTP 409 and no D1 moderation batch.
- If the inspection audit query fails, moderation returns HTTP 503 with no-store/nosniff and performs no approval write. No public route can write a clean-inspection event. Since no scanner is integrated yet, products with files remain private/pending until a trusted internal scanner is implemented.
- Tests added for missing clean-inspection attestation and inspection-query failure. This is a fail-closed publication gate, not antivirus scanning. Provider, durable scan-state migration and scanner integration remain outstanding.


## 2026-12-06 — latest PR #7 Preview and security gates

- Branch feat/admin-bootstrap-independent HEAD 1dfeaed508e6fdf7aa06a092e2fa02887510a133; pushed to origin and worktree clean at checkpoint. PR #7 remains OPEN/Draft, base PR #3; no merge.
- Termux full suite 123/123 PASS; targeted moderation tests 5/5 PASS; media-upload + B2 adapter tests 19/19 PASS; build, changed JS/test syntax and diff checks PASS.
- GitHub Actions push #425 (47652806292) and PR #426 (47652811305): SUCCESS; all test, browser syntax and production build steps completed.
- Preview deployment 61da1413-271d-4e35-899c-44655981b904 (commit 1dfeaed): all Cloudflare Pages stages SUCCESS. Root, health, catalogue and config endpoints HTTP 200; D1/B2 configured, payments disabled; unauthenticated buyer media HTTP 401 with no-store/nosniff.
- Multipart completion cleanup no longer discards its D1 retry row unless remote abort and object deletion both succeed. B2 abort treats only NoSuchUpload 404 as idempotent success. Regression tests cover cleanup failure and unrelated NoSuchBucket 404.
- Moderation approval is fail-closed: each media item needs a media_content_inspected_clean audit event; audit query failure returns 503. No scanner/provider is integrated, so products with media cannot be approved yet. This is a publication gate, not antivirus scanning.
- The authenticated non-buyer 404 and D1 admin smoke test was performed on the previous Preview deployment; the current deployment has public smoke checks and local/CI coverage for the header changes. Positive buyer download remains unverified because no real paid purchase exists and checkout is disabled.
- Rejected 695-byte QA object remains private in B2; no purge, stale multipart scheduler, last_activity_at migration, or production action was performed. Google OAuth origin for the current branch alias still needs verification in Google Cloud settings.

## 2026-12-06 — separate Cloudflare Workers Builds failure triaged

- Inspected Cloudflare Workers Builds record `9afcdeae-4ba4-422b-bbcf-add8e27e8557` for PR #3 commit `6badbba`. Its build command `npm run build` succeeded; its separate deploy command `npx wrangler preview` failed because the Worker Wrangler config had no `[previews]` block. This was not a Cloudflare Pages deployment failure.
- Inspected the separate Worker script `digital-learning-marketplace`: it has no custom domains, routes, or bindings. Its current Workers Builds trigger is restricted to branch `main` and currently uses `npx wrangler deploy`. No Worker build trigger, Worker version, route, or deployment was changed.
- The actual Pages project `academie-numerique-preview` continues to deploy PR #7 successfully. Keep the unused Worker separate; do not add a Worker Preview or deploy a duplicate application merely to silence the old bot status.


## 2026-12-06 — latest Preview verification after Worker-build triage

- Latest verified PR #7 code commit: 4ce724147f20b1df3529053c855e85f700ac7215. The subsequent status-only update does not change application code.
- GitHub Actions push #429 (47653232950) and PR #430 (47653237067): SUCCESS; tests, browser JavaScript syntax and production asset build completed.
- Cloudflare Pages Preview deployment 5c1f0f26-adf7-4ff7-98ff-5ae652fa6439 for code commit 4ce7241: all stages SUCCESS. Root, health, catalogue and config endpoints HTTP 200; D1/B2 configured; payments disabled; unauthenticated buyer-media route HTTP 401 with no-store/nosniff.
- Full local suite remains 123/123 PASS; moderation targeted 5/5; media-upload/B2 targeted 19/19; build and syntax/diff checks PASS.
- The separate Workers Builds failure was traced to a non-Pages Worker build: npm run build passed, then npx wrangler preview failed because the separate Worker config had no [previews] block. The Worker has no custom domains/routes/bindings and its current trigger is main-only. It was not changed or deployed.

## 2026-12-06 — media scanner configuration health diagnostic

- Reconnected to the existing Pascal Desktop Commander Termux device. The canonical active worktree is `/data/data/com.termux/files/home/learning-marketplace-admin-bootstrap`, branch `feat/admin-bootstrap-independent`, based on PR #7. It was clean at HEAD `1b57779f036a863be2db95f504d8ed8c171d7b52` before this patch. Other Académie worktrees were also checked and were clean; none was switched, reset, cleaned, stashed, rebased or pulled.
- Code commit `f2f60942e517eeefbb18b2946c67d6ba5cb5c710` adds `mediaScanner: configured|not-configured` to `GET /api/health`, based only on whether `MEDIA_SCANNER.fetch` exists. It does not expose service details or credentials and does not claim scanner health or a completed scan.
- Added a regression test for both absent and present scanner bindings. Targeted health tests: **5/5 PASS**. Full Termux suite: **150/150 PASS**, 0 failures; `npm run build` PASS; `node --check` for the health function, health tests and browser app PASS; `git diff --check` PASS.
- Updated README.md and MEDIA_SECURITY_OPERATIONS.md to explain the diagnostic limitation. No migration, secret, service binding, scanner, storage object, payment, wallet or Production resource was changed.
- GitHub Actions push run #447 (`47664081234`) and PR run #448 (`47664086408`) for branch HEAD `5e7b609`: both SUCCESS; test suite, browser syntax and production asset build steps completed.
- Cloudflare Pages Preview deployment `6c7bcd5a-ab40-424a-9166-a98f1d8da962` (`https://6c7bcd5a.academie-numerique-preview.pages.dev/`) serves commit `5e7b609`; all queued/initialize/clone/build/deploy stages SUCCESS. Smoke checks: `/`, `/api/health`, `/api/products?limit=1&offset=0`, `/api/config` HTTP 200; `/api/me` HTTP 401; unauthenticated cleanup and purge-process POSTs HTTP 401. Health reports D1 configured, `mediaScanner=not-configured`, payments disabled and B2 configured.
- `MEDIA_SCANNER` remains unconfigured; inspection must continue to fail closed. No real antivirus scan, media approval, external media transfer, migration, Production deployment or billing activation was performed.
- `PARALLEL_ORCHESTRATION_RUNBOOK.md` is absent from this repository/worktree; no substitute runbook was fabricated.

## 2026-12-06 — scanner must attest the complete object size

- L'API d'inspection exige maintenant bytesScanned sous forme d'entier sûr et strictement égal à media_assets.byte_size avant d'enregistrer clean ou infected. Une réponse absente, partielle, excédentaire ou de type incorrect passe à error, sans audit de succès.
- bytesScanned est inclus dans les métadonnées d'audit et dans la réponse admin; aucun détail interne ni credential n'est ajouté.
- Régression ajoutée pour 7, 9, 0, chaîne 8 et null contre un objet de 8 octets; tous doivent échouer fermés. Le résultat complet de 8 octets reste accepté.
- Il s'agit d'un renforcement du contrat avec le futur service de confiance, pas d'un scanner réel. MEDIA_SCANNER reste absent et aucun fichier privé n'a été transmis à un service externe.

## 2026-12-06 — full verification of complete-object scanner attestation

### Code and Git
- Current branch: feat/admin-bootstrap-independent; current HEAD 3b708ef0bb93403350a045524b29eee2f943177e (fix(security): require complete scanner byte-count attestation). Local worktree is clean and synchronized with origin.
- functions/api/admin/media/[id]/inspect.js now requires bytesScanned to be a safe integer exactly equal to the persisted media_assets.byte_size before it accepts either clean or infected. Missing, partial, excess, zero, or non-integer counts are rejected; the inspection becomes error and no success audit is written. The byte count is preserved in the audit metadata and admin response.
- Targeted inspection tests: 8/8 PASS. The full Termux suite run with node --test --test-concurrency=1 tests/*.test.mjs: 151/151 PASS, 0 failures, 0 cancellations. This sequential run avoids overlapping Node test workers on the Android device.
- Termux npm run build: Build OK. node --check for the inspection route, inspection tests and browser app: PASS. git diff --check: PASS.
- GitHub Actions push run #451 (47667036309) and PR run #452 (47667040919) on HEAD 3b708ef: both SUCCESS. Re-read push job log confirms 151 tests, 151 passed, 0 failed, 0 cancelled, browser JavaScript syntax PASS and production asset build PASS.
- PR #7 remains OPEN/Draft and based on PR #3. No merge or Production operation was performed.

### Cloudflare Preview and Production boundary
- Latest Pages Preview deployment: 75f71a25-f0d1-468e-8d56-54d5a2a8cc35, URL https://75f71a25.academie-numerique-preview.pages.dev/, branch feat/admin-bootstrap-independent, commit 3b708ef. Queued, initialize, clone, build and deploy stages all report SUCCESS.
- Live Preview smoke checks: / HTTP 200; /api/health HTTP 200; /api/products?limit=1&offset=0 HTTP 200; /api/config HTTP 200; unauthenticated /api/me HTTP 401; unauthenticated POST /api/admin/media/cleanup and POST /api/admin/media/purge/process HTTP 401. All checked API responses include no-store and nosniff where expected.
- Preview health: D1 configured, private storage configured (b2), mediaScanner=not-configured, payments disabled. The public catalogue is empty because the sole QA product remains rejected.
- Cloudflare's Pages deployment list for environment production returned zero deployments. No Production deployment was made.
- Read-only D1 Preview audit confirms migrations 0001–0011. Counts: 1 product (rejected), 1 media asset (rejected, not purged), 0 inspections, 0 multipart uploads, 0 purge jobs, 0 purchases, 2 users, 0 wallet transactions, 0 seller storage accounts and 0 seller storage invoices. seller_storage_policy_settings contains one row introduced by unapproved PR #5 migration 0009; this is not approval or activation of the seller-fee policy. All D1 query metadata reports changed_db=false and rows_written=0.
- No private object was read, scanned, or deleted during this audit. The rejected QA PDF remains private in B2.

### Separate Workers Builds diagnostic
- The separate Cloudflare Workers Builds job 369d5b31-7c3f-4b57-bffb-bace515125e2 on the prior docs commit 2e012bc ran npm run build successfully and then failed at npx wrangler preview because the separate Worker config lacks a [previews] block. This is not the Pages Preview deployment: Pages deployment for current HEAD 3b708ef succeeded. The separate Worker has no custom domains, routes or bindings and was not deployed or modified.

### Remaining BLOCKED items
- No trusted scanner service is configured behind MEDIA_SCANNER; the inspection route still returns 503 before reading the private object. bytesScanned hardening validates a future trusted scanner's full-object attestation; it is not an antivirus scanner and no media is marked clean by it. No private media has been sent to GitHub, VirusTotal or another third party.
- ClamAV's 2 GiB per-file ceiling does not cover the current larger upload envelope; splitting large media into chunks is not an acceptable substitute for whole-file inspection. A free, private scanner supporting all accepted file sizes and types has not been established.
- Multipart cleanup and rejected-media purge remain manual endpoints; no scheduler is configured. No real B2 cleanup or purge was executed.
- Buyer-positive download remains unverified against a genuine paid Preview purchase. Unit tests cover paid approved media and reject unpaid/refunded/wrong-owner/unapproved access, but checkout remains disabled and D1 has zero purchases.
- Google OAuth sign-in on the latest short deployment origin is not re-verified; do not automate account selection or consent.
- Keep BSC_CHECKOUT_ENABLED=false. No payment, wallet movement, withdrawal, seller billing activation, Production migration/deployment, merge, paid upgrade or external media processing was performed.

## 2026-12-06 — Workers Builds trigger neutralisé et options antivirus réévaluées

### Workers Builds / Pages
- Le trigger Cloudflare Workers Builds 6190df92-c730-4a49-a80e-65476e7e1abe était attaché à un Worker séparé alors que ce dépôt est un projet Pages (pages_build_output_dir = ./dist) sans entrée Worker. Son deploy command npx wrangler preview échouait à cause de l'absence de bloc [previews] dans wrangler.toml; ce n'était pas une défaillance Pages.
- Mise à jour réversible via Cloudflare Workers Builds API : nom DISABLED - Pages is the canonical deployment pipeline, branch_includes=["__pages_only_disabled__"]. Le trigger n'a pas été supprimé; aucune branche normale du dépôt ne correspond à ce filtre. build_command et deploy_command sont conservés mais ne sont plus déclenchés par les branches normales. L'API GET a confirmé les valeurs après PATCH.
- Pages reste la seule voie de déploiement utilisée. Aucun Worker n'a été publié, aucune route/domaine/binding n'a été ajouté.

### Antivirus — options évaluées
- Cloudflare Gateway AV Free est inadapté : plafond de 15 MB et le moteur ne scanne pas les fichiers identifiés comme vidéo, audio ou image.
- ClamAV garde une limite technique de 2 GiB par fichier et recommande au moins 3 GiB de RAM ainsi que 5 GiB d'espace libre. Le téléphone avait environ 1,3 GiB de RAM disponible et 6,8 GiB de stockage libre (94 % utilisé); aucune installation n'a été tentée.
- PRX-SD a été examiné dans son code public : limite par défaut 100 MiB, lecture intégrale en mémoire via fs::read, et un fichier au-dessus de la limite configurée est rendu clean. Ce comportement n'est pas compatible avec notre gate fail-closed, sans modifications et validation approfondie.
- ESET Server Security for Linux est commercial et la documentation système consultée indique Intel/AMD x64; Sophos Linux annonce ARM64 sous conditions de noyau, mais aucun plan gratuit exploitable n'a été établi.
- Aucun média privé n'a été transmis à GitHub, VirusTotal ou un autre service externe. Aucun antivirus n'a été installé sur Termux.

### Revue globale des PR
- PR #2–#7 sont toujours OPEN et mergeable; aucun thread de revue inline non résolu n'a été retourné. Les CI PR les plus récents sur leurs têtes respectives sont SUCCESS (#402, #406, #298, #390, #394, #454).
- PR #2 est Ready for review sur main. PR #3 dépend de #2; PR #4 dépend de #2; PR #5 dépend de #4 et contient une politique de frais/débit non approuvée; PR #6 hérite de #5; PR #7 dépend de #3 et reste Draft. Aucun merge n'a été effectué.
- Ne pas activer la facturation vendeur de PR #5/#6; ne pas fusionner les branches sans approbation explicite et résolution de la politique.

### État bloquant
- Aucun moteur antivirus privé gratuit, vérifié, compatible avec tous les types et tailles acceptés n'a été démontré. Le binding MEDIA_SCANNER reste absent; le scan réel et l'achat payé réel restent BLOCKED.

## 2026-12-06 — correction: Workers Builds auto-trigger remains BLOCKED

- La modification du trigger historique 6190df92-c730-4a49-a80e-65476e7e1abe n'a pas neutralisé durablement les Builds : le push du commit c46242e a généré automatiquement un nouveau trigger e6cc77a7-0866-445d-b075-ddbc47be7fc0 sur la branche feat/admin-bootstrap-independent.
- Le nouveau Workers Build 099439ed-7339-45e3-9011-07219a2a0421 a exécuté npm run build avec succès, puis a échoué sur npx wrangler preview : le fichier wrangler.toml n'a pas de bloc [previews]. Aucun Worker n'a été publié.
- GET du build config b6b9a53667cb4eda92497ea536fe0c09 : git_repository.branch=feat/admin-bootstrap-independent, auto_build_enabled=true, previews_enabled=false, deploy_command=npx wrangler preview. Le Worker script déployé affiché par l'API est séparé (tag 57f67ca...), sans routes/domaines/bindings.
- PATCH du build config b6... visant à basculer sa branche vers __pages_only_disabled__ a répondu HTTP 500 (Cloudflare Ray ID a65c80d5f94e4162-BOM); GET confirme que la configuration n'a pas changé. PATCH du trigger auto-créé e6cc... a également répondu HTTP 500 (Ray ID a65c7c8c99c8002d-BOM et a65c7cf6993bbd55-BOM); aucun changement de ce trigger n'est confirmé.
- Le trigger historique 6190... reste limité à __pages_only_disabled__, mais le nouveau trigger prouve que l'auto-build du config b6... continue. Le précédent intitulé « trigger neutralisé » décrit uniquement l'ancien trigger et ne signifie pas que le système entier est désactivé.
- BLOCKED : empêcher durablement les builds Worker requiert une modification ou suppression du build config/raccordement GitHub du Worker dupliqué. Cette opération est une modification/destruction d'intégration Cloudflare hors Pages; ne pas supprimer ni déconnecter sans autorisation explicite. Pages reste fonctionnel et indépendant.
- Les runs GitHub #455/#456 sur c46242e sont SUCCESS; le Pages Preview d9a8c146 est SUCCESS; les endpoints restent HTTP 200/401 selon authentification; Production deployments = 0.

## 2026-12-06 — moderation UI exposes scanner gate

- La vue Modération lit maintenant le diagnostic public /api/health en parallèle de la file admin. Elle affiche explicitement l'état de configuration du binding MEDIA_SCANNER; cette indication ne prétend pas vérifier la santé réelle du moteur.
- Tant que le binding est absent ou que son état ne peut pas être lu, le bouton « Approuver » est désactivé pour toute proposition contenant des fichiers, ou lorsque la liste des médias est absente/invalide. Le bouton « Refuser » reste disponible. Les propositions sans fichier ne sont pas bloquées par ce contrôle UI.
- L'interface rappelle qu'un binding présent ne suffit pas : le serveur exige toujours une inspection durable clean pour chaque fichier. L'API admin reste l'autorité; aucun contrôle côté navigateur ne remplace le contrôle serveur.
- Nouveau helper canAttemptMediaApproval testé : node --test tests/domain.test.mjs 17/17 PASS. Après le premier patch UI, le full suite séquentiel a donné 152/152 PASS; après le dernier durcissement du cas média absent/invalide, les tests ciblés, node --check, npm run build et git diff --check ont tous PASS.
- Modifiés : public/assets/app.js, public/assets/domain.js, public/assets/styles.css, public/index.html, tests/domain.test.mjs. Aucun changement backend, migration, binding, secret, paiement ou Production.

## 2026-12-06 — Duplicate Workers Builds configuration disconnected

- With explicit user authorization, deleted only the duplicate Worker Builds configuration for script tag `b6b9a53667cb4eda92497ea536fe0c09` using the documented Cloudflare Builds API operation. Cloudflare returned `success: true`.
- Verification: GET of the Worker build configuration now returns HTTP 404 / `No build configuration associated with that script tag`; GET of its trigger list returns an empty array. The prior active trigger `e6cc77a7-0866-445d-b075-ddbc47be7fc0` and the earlier disabled trigger are no longer registered. Historical build records remain visible; the latest was the already-known failed `d125125a-7bd7-4ea3-8a2e-519a7a240236` for commit `faf1be7`, created before disconnection.
- The Worker script itself remains present and was not deleted. Cloudflare Pages project `academie-numerique-preview` remains Git-connected to this repository, Preview deployments remain enabled, and `production_deployments_enabled=false`. Latest Pages deployment remains `2d8837f8` for commit `faf1be7`, with deploy stage `success`.
- GitHub Actions on `faf1be7`: push run #459 and PR run #460 both `completed/success`. No code or production deployment was changed by this infrastructure operation.
- Cloudflare API PATCH operations that previously returned HTTP 500 were reported through Cloudflare feedback, submission `7f157979-84a4-44f6-a70a-eed0e532dd6f`.

### Remaining scanner limitation
- `MEDIA_SCANNER` remains unconfigured. Server-side inspection fails closed and the moderation UI disables approval for proposals with files. No private media was transmitted to an external scanner.
- ClamAV documentation confirms a technical per-file ceiling of 2 GiB; files beyond that are skipped, and `MaxScanSize` is a separate aggregate extraction limit. This cannot satisfy the marketplace's unrestricted upload envelope by itself. The Android device's previously measured available RAM/storage is insufficient to host a robust always-on scanner safely.
- Do not enable approval or mark files clean until a trusted private scanner can scan each complete object and return an exact byte-count attestation. No free, private, verified scanner covering all accepted media types and sizes has yet been established.

## 2026-12-06 — Correction: duplicate build was a Worker Preview branch

- A push of documentation commit `f7bd793` recreated build activity after the orphaned build configuration had been deleted. Further inspection identified the actual parent Worker script tag `57f67ca341dd4f0ebd09d604a165bb3a` (`digital-learning-marketplace`, production branch `main`) and its Preview entry `b6b9a53667cb4eda92497ea536fe0c09` for `feat/admin-bootstrap-independent`.
- Root cause: the branch Preview had `auto_build=true`; deleting its build configuration did not disable the parent Worker's Preview automation, so the next push recreated the Preview build configuration.
- Corrective change: PATCHed only that Preview entry with `{ auto_build: false }`. Immediate GET returned the same Preview ID and branch with `auto_build=false`. The parent Worker's `main` trigger remains present and scoped to `main`; the parent `previews_enabled` setting and the other four Preview branches remain unchanged (`auto_build=true`).
- Cloudflare Pages remains Git-connected and Preview deployments remain enabled; Production deployments remain disabled. Opera opened the newest Pages deployment for `f7bd793` and rendered the Académie Numérique home/catalogue successfully while unauthenticated. No OAuth consent, checkout, or admin action was attempted.
- This exact Preview setting is now verified in Cloudflare. A subsequent push to this branch is the regression check that should confirm no new Worker Preview build is started; Pages Preview and GitHub CI should continue independently.

### Regression verification — Preview auto-build disabled
- Pushed documentation commit `caafd53792e36eae910335edb986dc55432e187f` after setting the target Preview's `auto_build=false`.
- Cloudflare re-read confirmed the target Preview still has `auto_build=false`; the main trigger remains limited to `main`; all other four Preview branches retain their prior `auto_build=true` setting.
- The Worker build history for the canonical Worker tag `57f67ca341dd4f0ebd09d604a165bb3a` contains no build for commit `caafd53`; the only listed build is the earlier main-branch build. This confirms that the test push did not start the duplicate branch Preview build.
- Pages independently deployed commit `caafd53` successfully at `https://db8257e3.academie-numerique-preview.pages.dev/`; Opera loaded the French home/catalogue. Smoke results: `/`, `/api/health`, `/api/products`, `/api/config` HTTP 200; unauthenticated `/api/me` and `/api/admin/moderation` HTTP 401.
- GitHub Actions push run #463 completed SUCCESS; its test, browser syntax and production asset build steps all completed successfully. No Production deployment was enabled.

## 2026-12-06 — PR review follow-up and scanner alternatives

- PR #2 current head `cc353154ac4d8ddb8c08fb0f1f969c3aa7d0aae3`: the feature-flag guard in `functions/api/checkout.js` is before the idempotency lookup. Added a regression test proving a disabled checkout does not query or disclose an existing pending attempt. Sequential local suite 104/104 PASS; `npm run build` PASS; `git diff --check` PASS. GitHub PR CI run #402 SUCCESS. Submitted a review follow-up with these exact findings (review 6211945406). Checkout remains disabled.
- PR #3 current head `6badbba14acffd052e1bab2a1450f63d47f35ece`: B2 lifecycle tests now separate complete→GET→delete from abort-before-completion. Sequential local suite 111/111 PASS; `npm run build` PASS; `git diff --check` PASS. GitHub PR CI run #406 SUCCESS. Submitted a review follow-up (review 6211945558). This is test coverage, not proof of full live B2 lifecycle.
- Rechecked free scanner alternatives against current vendor documentation: Threatless Free allows 5 scans/hour and 10 MB per file; VirusTotal Public API explicitly forbids commercial product/service use; Cloudflare Containers are unavailable on Free and require Workers Paid (minimum $5/month); ClamAV still cannot scan a single file above 2 GiB. No private media was transmitted and no paid service was enabled.
- `MEDIA_SCANNER` remains not configured. No scanner is deployed. The existing fail-closed server gate remains in force; seller media cannot be approved or published until a trusted private scanner is available and fully validated.

## 2026-12-06 — PR #4 reconciled with merged main

- PR #2 (live catalogue, disabled-by-default BNB checkout, commission posting and wallet ledger) and PR #3 (private B2 storage adapter) are merged to `main`.
- PR #4 is being reconciled with the current main history using a normal merge, not a rebase. The only merge conflict was the historical `PROJECT_STATUS.md`; this file now preserves the latest main checkpoint and this concise PR #4 record.
- PR #4 adds migration `0008_purchase_reversals.sql`, immutable reversal records and SQL invariants. Refunds require verification of a full return transfer already sent on BSC mainnet (exact token contract, sender, recipient, amount and 12 confirmations); chargebacks record an external case reference. The server never sends funds or holds private keys.
- The reversal endpoint uses the PR #2 `purchase_commission` ledger convention and frozen clearing account. No live payment, refund transfer, wallet movement or remote migration was performed.
- Original PR #4 verification on its pre-merge head `e1306d5`: 106/106 tests PASS, migration/ledger verification script PASS, build PASS, GitHub Actions run `47488690703` SUCCESS. Full suite and build must be rerun after this merge reconciliation before pushing.
- Seller storage billing PR #5 remains unapproved and must not be merged. Production deployments remain disabled.

## 2026-12-06 — Post-merge operational checkpoint (main)

### GitHub integration
- `main` HEAD: `9d5dfe064afe18aa348be720331d8c36e446eff2`.
- PR #2 (catalogue/checkout/commission ledger), PR #3 (private B2 adapter), PR #4 (BSC refund/chargeback reversal audit), and PR #7 (admin bootstrap decoupled from seller billing + private media lifecycle) are MERGED.
- Main push CI run #474 (`47677067943`) SUCCESS: **156/156 tests**, SQLite reversal/migration invariants PASS, browser JavaScript syntax PASS, asset build PASS.
- PR #4 reconciliation head `ba4c6fc2ebaf699a2a18909372db964b7c6b7841` also passed push #472 and PR #473 with 156/156 tests and the same schema checks.
- PR #5 (seller storage fees / automatic MGA wallet debit) and PR #6 (admin bootstrap stacked on #5) remain OPEN/Draft and UNMERGED. The seller fee policy and automatic wallet debit are not approved; do not merge or activate them. PR #7 provides the independent bootstrap path.

### Cloudflare duplicate Worker Builds — fully disconnected
- Root cause: the parent Worker Build config for script tag `57f67ca341dd4f0ebd09d604a165bb3a` still had `auto_build_enabled=true` and a `main` trigger, even after the Preview-only auto-build had been disabled. This caused duplicate Worker builds for main merges.
- With the user's explicit authorization, deleted only the parent Worker Build configuration via the documented DELETE operation. Cloudflare returned `success: true`; GET of the config now returns 404 (`No build configuration associated with that script tag`); GET of triggers returns `[]`.
- The unfinished duplicate Worker build `6cb810ed-0d2d-42d9-ad56-a7719d46d83c` for main commit `9d5dfe0` is now `cancelled`.
- The Worker script itself still exists in the account (`digital-learning-marketplace`, tag `57f67ca341dd4f0ebd09d604a165bb3a`); it was not deleted. Cloudflare Pages remains Git-connected to this repository, Preview deployments remain enabled, and Production deployments remain disabled.
- Cloudflare Pages lists four recent `production`-environment records for main merge commits; every record is `is_skipped=true` with `skip_reason=production_deployments_disabled`. No Production deployment ran.

### Latest Preview verification
- PR #4 integrated Preview deployment `f404534f-a564-4c3b-980b-b12587cbdfc5` completed queued/initialize/clone/build/deploy successfully for code commit `ba4c6fc` (the PR4 branch includes current main plus reversal integration).
- Stable Preview alias: `https://work-commission-ledger-integ.academie-numerique-preview.pages.dev/`.
- HTTP smoke: `/`, `/api/health`, `/api/products?limit=1&offset=0`, `/api/config` = 200; unauthenticated `/api/me` and `/api/admin/moderation` = 401. Health reports D1 configured, private B2 storage configured, `mediaScanner=not-configured`, payments disabled.
- Opera loaded the Preview homepage/catalogue. Catalogue has zero public products because the single QA product is rejected.

### Preview D1 and financial safety
- Read-only audit of D1 Preview `8ff2703d-da67-41ff-8b3d-a933c74fe809`: 1 rejected product, 1 rejected media asset, 0 inspection records, 0 purchases, 2 users, 0 wallet transactions, 0 seller storage accounts and 0 seller storage invoices. All audit queries reported `changed_db=false` and `rows_written=0`.
- Preview D1 has migrations 0001–0011 applied, including 0009 from the unmerged seller-fee PR #5. Main now contains migrations 0001–0008 and 0010–0011; 0009 is intentionally not in main because its policy is unapproved. Do not copy the Preview migration history blindly to Production and do not apply 0009.
- `BSC_CHECKOUT_ENABLED=false`. No paid purchase, real refund transfer, wallet movement, withdrawal, seller billing activation, or Production migration was performed.

### Remaining blockers
- `MEDIA_SCANNER` is still not configured. Media-bearing submissions remain private/pending and cannot be approved. No private media has been transmitted to VirusTotal, GitHub Actions, Threatless or another external scanning service.
- Scanner alternatives rechecked: Threatless Free = 5 scans/hour and 10 MB/file; VirusTotal Public API is prohibited for commercial product/service use; Cloudflare Containers require Workers Paid (minimum $5/month); Hugging Face Gradio/Docker compute on CPU Basic requires a paid plan; ClamAV cannot scan a single file above 2 GiB. No free, private, continuously available scanner covering the accepted file envelope has been established.
- Buyer-positive download remains unverified with a genuine paid purchase because checkout is disabled and Preview D1 has zero purchases. Unit tests cover paid/approved buyer access and reject unpaid/refunded/wrong-owner/unapproved access.
- Google OAuth sign-in on the latest Preview alias has not been re-verified; do not automate account selection or consent.
- Multipart cleanup and rejected-media purge are manual endpoints only; no scheduler is configured and no real B2 object was purged.

Production remains intentionally disabled. No secrets or payment credentials were added to Git.

## 2026-12-06 — Scanner completeness attestation hardening

- Added a fail-closed scanner contract requiring `scanComplete === true` and `limitsExceeded === false` in addition to exact `bytesScanned === media.byte_size`, scanner identity/version, signature database version and SHA-256.
- The two attestations are returned to the caller and persisted in the moderation audit metadata. Missing, false, malformed or limit-exceeded attestations mark the inspection `error`; no `clean` record or approval can result.
- Added regression cases for missing/false `scanComplete` and missing/true `limitsExceeded`.
- ClamAV adapter note: Cisco-Talos documents an internal 2 GiB `MaxFileSize` ceiling and a separate archive `MaxScanSize`. A future adapter must set `AlertExceedsMax yes` and map all exceeded limits, timeouts and incomplete scans to a non-clean error. Source: https://blog.clamav.net/2023/08/clamav-120-feature-version-and-111-102.html and https://github.com/Cisco-Talos/clamav/blob/main/docs/man/clamd.conf.5.in.
- This is protocol hardening only. `MEDIA_SCANNER` is still not configured; no scanner is deployed and no private media has been transmitted externally.


## 2026-12-06 — Post-PR #10/#11 operational checkpoint

This checkpoint records the verified state after the README corrections in PR #10 and the D1 Preview migration clarification in PR #11. The PRs in this checkpoint are documentation-only; no runtime code or production resources were changed.

### GitHub / CI
- `main` at checkpoint: `b7c057f2ff34d45e798417013e464536b2084613` (merge of PR #11).
- PRs #2, #3, #4, #7, #8, #9, #10 and #11 are MERGED. PR #5 (seller storage fees / automatic MGA wallet debit) and dependent PR #6 remain OPEN/Draft and unmerged because the seller billing policy is not approved.
- PR #10 documentation commit `b1b4a684efbf2364dc17cec7713949418b29f741`, merge commit `cefd182b4526ffff198196990dce5c27eee48493`; PR CI run #483 SUCCESS.
- PR #11 documentation commit `66cfb6c894a59e607479fec11451fcada2f7bee5`, merge commit `b7c057f2ff34d45e798417013e464536b2084613`; PR CI run #487 SUCCESS.
- Latest main push CI run #488 (`47682069325`) SUCCESS: 157/157 tests; SQLite/financial invariants, browser syntax and build PASS.
- PR #10 and #11 changed documentation only. No source behavior, D1 schema, secret, B2 object, checkout flag, or Production setting was modified.

### Cloudflare Pages / Worker Build
- Pages project `academie-numerique-preview` remains connected to the private GitHub repository. Preview deployments enabled; `production_deployments_enabled=false`.
- Latest main record after PR #11: deployment `36370082-d5d0-4fef-bbf7-a77b3c08d335`, commit `b7c057f2ff34d45e798417013e464536b2084613`, environment `production`, `is_skipped=true`, reason `production_deployments_disabled`. This is a skipped record, not a Production deployment.
- Duplicate Worker Build config for script tag `57f67ca341dd4f0ebd09d604a165bb3a`: GET returns HTTP 404 / no build configuration; trigger list is empty. The Worker script `digital-learning-marketplace` still exists and was not deleted. Pages Git integration remains separate and active.
- Current Preview alias from PR #9: `https://feat-scanner-completeness-at.academie-numerique-preview.pages.dev/`, deployment `528d9c4e-e98c-4529-b399-6032adb0d718`, commit `7f7225514b7c834980dcd9e390ab02ace540d5f2`, all deployment stages SUCCESS.
- Latest Preview smoke evidence: `/`, `/api/health`, `/api/products`, `/api/config` return HTTP 200; unauthenticated `/api/me` and `/api/admin/moderation` return HTTP 401.
- Health reports D1 configured, storage configured via B2, `mediaScanner=not-configured`, and payments disabled. Presence of encrypted B2 secret bindings does not prove that the credentials authenticate or that the full B2 lifecycle works.

### D1 Preview — read-only audit
- Database `digital-learning-marketplace-preview`, UUID `8ff2703d-da67-41ff-8b3d-a933c74fe809`: 24 tables; migration records `0001` through `0011`.
- Important exception: `0009_seller_storage_billing.sql` exists in Preview from the unmerged PR #5 branch. It is not in main and remains unapproved. Do not apply it to Production or copy the Preview migration history blindly.
- Role counts: 1 `admin`, 1 `member`. Product counts: 1 rejected product. Media counts: 1 rejected media asset. Inspection records: 0. Purchases: 0. Wallet transactions: 0.
- SELECT/PRAGMA audit queries returned `changed_db=false` and `rows_written=0`; no D1 rows were changed during this audit.
- PR #11 clarified that migrations 0003 and 0005–0007 are applied to Preview only; none of these observations authorize applying migrations to Production.

### Remaining blockers / safety
- `MEDIA_SCANNER` binding is absent. The server requires complete-object scanner attestation (`scanComplete=true`, `limitsExceeded=false`, exact `bytesScanned`, SHA-256 and scanner/signature versions). The gate remains fail-closed; media-bearing proposals cannot be approved or published.
- No free, private, reliable scanner host covering the accepted file types and full size envelope has been established under the Android-only / no-paid-plan / no-third-party-private-media constraints. No private media was sent to an external scanner.
- Google sign-in has not been reverified on the latest Preview origin. The Preview `/api/config` endpoint returns the public Web Client ID, but this is not proof of a successful login/consent flow.
- No genuine paid purchase exists in Preview, so buyer-positive download remains unverified. Checkout remains disabled (`BSC_CHECKOUT_ENABLED=false`); no live payment, refund transfer, wallet movement, withdrawal, seller billing, or Production migration/deployment occurred.
- PR #5/#6 remain Draft; do not merge or activate automatic seller wallet debits / commission diversion without explicit policy approval.
- Next safe work: establish a trusted private scanner host or explicitly approved private scanning service; then revalidate authenticated Preview upload→scan→moderation→buyer download and a sandbox purchase lifecycle. Keep Production and live settlement disabled.

### Local workspace note
- Canonical Termux worktree `~/learning-marketplace-admin-bootstrap` was last verified clean on branch `feat/admin-bootstrap-independent`, HEAD `b89cac2c9c2e433f5422d8029fdcb7c6b2f83ffb`; it is not main.
- A separate worktree `~/learning-marketplace-main-20261206` was created from main for README review. It has an uncommitted duplicate README edit on branch `docs/update-readme-operational-state-20261206`; do not reset/clean it. The corresponding documentation content is already safely committed and merged via PR #10/#11.
- Subsequent Desktop Commander remote terminal calls timed out even though the Pascal device remained listed Online; noVNC or the device agent was not restarted. Remote usage dashboard reported 25% monthly tool-call allowance remaining.


## 2026-12-06 — Post-PR #12 live Preview verification

This checkpoint supersedes older Preview deployment URLs and records a fresh read-only browser/API verification after PR #12.

### Git / CI
- Current `main` HEAD at this checkpoint: `6d3d65bcb20e0f8f9598aebca3b2a83a92f3cec5` (PR #12 merge).
- GitHub Actions run #492 for this exact `main` commit: SUCCESS.
- Test suite: 157/157; build, browser JavaScript syntax, SQLite migration and financial invariant checks PASS.
- Open PR #5 and PR #6 remain Draft/unmerged. PR #5 contains the seller storage-fee policy and automatic MGA wallet debit; PR #6 is stacked on PR #5 and also contains those changes. Do not merge either while that policy remains unapproved. The independent admin bootstrap already exists in merged PR #7.

### Latest Pages Preview
- PR #12 Preview deployment ID: `17c6926a-bca4-4bc9-90d6-c1fe1c7552be`; URL: `https://17c6926a.academie-numerique-preview.pages.dev/`.
- The deployment completed successfully. Opera Browser Connector opened the Preview and read its accessibility tree.
- Live `GET /api/health` returned: `ok=true`, `database=configured`, `mediaScanner=not-configured`, `payments=disabled`, `storage=configured`, `storageProvider=b2`. The B2 status is configuration-shape only; no authenticated B2 read/write was performed.
- Live `GET /api/config` returned the public Google GSI Client ID `630013260230-ltp99rltk31f8qe9ou2k7m7ql2ark7di.apps.googleusercontent.com`. This is a public client identifier, not a secret and not proof of successful OAuth sign-in.
- Live `GET /api/products` returned `items=[]`; the existing QA product is rejected and therefore not public.
- Unauthenticated `GET /api/me` and `GET /api/admin/moderation` returned the authentication-required error. No authenticated account or admin data was accessed.
- The existing Opera Google Cloud Console tab is pointed at project `nanou-cyber-ai-preview` (Nanou Cyber Defense), not a verified Académie Numérique OAuth project. It was not used to edit credentials or grant consent. The correct Google Cloud project and authorized JavaScript origins for this marketplace Client ID remain unverified.
- The current Preview UI displays Catalogue, Mon espace, Devenir vendeur, Modération and Google sign-in. No product is publicly listed.

### Cloudflare / Production boundary
- Pages project `academie-numerique-preview` remains connected to GitHub; Preview deployments are enabled.
- Production deployments remain disabled. The main-branch deployment record is skipped with reason `production_deployments_disabled`; this is not a Production deployment.
- Duplicate Worker Build configuration remains absent and its trigger list remains empty. The Worker script `digital-learning-marketplace` still exists; it was not deleted.
- No Pages Production setting, Worker route, D1 Production database, B2 object, secret, payment flag or wallet state was changed in this verification.

### Current blockers / next safe work
1. Scanner: `MEDIA_SCANNER` is absent. The complete-scan attestation gate remains fail-closed; do not approve media without a trusted private scanner that meets the file-size envelope.
2. OAuth: identify the correct Google Cloud project for the public Client ID, confirm the authorized Preview origin, and let the account owner perform any required login/consent. Do not reuse Nanou Cyber Defense credentials or consent.
3. B2: configuration is present, but live authenticated multipart→object GET→delete has not been proven. A temporary private-object lifecycle test requires a safe authenticated admin session and explicit verification of cleanup.
4. Buyer flow: Preview has zero purchases, and checkout remains disabled. Do not fabricate paid rows; use a real sandbox payment lifecycle only after the provider adapter is ready.
5. Seller billing: PR #5/#6 remain blocked by the unapproved automatic storage-fee/MGA debit policy.
6. Keep Production, live BSC checkout, payouts, withdrawals and seller billing disabled.

No private media was transmitted to an external scanner. No database rows, objects, credentials or payment resources were modified during this Preview verification.


## 2026-12-06 — OAuth configuration safety correction and Production secret cleanup

### GitHub / CI
- Current `main` HEAD: `35ae91e5148dc4f3b7837d3598ceb9f04fd3b7c4`.
- Main CI run #500 on this exact commit: SUCCESS. Test suite 157/157; SQLite migration/financial invariants, browser JavaScript syntax and build all PASS.
- PR #13 (fresh Preview verification checkpoint) merged as `92a03be3564f757fcf2ea51d3ff95af4c1802420`.
- PR #14 (remove unverified OAuth client ID) merged as `35ae91e5148dc4f3b7837d3598ceb9f04fd3b7c4`.

### OAuth — fail closed until dedicated marketplace client exists
- Historical setup evidence establishes that OAuth client files previously available belonged to Mada Commander or Nanou Cyber Defense AI, not a verified Académie Numérique Google Cloud project. The previously configured Preview client ID was therefore unverified for this marketplace and has been removed.
- Removed the `GOOGLE_CLIENT_ID` entry from tracked `wrangler.toml`; the file now states that a value may be added only after creating a dedicated Académie Numérique Web OAuth client.
- Cloudflare Pages API PATCH removed only `deployment_configs.preview.env_vars.GOOGLE_CLIENT_ID`. Read-after-write verified it is absent; all other Preview variables, D1 binding and B2 Preview secrets were preserved.
- PR #14 Preview deployment `9a7967db-2529-473a-9734-79818094d3e0`: all stages SUCCESS; URL `https://9a7967db.academie-numerique-preview.pages.dev/`.
- Opera verified `GET /api/config` returns `{"googleClientId":""}` and the homepage displays `OAuth à configurer` instead of initializing Google Sign-In with an unverified ID.
- No Google login, account selection, consent, OAuth credential creation or secret handling was performed. A dedicated marketplace Web OAuth client and its authorized Preview JavaScript origin are still required.

### Production secret hygiene
- A read-only Pages project inspection found Production environment entries named `B2_KEY_ID` and `B2_APPLICATION_KEY`; the API redacts secret values, so no secret material was read.
- Removed only those two unused Production environment-variable entries through the Pages project API. Read-after-write verified both names are absent from Production.
- Confirmed the corresponding B2 secret entries remain present in Preview and were not rewritten.
- Production deployments remain disabled (`production_deployments_enabled=false`). The latest main deployment record `05d3a248-f25d-4785-b154-2cb46388512b` is `is_skipped=true` with reason `production_deployments_disabled`; no Production deployment occurred.
- No Production database, bucket, payment, checkout, wallet, payout or withdrawal configuration was enabled.

### Remaining blockers
- `MEDIA_SCANNER` remains absent. The inspection API continues to fail closed; no private media was sent to a third-party scanner and no media was approved.
- B2 Preview is configured but still lacks a verified authenticated multipart upload→GET→delete lifecycle test. Secret values remain unread.
- OAuth remains unavailable until a dedicated marketplace Web Client ID and the correct Preview origin are configured.
- D1 Preview has zero purchases; real buyer-positive download remains unverified. `BSC_CHECKOUT_ENABLED=false`.
- PR #5 and #6 remain OPEN/Draft because the seller storage-fee and automatic MGA wallet-debit policy is not approved.
- Keep Production, live payment, wallet transfers, withdrawals and seller billing disabled.


## 2026-12-06 — Stable Preview branch for dedicated Google OAuth

- Created a long-lived Git branch named `preview` from current `main` HEAD `f9b0d0e504d839eb373e4204aa0830374e4111c3`; no application code or Production configuration was changed.
- Cloudflare Pages automatically built branch `preview` as deployment `7a19535c-6697-4387-95d6-e5a16f6f1845`; all stages (queued, initialize, clone, build, deploy) SUCCESS.
- Stable branch alias: `https://preview.academie-numerique-preview.pages.dev/`.
- Opera verified `GET https://preview.academie-numerique-preview.pages.dev/api/config` returns `{"googleClientId":""}`. The Preview environment still has no unverified OAuth ID.
- Use the exact Authorized JavaScript origin `https://preview.academie-numerique-preview.pages.dev` (without trailing slash) when creating the dedicated Académie Numérique Google OAuth Web client. No redirect URI is required for the current Google Identity Services JavaScript callback.
- This `preview` branch is a snapshot of `main` at the commit above; after future application changes, fast-forward it from `main` and verify the Preview deployment before relying on the stable alias.
- Main at checkpoint: `f9b0d0e504d839eb373e4204aa0830374e4111c3`; CI #506 SUCCESS, 157/157. Production remains disabled.
- Remaining blockers are unchanged: no trusted private antivirus service, no dedicated OAuth Web client yet, no genuine paid Preview purchase, and unapproved seller storage billing. Keep payments, payouts and Production disabled.


## Cloudflare free-tier audit and Pages routing optimization — 2026-12-08

- Cloudflare Pages project `academie-numerique-preview` is still Git-connected to this repository; Preview builds are enabled and Production deployments remain disabled.
- Preview D1 binding `DB` is attached to `digital-learning-marketplace-preview`. Read-only D1 inspection confirms migrations `0001`–`0012`, including `0009_seller_storage_billing.sql` from unapproved PR #5. Do not apply that migration to Production or activate the unapproved seller-storage billing policy.
- Preview retains Backblaze B2 configuration names/bindings (`B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET`, `B2_S3_ENDPOINT`). No Cloudflare R2 bucket is configured. Cloudflare's R2 API returns error 10042 ("Please enable R2 through the Cloudflare Dashboard"), so R2 is not enabled on this account. The B2 upload/read/checksum/moderation/download lifecycle remains unproven.
- No Cloudflare Queues, Workflows, or AI Gateway resources were found in the account. The Pages Preview config has no Workers AI binding. The separate Worker script `digital-learning-marketplace` remains present but has no bindings; it was not modified.
- **Coarena secret placement discrepancy:** the latest read-only Pages project inspection shows a `COARENA_API_KEY` secret entry under **Production**, while the Preview environment has no `COARENA_API_KEY` and no Coarena opt-in flags. Secret values were not read. Production deployments remain disabled. Do not infer Coarena is ready; move/configure the key only in Preview via the Dashboard and remove the unused Production entry after the owner confirms the intended configuration.
- Added `public/_routes.json` with `include: ["/api/*"]`, so static files are served without invoking Pages Functions. Added a regression test that checks the routing manifest and ensures all Pages route handlers remain under `functions/api/`. The build script copies `public/` to `dist/`, so the manifest is included in the Pages build output.
- Free-tier product guidance: D1 and Pages Functions are already the core backend. Turnstile is a good next security layer for login/upload forms after the Preview hostname and server-side Siteverify secret are configured. Queues are suitable for asynchronous media scan/cleanup after a trusted scanner exists. Workflows can orchestrate upload→scan→moderation but have Free-plan step/storage limits. R2 could replace B2 only after explicit choice and account activation; it is not unlimited free. AI Gateway is optional and must not log/store private prompts by default. Do not enable paid plans, billing, R2 overages, Stream, Images or paid add-ons.
- This audit used read-only Cloudflare API calls; no database rows, objects, secret values, Production deployment settings, billing settings or payment resources were changed.


## Latest verified checkpoint — 2026-12-08 (mainline continuation)

### GitHub mainline
- Main HEAD before this PR: `26003cc8c89c11a82f662116588b555598dbd44b`.
- Merged: PR #36 (Preview Google OAuth client ID), PR #40 (Pages API-only routing), PR #44 (admin-only AI router), PR #46 (free-only opt-in gates for Groq/Gemini), and PR #49 (Workers AI routed through the existing AI Gateway).
- PR #47 Turnstile integration remains Draft. Its Preview deployment `a1ef9e54` completed successfully; `/api/config` returned the public Google Client ID and Turnstile sitekey. The widget container rendered in the browser. A real challenge token, Siteverify success, Google consent and authenticated `/api/me` session have not been verified.
- PR #50 merged as `a34f9649df89fedcae30348c5d2ff2c255954fb6`; asynchronous scan-job/callback scaffolding and migration 0013 are now in main. Migration 0013 is NOT applied to remote Preview D1. No `MEDIA_SCAN_DISPATCH` service, callback secret or dedicated read-only B2 credential is configured; no real B2 object has been scanned.

### Cloudflare Preview
- Pages project `academie-numerique-preview`; Production deployments remain disabled.
- Stable Preview `/api/health` returned HTTP 200 with D1 configured, B2 storage configured, media scanner not configured, and payments disabled.
- Stable Preview `/api/config` returned only the public Google OAuth Client ID. The Turnstile public sitekey is currently available on PR #47's deployment, not the stable Preview alias until that PR is safely integrated.
- Preview D1 `digital-learning-marketplace-preview` remains bound. Migration 0012 is applied; migration 0013 from PR #50 is not applied.
- Backblaze B2 remains private. No actual ClamAV scan of a B2 object has been performed.

### AI integration
- Mainline contains the admin-only `POST /api/admin/ai-router`, fixed model allowlists, bounded text-only requests, D1 quota audit and secret-pattern rejection.
- Workers AI binding `AI` and `AI_GATEWAY_ID=academie-numerique-preview` are declared for Preview only. The existing AI Gateway was read-only verified with request logging disabled, cache TTL 0 and authentication enabled.
- Workers AI model `@cf/zai-org/glm-4.7-flash` is documented by Cloudflare. No authenticated inference test has yet been completed.
- Groq remains disabled unless `GROQ_FREE_ONLY_CONFIRMED=true` and its encrypted key is configured. Gemini remains disabled unless its encrypted key, Free-only confirmation and data-use approval are all configured. No paid fallback; no Coarena routing.

### Safety and remaining verification
- No Production deployment, Production configuration change, real payment, withdrawal, wallet movement, seller billing, or B2 object operation was performed during this continuation.
- OAuth consent, real Turnstile Siteverify, trusted private scanner service, B2 end-to-end upload/review/download, paid sandbox purchase, refund reversal, withdrawal compliance and authenticated AI inference remain unverified.
- Keep pending/rejected media private. Do not mark a file clean based on the GitHub EICAR self-test or an unsigned callback.


## Withdrawal controls — request-only workflow (PR #51 merged 2026-12-08)

- The wallet API calculates MGA ledger balance, pending commissions and reserved withdrawals from the double-entry ledger and withdrawal request table.
- PR #51 is merged into main (`fb9b32ac3e01fae54027b86727eec7c04847a3ea`). Requests are always created as `compliance_hold`; even verified KYC does not trigger approval or payout. Deterministic idempotency prevents duplicate reservations.
- The endpoint is disabled until the operator configures explicit `WITHDRAWAL_DAILY_LIMIT_MGA` and `WITHDRAWAL_MAX_REQUESTS_PER_DAY` values. No business limits are invented.
- Admin review is limited to `hold` or `reject`; there is no approve-to-payout action. No payout provider, KYC provider, automated risk engine or external transfer is enabled.


## Live-payment safety gate — implementation in progress (2026-12-08)

- BNB checkout and on-chain confirmation now require both `BSC_CHECKOUT_ENABLED=true` and the separate explicit `BSC_LIVE_PAYMENTS_APPROVED=true` flag.
- The Preview configuration keeps `BSC_CHECKOUT_ENABLED=false` and does not set the approval flag. Production deployments remain disabled.
- This is a fail-closed guard only; no live payment was enabled, no wallet transfer occurred, and no provider credentials or payment configuration were changed.


## Multi-currency wallet read API — implementation in progress (2026-12-08)

- PR #55 extends `GET /api/me/wallet` to return each active currency account's native `balanceMinor`, `reservedMinor` and `availableMinor`, while preserving the existing MGA fields for compatibility.
- History rows now include the native currency. No exchange rate or MGA equivalent is fabricated.
- Pending commissions remain reported in MGA because the commission ledger is MGA-denominated. External wallet signing/connection is not implemented.

## 2026-12-08 — Retrait: protection des corps JSON

- Main avant ce correctif : `53c1ed00dfb7297cab03f73b0a2f1f0ffb18f1a2` (inclut PR #51 workflow de retrait et PR #52 double gate BNB). Correctif isolé sur `work/withdrawal-body-limit-main-20261208`, commit `d9d97375b95b7d5659eb259fb78c0a0c7485ce09`.
- Ajout de `functions/_shared/http.js` avec `readBoundedJson`: contrôle anticipé de Content-Length, lecture streaming UTF-8 stricte, annulation au-delà de 2 048 octets et erreurs JSON fail-closed. Les endpoints membre `POST /api/me/withdrawals` et admin `POST /api/admin/withdrawals/:id/review` n'allouent plus le corps entier avant d'appliquer la limite.
- Régression ajoutée : corps streaming supérieur à 2 KiB refusé HTTP 413 sur les deux routes, sans batch ni écriture D1. Tests ciblés sur le dernier main : 10/10 PASS.
- Suite complète sur le worktree PR #51 + correctif avant l'intégration du PR #52 : 193/193 PASS. Sur le dernier main après cherry-pick : `npm run build` PASS; `scripts/verify-purchase-reversal-schema.py` PASS (migrations 0001–0008 et 0010–0013, contraintes scan et invariants financiers); `node --check` sur les fichiers modifiés et `public/assets/app.js` PASS; `git diff --check` PASS.
- Aucun D1 distant, objet B2, secret, paiement, retrait réel, wallet movement ou configuration Production n'a été modifié.


## 2026-12-08 — Synchronisation du Preview stable avec main

- La branche longue durée `preview` a été synchronisée avec `main` au HEAD `62d8de610a5161a0486e2d48999e017087cd2b1b` en conservant l'historique propre à la branche Preview (merge commit à deux parents).
- Alias stable Cloudflare Pages : `https://preview.academie-numerique-preview.pages.dev/`. La synchronisation ne modifie que l'environnement Preview; aucun déploiement Production n'est demandé.
- Le fichier `wrangler.toml` provient du main actuel : D1 Preview, B2 privé et binding Workers AI restent configurés pour Preview; `BSC_CHECKOUT_ENABLED=false`; aucun secret n'est ajouté au dépôt.
- PR #58 (soldes multi-devises UI), PR #59 (revue admin hold/reject) et PR #60 (demande membre conditionnée aux limites) sont fusionnées. Aucun versement automatique n'est disponible.
- État D1 connu avant cette synchronisation : migrations 0001–0012 appliquées, 0013 async scan non appliquée; scanner privé non configuré. Les contenus restent en attente/privés sans attestation de scan.
- OAuth Client ID est une configuration publique Preview; aucun login/consentement utilisateur n'a été effectué. Les tests authentifiés restent à faire.
- Production, paiements réels, wallet movement, retraits et seller billing restent désactivés.

## 2026-12-08 — Papi sandbox PR #114 and runtime verification

- Main remains at `73e749a54ac12cd52834965e624cf9f22b243ef8` (PR #113). Local Termux worktree was inspected: branch `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, tracked tree clean; no branch switch, fetch, pull or reset was performed. `npm run build` generated only the ignored `dist/` output; no tracked source file was edited.
- Papi Hosted Checkout work is isolated in Draft PR #114, branch `feat/papi-sandbox-hosted-checkout-20261208`, application/test code commit `616afcedb40e1d280e71307e0ca42bf026be4a9a`; the subsequent status-document checkpoint commit is `61800fd6bddbcc9a1becb5c33805f8c3da9658ae`. GitHub Linux CI #1353 on that checkpoint: **283/283 tests PASS**, 0 failures; migration/FK/ledger/media-scan invariants PASS; browser JS syntax PASS; build PASS. PR remains Draft and unmerged.
- Cloudflare Pages PR Preview deployment `4d4986fb-2f8f-4355-83d4-6a775247de47` (URL `https://4d4986fb.academie-numerique-preview.pages.dev/`) completed queued, initialize, clone, build and deploy successfully. HTTP smoke: homepage/config/products/health 200; unauthenticated member/admin/Papi-status routes 401. A transient curl failure on the first health probe was retried; direct response and stable alias both returned HTTP 200.
- Live health response reports D1 configured, B2 storage configured (configuration shape only), `mediaScanner=not-configured`, `mediaScanDispatch=not-configured`, and `payments=disabled`. Cloudflare Preview environment variable names contain no `PAPI_*` entries; `BSC_CHECKOUT_ENABLED=false`. Production deployments remain disabled.
- D1 Preview read-only check: migrations `0001`–`0014` applied; `0015_papi_sandbox_payment_attempts.sql` is not applied. Counts remain 1 rejected product, 1 rejected media, 0 inspections, 0 scan jobs, 0 multipart uploads, 0 purchases, 0 wallet transactions and 0 withdrawals. No D1 rows or B2 objects were modified.
- Papi credentials and signing secret are absent. The adapter is fail-closed until a dedicated Papi sandbox application/key is obtained and configured in Preview. Papi documentation distinguishes sandbox applications (test transactions) from production applications (real transactions); `isTestMode=true` on a production shop is not a substitute for a sandbox shop. Do not apply migration 0015 or activate checkout before sandbox validation and review.
- Termux device is online; ClamAV 1.5.5 is installed and `freshclam` updated the daily signature database to an 83 MiB `daily.cld`. Device snapshot: total RAM 5.84 GiB, available RAM varied around 1.1–1.6 GiB during scan loading, free swap around 0.75–0.96 GiB, free disk 6.4 GiB. A harmless EICAR test scan did not complete within 45 seconds (timeout exit 124; observed clamscan RSS about 972 MiB); no clean/infected result was recorded. The temporary EICAR file was removed. No ClamAV service, B2 scanner access, callback secret or dispatch binding is configured; no private media was scanned.
- Google login, Turnstile Siteverify, authenticated `/api/me`, real B2 multipart upload/read/checksum, moderation and buyer download remain unverified; Opera Browser Connector timed out while listing tabs. Public catalogue still has no approved product. Keep pending/rejected media private.
- No Production deployment, real payment, wallet movement, payout, seller billing, D1 migration 0015, or B2 object operation was performed.

## 2026-12-08 — Additional Termux scanner and B2 access check

- Termux B2 CLI credentials were checked without displaying secrets: `isMasterKey=true`. Read-only `b2 bucket list` succeeded and returned `academie-numerique-private` with type `allPrivate`. This verified account access and bucket privacy only; no object was read, written or deleted. No restricted scanner key was created.
- ClamAV 1.5.5 is installed; `freshclam` updated the daily database to about 83 MiB. The first 45-second EICAR attempt timed out; a longer attempt produced `Eicar-Test-Signature FOUND` in the scan log. The shell did not capture the scanner exit code, so record this as signature detection observed, not a complete scanner-service PASS. The temporary EICAR file and directory were removed.
- `clamd`, `sv`, `termux-wake-lock`, and `termux-services` are installed. No clamd service was started; Termux:Boot app installation was not verified. There is still no bucket-scoped read-only scanner key, callback secret, dispatch binding, persistent scanner service, or authenticated B2 media scan. No private media was scanned.
- No D1 rows, B2 objects, production settings or live payment settings were modified during these checks. Papi checkout remains disabled until a dedicated sandbox application/key is configured; migration 0015 remains unapplied to remote Preview D1.

## 2026-12-08 — Papi reversal commission-completeness guard

- Added migration `0017_papi_reversal_complete_ledger.sql`. A Papi reversal cannot be inserted unless the original commission ledger exists and sums exactly to `purchases.net_paid_mga`.
- A Papi purchase cannot transition from `paid` to `refunded` or `chargeback` until every original commission is `reversed` and has a matching immutable reversal row. The API now performs the purchase status transition after commission and wallet reversal statements so the database guard can abort an incomplete batch.
- `reverse-papi.js` rejects missing, malformed or mismatched commission allocations before batching. Route tests cover missing/mismatched allocations, valid refund/chargeback evidence, wallet posting and statement order.
- `scripts/verify-purchase-reversal-schema.py` now exercises Papi no-commission rejection, mismatched commission-total rejection, early purchase-transition rejection, and successful complete reversal in in-memory SQLite.
- Verification on application commit `3c7e91193dbc10bef54807e30377d7964fb5841e`: GitHub Actions CI #1408 **295/295 PASS**; SQLite migration/financial invariants PASS; JS syntax PASS; build PASS. Cloudflare PR Preview deployment `fdfb5cdb-30ef-49a1-b06e-8358a1ac1cda` completed all stages successfully; HTTP smoke returned homepage/health/config/products 200 and unauthenticated member/admin 401.
- Remote Preview D1 remains at migrations `0001`–`0014`; migrations `0015`–`0017` are not applied. PR #114 remains Draft and unmerged. No real payment, payout, production deployment, or remote D1 mutation occurred.
- Papi refund/chargeback reconciliation remains admin-reviewed against external provider evidence; no automatic Papi refund API call is implemented or assumed.

## 2026-12-08 — Papi Preview callback origin and resume verification

- Papi Hosted Checkout now derives notification, success and failure URLs from the active request origin. The helper accepts only HTTPS origins matching the stable Preview alias or an eight-hex Cloudflare Pages PR deployment hostname; arbitrary hosts, HTTP, credentials, paths and query strings are rejected.
- The authenticated checkout route passes the origin explicitly through the new/resume flow. A first CI failure exposed an out-of-scope `request` reference in `resumeAttempt`; the fix passes `publicBaseUrl` through the helper and all resume call sites.
- Verification on commit `25b46b42e35a8398045b781b429a3415532dd9dc`: CI #1417 **296/296 PASS**, SQLite migrations/financial invariants PASS, browser JS syntax PASS, build PASS. Cloudflare PR Preview deployment `4c711cb0-729c-4bef-9c68-742fa800b551` all stages SUCCESS.
- HTTP smoke on `https://4c711cb0.academie-numerique-preview.pages.dev`: `/`, `/api/health`, `/api/config`, `/api/products` returned 200; unauthenticated `/api/me` and `/api/admin/moderation` returned 401; POST `/api/webhooks/papi` returned 503 as expected while Papi sandbox credentials are absent.
- No Papi credentials were added, no real payment was made, no remote D1 migration was applied, and Production remains disabled. PR #114 is still Draft and unmerged.

## 2026-12-10 — Operations Agent Preview target alignment (PR #170)

- Rechecked GitHub main at fbc4f4c636b1e325186c299e53b2c95fbe7c4567; the Termux worktree remains on the older work/commission-ledger-bsc branch at 1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8, clean but far behind current main. No local branch switch, fetch, pull, reset or worktree edit was performed.
- Found that the Operations Agent source allowlist and ops-agent/wrangler.toml still targeted the retired feat-github-actions-private alias, while the current scanner Preview alias in the runbook is scan-mainline-preview.academie-numerique-preview.pages.dev.
- PR #170 updates the Agent origin, Worker variable, README, test URL assertion and Preview-only config verifier. A regression test confirms the retired alias is rejected without network access.
- Verification on branch head d75ffec7ec6ee2eb53b091303d082c90352801de: Linux CI run 48589790328: 372/372 PASS, build PASS; Operations Agent CI run 48589790335: 6/6 PASS, Preview-only config PASS, Wrangler dry-run PASS (8.07 KiB / 2.55 KiB gzip). No Worker deploy was performed.
- PR #170 remains OPEN/DRAFT and unmerged. Main and the deployed Worker have not been changed by this PR.
- GitHub Actions read-only configuration audit run 48570992009: MEDIA_SCAN_RUNNER_SECRET and MEDIA_SCAN_CALLBACK_SECRET are present; B2_READONLY_KEY_ID, B2_READONLY_APPLICATION_KEY, and B2_READONLY_BUCKET_NAME are missing. B2 permission scope was therefore not checked. No secret values were read.
- Cloudflare Preview metadata shows runner/callback and Turnstile secret names present, plus existing general B2 application secrets; those general B2 credentials are not a substitute for the dedicated scanner key.
- Authenticated Admin E2E remains blocked on owner-controlled Google OAuth origin/consent and a real Turnstile challenge. The Backblaze tab currently shows Sign In; Opera Browser Connector timed out during tab-content inspection. The local Credential Bridge exists, but its list command requires an interactive Termux TTY; no vault passphrase or secret was requested or exposed.
- No B2 object was read, no private seller file was transferred, no scan job was created, no D1 row was changed, no payment or wallet operation occurred, and Production remains untouched.

## 2026-12-10 — Autonomous Operations Agent phase 2 (PR #170)

- Added deterministic scheduled operations cycle `scripts/operations-agent.mjs` and `.github/workflows/operations-agent.yml` (twice daily on main, plus manual dispatch). It runs the regression suite and build, then checks only the canonical Preview health/config/catalogue endpoints.
- Added authenticated aggregate queue endpoint `GET /api/internal/media-scan-status`; it exposes counts only and requires a dedicated `MEDIA_SCAN_STATUS_SECRET` plus the existing Preview-only `OPERATIONS_AGENT` Service Binding.
- Added narrowly scoped idempotent recovery `POST /api/internal/media-scan-status`: it expires only pending/running jobs whose lease has expired, clears corresponding expired inspection leases, and writes audit rows. It cannot read/download media, change review status, publish products or create retries.
- The Agent dispatches the existing private scanner workflow only when a pending job exists, no scanner run is already queued/in progress, all scanner secrets exist, and all three repo variables are true: `PRIVATE_MEDIA_SCAN_ENABLED`, `PRIVATE_MEDIA_SCAN_CONSENT_APPROVED`, `PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED`. The workflow and claim script independently enforce the same gates.
- Dedicated `MEDIA_SCAN_STATUS_SECRET` still needs to be configured separately in Cloudflare Pages Preview and GitHub Actions. It must not reuse runner/callback secrets.
- Current scanner activation remains blocked: dedicated B2 read-only key/secrets are absent; privacy notice/seller consent and hosted-runner processor review/owner approval are not verified. Do not set the three gates to true until those prerequisites are actually complete.
- The Agent does not handle OAuth consent, bypass CAPTCHA/Turnstile, retrieve passwords/OTPs, control arbitrary browser sessions, access Production, make payments or publish content.
- No deployment, merge, B2 object read, private-media transfer, payment, wallet or Production change was performed.

### Verification at PR #170 code head 03193df9f1d3ec1136666c36109f755ae0050355
- Linux CI run 48592702221: **386/386 tests PASS**, 0 failures; Build OK.
- Operations Agent CI run 48592702289: **6/6 tests PASS**, Preview-only configuration PASS, Wrangler dry-run PASS (8.07 KiB / 2.55 KiB gzip). No deploy.
- PR #170 remains Draft/open/unmerged. The Agent code and scheduled workflow are in the PR branch only; main and the deployed Preview Worker have not been updated by this PR.
- Setup remains blocked on the separate MEDIA_SCAN_STATUS_SECRET in Cloudflare Pages Preview + GitHub Actions and on the B2 read-only scanner key. Privacy/consent/processor/owner gates remain false/unset.

- Added HTTP E2E smoke coverage to the scheduled Agent: `GET /` must return HTML 200; anonymous `GET /api/me` and `GET /api/admin/moderation` must return 401. This checks the public entry point and anonymous RBAC boundary, not an authenticated browser session. Full logged-in Admin E2E remains blocked on the owner-controlled Google OAuth origin/consent and real Turnstile challenge.


## 2026-12-10 — PR #170 CLI failure semantics correction

- PR #170 branch `fix/ops-agent-current-preview-origin-20261210`, HEAD `41d6e9cad3f450bf30e6e324d505a7f21954e346`; status Open/Draft/Unmerged. Base `main` HEAD `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`.
- Root cause: direct CLI execution printed a `blocked`/`degraded` report but exited 0, so GitHub Actions could report success despite incomplete Agent execution.
- Fix: `scripts/operations-agent.mjs` now sets process exit code 1 for any non-`ok` report; unexpected errors also exit 1. Regression test runs with a deliberately rejected Preview origin and confirms blocked JSON plus exit code 1 without network access.
- CI run `48610913070`: **387/387 tests PASS**, 0 failures; SQLite financial invariants PASS; JS syntax PASS; `npm run build` PASS.
- Cloudflare Pages Preview deployment `4db6037c-20cc-4bc3-a84e-011570af2f8e` for the exact HEAD completed successfully. URL: `https://4db6037c.academie-numerique-preview.pages.dev`. This does not deploy the Operations Agent Worker or Production.
- Scanner remains blocked by missing dedicated `MEDIA_SCAN_STATUS_SECRET` in Pages Preview + GitHub Actions, missing B2 read-only scanner secrets, and unverified privacy notice/seller consent/processor review/owner approval. Keep all scanner approval variables false/unset.
- No merge, Worker deploy, Production change, B2 object access, private-media transfer, D1 write, payment, wallet, payout or scanner dispatch.
- Product scope decision: implement marketplace notifications in a separate phase; defer Social Network Service. Neither feature belongs in this Operations Agent PR.


## Checkpoint — per-file scan consent and governance review (10 December 2026)

- Added migration `0020_media_scan_per_file_consent.sql`: explicit per-file seller consent evidence is stored in D1 with seller/media binding, notice/consent versions, SHA-256 hashes and accepted timestamp. Evidence is immutable; scan-job insertion is blocked without an active consent record.
- Seller upload UI now shows a provisional cross-border processing notice and requires a separate checkbox for each selected file. Upload API refuses multipart creation without the exact consent flag and draft versions; consent evidence is committed atomically with the media row and audit events.
- Scanner claim API now requires an approved central policy, all six governance approvals, evidence references and exact Preview B2 bucket/prefix/permission metadata before reading the queue. Workflow claim script also refuses a draft policy.
- `docs/PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md` records the French notice/consent draft and processor-review evidence. It explicitly records the Madagascar Law 2014-038 Art. 20 international-transfer question.
- **Still blocked:** `MEDIA_SCAN_STATUS_SECRET` is absent from Cloudflare Pages Preview; GitHub repository secrets cannot be written through the currently connected GitHub toolset. Dedicated B2 read-only key has not been created or verified. The legal controller/contact, legal basis, retention and rights contact remain placeholders. GitHub DPA applicability and any CMIL transfer formalities remain unverified. Owner approval is pending; the user's request authorized implementation work, not a false attestation or actual transfer of seller files.
- Scanner stays disabled. No B2 object was read, no media was sent to GitHub Actions, no Production change, merge or Worker deployment occurred.


### Verification update — 10 December 2026, 18:39 UTC

- Current PR #170 HEAD: `d68769f4c9f185691f8cc1ad023055285c681e22`; PR remains Draft/open/unmerged, mergeable, 106 commits ahead / 0 behind `main`.
- Linux CI run `48618682331`: 398/398 tests PASS; SQLite migration and financial invariants PASS; JS syntax PASS; build PASS.
- Operations Agent CI run `48618681572`: Agent tests PASS; Preview config verification PASS; Worker bundle PASS. Worker not deployed.
- Pages Preview deployment `1e6638d9-d93d-4301-a25d-67d7b7f4e126` for exact HEAD completed all five stages successfully. URL: `https://1e6638d9.academie-numerique-preview.pages.dev`. HTTP smoke remains unverified because DNS resolution from this runtime failed.
- Preview D1 migration `0020_media_scan_per_file_consent.sql` applied. Verified migration row = 1, consent table = 1, four consent triggers = 4, existing consent rows = 0.
- No private file or B2 object was read/transferred. Scanner remains disabled.


### Additional compliance finding — GitHub Actions is not approved as production scanner

- GitHub's current public Additional Product Terms state that GitHub Actions may only be used to develop and test applications. A production service that scans real seller uploads is not approved under that wording without written GitHub authorization.
- The central manifest still records `processorReview.status = "pending"`; the operational decision for real seller-media scanning is **BLOCKED** because GitHub's Additional Product Terms restrict Actions to development/testing. Keep the scanner disabled unless GitHub authorizes this production use in writing or a different permitted processor is selected.
- Official terms: https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features


## 2026-12-10 — post-credential synchronization checkpoint (PR #170)

- Current PR branch HEAD: `13c067df08b5c48c105d46deabfe09ed4212e9b7`; PR #170 remains OPEN, Draft, mergeable and unmerged. No merge was performed.
- Current-head GitHub Actions: Linux CI run `48629894610` — job `Tests and build (Ubuntu)` SUCCESS; Operations Agent CI run `48629894633` — job `Operations Agent tests and bundle (Ubuntu)` SUCCESS. Both jobs completed with no failing steps.
- Cloudflare Pages Preview deployment for this PR head: `e2718df7.academie-numerique-preview.pages.dev`, deployment `e2718df7`, commit `13c067df...`; deployment status SUCCESS. This is Preview only.
- Cloudflare Pages Preview metadata lists `MEDIA_SCAN_STATUS_SECRET`, `MEDIA_SCAN_RUNNER_SECRET`, and `MEDIA_SCAN_CALLBACK_SECRET` as `secret_text`; no secret values were read.
- The local `MEDIA_SCAN_STATUS_SECRET` authenticated successfully against the canonical Preview readiness endpoint (HTTP 200). The same local value was written to GitHub Actions secret `MEDIA_SCAN_STATUS_SECRET`; the write command returned SUCCESS and `gh secret list` confirmed the name. GitHub does not permit reading back secret values, so no claim is made that the GitHub value can be independently retrieved or displayed.
- GitHub Actions secret metadata now lists all six expected names: `MEDIA_SCAN_STATUS_SECRET`, `MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET`, `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, and `B2_READONLY_BUCKET_NAME`. Values were never read or printed. Name presence alone does not prove B2 authorization or legal approval.
- Operations Agent Preview Worker configuration was aligned to `AGENT_MODE=preview` and the canonical scanner Preview origin, retaining the `OPERATIONS_AGENT` Durable Object binding. `MEDIA_SCAN_STATUS_SECRET` was removed from the Worker; it belongs in Pages Preview. This was a Preview Worker configuration update, not a Production deployment.
- The repository's six scanner governance approval variables are not evidenced as configured/approved. Keep scanner dispatch disabled and all governance approvals false/unset. No scan job was dispatched, no B2 object was read, and no seller media was transferred.
- GitHub's Additional Product Terms restrict Actions to developing/testing applications. Therefore GitHub-hosted Actions is not approved as the production processor for real seller uploads without written vendor authorization. Select a permitted processor or obtain written authorization before any real-media scanning.
- Privacy notice/consent finalization, processor/legal review (including Madagascar Law 2014-038 Art. 20), and owner approval remain BLOCKED. Do not fabricate evidence or set approval flags.
- Local Android checkout remains on `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, clean; it was not changed or mixed with PR #170.
- No merge, Production deployment, payment, wallet, withdrawal, payout, B2 object transfer, or destructive operation was performed.

## Revalidation fraîche — 10 décembre 2026 — PR #170, code HEAD `0028fb56b3c4103a3b124921394bef7b32c41821`

> Ce checkpoint prévaut sur les instantanés opérationnels plus anciens ci-dessus. Il décrit le code testé avant le commit documentaire ajouté pour ce checkpoint.

### Git et CI
- `main` reste à `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`. PR #170 reste OPEN/DRAFT, mergeable, non fusionnée; branche `fix/ops-agent-current-preview-origin-20261210`, HEAD `0028fb56b3c4103a3b124921394bef7b32c41821`.
- Linux CI run `48636104386`: **398/398 tests PASS**, 0 échec; migrations SQLite, invariants financiers, syntaxe JS et build PASS.
- Operations Agent CI run `48636104262`: **6/6 tests PASS**, configuration Preview-only vérifiée, bundle Wrangler dry-run PASS; aucun déploiement Worker par ce job.
- Aucun clone `digital-learning-marketplace` n'a été trouvé dans le HOME Termux jusqu'à la profondeur 3 lors de cette vérification. Aucun working-tree local n'est donc déclaré propre ou modifié; aucune opération Git locale n'a été faite.

### Cloudflare Pages Preview
- Projet `academie-numerique-preview`; dernier déploiement correspondant à ce code HEAD: `bf871d81-9d4a-4008-a267-9701e0e55138`, URL `https://bf871d81.academie-numerique-preview.pages.dev`, branche PR, cinq étapes de déploiement SUCCESS.
- Smoke HTTP frais avec User-Agent de navigateur: `/api/health` 200; `/api/config` 200; `/api/products` 200 (champ `items` tableau); `/` 200; `/api/admin/moderation` sans authentification 401 attendu; `/api/internal/media-scan-readiness` sans token 401 attendu. Le 401 de readiness confirme seulement le contrôle d'accès, pas la disponibilité opérationnelle du scanner.
- `papiSandboxPaymentsEnabled=false`; `production_deployments_enabled=false`. Aucun déploiement Production.

### Termux, B2 et ClamAV
- Sur le Termux Android ARM64, `b2 bucket list --json` a terminé avec code 0; un seul bucket correspond au nom `academie-numerique-private`, de type `allPrivate`. Cela prouve que le contexte d'autorisation B2 déjà configuré dans le CLI peut lister le bucket; cela ne prouve pas à lui seul que le credential actif est exactement le Master Key. Aucun objet B2 n'a été listé ou téléchargé.
- `clamscan` est installé, version **1.5.5**. La détection EICAR n'a pas obtenu de résultat final vérifiable lors de cette session; ne pas déclarer le scan antivirus E2E PASS.

### Secrets et gates du scanner
- Cloudflare Pages Preview expose les noms de secrets `MEDIA_SCAN_STATUS_SECRET`, `MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET`; les noms génériques `B2_KEY_ID` et `B2_APPLICATION_KEY` existent aussi, mais ne prouvent pas un scope read-only dédié au scanner. Aucune valeur de secret n'a été lue.
- Les variables Preview `PRIVATE_MEDIA_SCAN_ENABLED`, les cinq autres drapeaux d'approbation, `PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME`, `PRIVATE_MEDIA_SCAN_B2_PREFIX`, `PRIVATE_MEDIA_SCAN_B2_PERMISSIONS` et `PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED` sont absentes/non configurées; le scope B2 du scanner n'est pas vérifié.
- Le corps actuel de PR #170 consigne la présence des noms GitHub Actions `MEDIA_SCAN_STATUS_SECRET`, `MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET`, `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY` et `B2_READONLY_BUCKET_NAME`. Les valeurs ne sont pas lisibles par le connecteur et cette mention ne prouve pas l'autorisation B2 réelle.
- Le manifeste reste `draft_pending_approvals`: notice de confidentialité et consentement vendeur `draft`; revue processeur et approbation propriétaire `pending`. Les informations du responsable, base légale, durées, contact des droits et examen du transfert international/Madagascar Law 2014-038 Art. 20/CMIL restent à finaliser.
- Les GitHub Terms for Additional Products and Features, effectifs au 27 août 2026, indiquent que GitHub Actions ne peut être utilisé que pour développer et tester les applications. Ne pas employer les runners GitHub pour analyser en production des fichiers vendeurs réels sans autorisation écrite de GitHub; choisir autrement un processeur compatible. [Source officielle](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features).
- **BLOCKED — aucun scan réel**: aucun scan job dispatché, aucun objet vendeur B2 lu, aucun média envoyé à GitHub, aucun callback réel. Garder les six gates désactivées. Le Master Key reste dans Termux et n'est ni copié dans GitHub Actions ni lié au Worker; aucun nouveau B2 key n'a été créé. Un futur runner local Termux est une piste d'architecture à étudier séparément, pas une capacité actuellement vérifiée.
- Aucun merge, paiement, wallet, retrait, payout, décision de modération, suppression B2 ou changement Production.



## Checkpoint vérifié — 11 décembre 2026, 14:20 Madagascar (PR #170)

Ce checkpoint corrige les preuves opérationnelles anciennes; un HTTP 200 seul ne prouve pas le fonctionnement d'une API.

### Source, correctifs et tests
- Base inspectée: PR #170 `fix/ops-agent-current-preview-origin-20261210`, HEAD `8d11b88632851b7408ee17236665cc07f9147503`; `main` `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`. PR ouverte/draft/non fusionnée. Les trois CI de cette base sont SUCCESS: Linux PR `48768084006`, Linux push `48768077693`, Operations Agent `48768084144`.
- Source isolée récupérée via GitHub: 175/175 blobs vérifiés par SHA Git et taille; aucun clone natif authentifié n'est prétendu. Le checkout Android séparé reste `work/commission-ledger-bsc` à `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, propre lors du contrôle.
- Correctif scanner: `CLAMAV_DATABASE_DIRECTORY` facultatif mais absolu, appliqué à la version et au scan, dans le self-test et le runner. Validation des signatures avant tout téléchargement; fraîcheur recontrôlée avant attestation. Aucun gate assoupli.
- Autorisation B2: refus des redirects dans le preflight et le runner. Workflow `b2-scanner-preflight.yml` limité à la branche PR interne et à ses fichiers pertinents; autorisation metadata uniquement, deux secrets scanner dédiés, aucun objet lu/listé, claim ou callback.
- Validation locale Node v24.24.0: 409/409 tests, zéro échec; syntaxe des quatre scripts modifiés, build et 20 migrations SQLite/invariants financiers vérifiés. Le nouveau résultat CI et le vrai preflight B2 doivent être consultés sur le commit publié après ce checkpoint; les tests mock ne prouvent pas le scope réel.

### OAuth et Preview
- Le clic Google Sign-In depuis `https://scan-mainline-preview.academie-numerique-preview.pages.dev` atteint maintenant le vrai formulaire Google pour l'application: aucun `origin_mismatch` sur cette origin. La connexion et le consentement de l'utilisateur, puis la vérification Turnstile/Admin, restent à terminer.
- Le clic depuis l'alias PR `https://fix-ops-agent-current-previe.academie-numerique-preview.pages.dev` renvoie encore `400 origin_mismatch`. Conserver la cible stable corrigée au lieu d'ajouter arbitrairement les aliases éphémères.
- Le stable sert toujours le commit `c285b7765018935ad6220ce13f359746392c1c5e`, déploiement `d800c56c-06f3-49ae-ab94-60af8111828e`. À 14:14:58 Madagascar, readiness anonyme = **200 HTML de la SPA**, route absente de cette version; l'ancien constat « status secret accepté car HTTP200 » n'est donc pas une preuve valide.
- L'alias PR sert le commit `8d11b886...`, déploiement `152d9b80-5a3b-42cd-a9be-26600e4b5b20`: readiness anonyme = **401 JSON**. Health y signale B2 et dispatch non configurés; le stable les signale configurés. Les fichiers health sont identiques: divergence de configuration runtime, mutation exacte non identifiée.
- L'API Cloudflare masque les valeurs `secret_text` en chaînes vides, même pour les secrets fonctionnels. Ne jamais recopier ces valeurs vides pour « restaurer » des credentials. Récupérer uniquement une source sécurisée existante et autorisée; aucune nouvelle clé ni rotation spéculative.
- Le widget Turnstile du stable affiche visuellement « Success! » dans le navigateur de test; la validation serveur de la connexion complète reste à vérifier après login. Turnstile managed autorise le domaine `academie-numerique-preview.pages.dev` et ses sous-domaines; aucun changement de domaine/secret effectué.

### Scanner local réel
- Root cause vérifiée sur Termux: `clamscan --version` retourne seulement `ClamAV 1.5.5`; avec `--database=/data/data/com.termux/files/usr/var/lib/clamav`, la base est trouvée. Les configurations du daemon ne remplacent pas cet argument du CLI.
- `freshclam --update-db=daily` a terminé avec code 0; base `28208`, datée du 11 décembre 2026 09:28:04 UTC (12:28:04 Madagascar).
- Un seul scan réel de deux fixtures synthétiques clean/EICAR (EICAR standard de 68 octets) a été lancé; timeout après 180,28 s, code -9 après arrêt, sortie vide. Fixtures supprimées et aucun clamscan restant. RAM disponible initiale environ 859 MiB, plafond d'espace virtuel 2 GiB; un OOM n'est pas prouvé. Ne pas déclarer la détection EICAR ou le scanner complet PASS.
- Le runner local de polling n'est pas encore implémenté; la préparation/self-test ne doit pas être présentée comme un service opérationnel.
- Aucun média vendeur, objet B2 ou fichier média pilote privé n'a été lu/transféré. Aucun job réel, gate activé, merge, Production, paiement ou retrait.

### Vérification B2 réelle et autorisations de restauration — même session
- Le fichier sécurisé local `~/.config/academie-numerique/b2-readonly-scan.env` a été autorisé par B2 Native API v4 (HTTP 200): capability exacte `readFiles`, seul bucket `academie-numerique-private`, prefix `products/`, endpoint de téléchargement valide. Aucun objet listé/téléchargé; le scope scanner est techniquement vérifié, sans activation d'un gate.
- `b2-preview.env` a également été autorisé en local pour classification: scope non restreint, aucun bucket/prefix limité et 38 capabilities incluant la gestion des clés/buckets. Il a été refusé comme source de restauration Cloudflare; le filename ne prouve pas un scope uploader. Le fichier `backblaze.env` n'a pas été lu.
- Les fichiers `scanner-shared-secrets.env` et `media-scan-status-secret` existent dans `~/.config/academie-numerique/`, mode 0600. Leurs valeurs n'ont pas été exposées dans le chat ni les rapports.
- La requête authentifiée readiness de l'alias PR avec le secret local a reçu 403; cette réponse n'est pas un verdict de la route source (200/401/503). Ne pas conclure que le secret est invalide sans isoler la couche responsable.
- Le contrôle automatique d'approbation a refusé la copie des deux HMAC secrets existants vers Pages Preview, faute d'autorisation spécifique pour cet egress sensible/persistent. Aucune restauration confirmée. Une demande explicite a été présentée à l'utilisateur; ne pas contourner ce refus via CLI ou un autre mécanisme.
- Demande distincte présentée pour créer un uploader standard à scope `readFiles/writeFiles/deleteFiles`, bucket unique et prefix `products/`, et le lier uniquement à Preview. Aucune nouvelle clé créée à ce checkpoint.
- Bundle Pages Functions préparé avec Wrangler officiel 4.172.1; les 10 hashes d'assets existent déjà dans Cloudflare (`check-missing` = tableau vide). Aucun déploiement manuel du stable effectué: attendre la configuration correcte pour ne pas dégrader son stockage existant.
