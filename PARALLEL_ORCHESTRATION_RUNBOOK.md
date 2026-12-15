## 15 décembre 2026 — Lot UI premium indépendant

Accueil animé, six visuels existants, tokens orange/noir/blanc, raccourcis catégories et grille/liste implémentés sur la branche isolée qa/premium-accueil-20261215. Tests ajoutés, résultats CI à relever au SHA exact. Le commit Turnstile local 4495f3a reste distinct; pas de merge ni activation Candidate. Voir docs/PREMIUM_HOME_QA_FR.md. Les gates opérationnels antérieurs restent obligatoires; pas de paiement réel ni de modification de permissions.

## 15 décembre 2026 — Inventaire D1 des écrivains et reprise opérationnelle

Ne pas rejouer les commandes POST à résultat inconnu. Call_id b272a0bf-3259-40c2-8e45-03b47033d022 terminé par timeout sans réponse; dossier de preuves non lisible car appareil hors ligne. À la prochaine session disponible, lire remote-write-rejection-20261215.json avant toute répétition. L'inventaire Cloudflare des bindings D1 actuels est acquis (2 Pages, 4 Workers et 4 versions actives), seul DB Preview Candidate correspond; ne pas refaire cet inventaire inchangé. Les événements database.query du journal n'établissent pas le type SQL ni la totalité des accès. writerIsolationVerified reste false. Voir PROJECT_STATUS.md pour les compteurs et heures exactes.

L'automatisation ANQA du 16/12 à 03:05 Madagascar est active; ne pas la dupliquer. L'hébergement expressément exclu par le titulaire ne doit plus être étudié ni reproposé; les anciennes consignes en ce sens sont obsolètes. Exiger un autre compte/hôte réellement accessible, capacité et coût vérifiés avant création. Les quatre autorisations conditionnelles demeurent acquises, les conditions techniques demeurent obligatoires. Priorité: session B2/Google, preuve POST perdue, hôte conforme, résultat ANQA puis v4 et E2E. Aucun changement des protections ou permissions.

## 15 decembre 2026 — Reprise apres retablissement HTTP QA

Les quatre autorisations conditionnelles du titulaire sont acquises et consignees dans PROJECT_STATUS.md; ne pas les redemander. Les conditions restent bloquantes. Pour les GET QA distants autorises, utiliser le vrai User-Agent AcademieNumeriqueQA/1.0, sans spoof de navigateur, credentials, redirection ou changement protection. Cloudflare 1010 est un refus edge lie au client par defaut, non un verdict applicatif. Les six controles de reprise puis 21/25 controles distants sont documentes (4 racine 404 distincts; projet sans production canonique). Les gardes JSON 503 sur les quatre versions immutables sont observes a distance; writerIsolationVerified reste false. Ne pas reexecuter les qualifications inchangees ni assimiler les GET a un E2E complet.

Prochaines actions independantes: session operateur Backblaze joignable (page publique accessible, Sign In not ready) puis rapprochement exact avant annulation specifique autorisee; verifier compte/tenancy OCI, quota, absence de frais, processeur et preflight avant creation et raccordement scanner; session Google reelle/fixtures et preuve isolation restante avant v4; poursuivre ANQA uniquement nouvelle date UTC canonique; publication uniquement apres scan/moderation/E2E. Aucun paiement reel, modification permissions, baisse des protections ou production generale. Conserver preuves locales privees, Candidate v3 et rollback.

## 15 décembre 2026 — Reprise après activation ANQA QA v3

Lire le premier bloc de PROJECT_STATUS.md. La branche qa/operational-diagnostics-20261215 a passé 648/648 tests et dry-run ANQA 16/16; déploiement privé 556071fa-898b-4ad9-a098-9f6a8bc0b43d, version 8a668820-767f-4d69-8ef8-5a8582d22847 à 100 %, mêmes bindings et ingress fermé. Ne pas recréer ni redéployer à l'identique. Ne pas rejouer l'instance du 15/12. Prochaine date UTC distincte 16/12 à 03:00 Madagascar: préflight, GET absence de l'instance canonique, un seul POST Workflow autorisé, GET final projeté sur booléens et enum de diagnostic safeAnqaDiagnostic; aucun payload ni secret. Si refus, corriger selon la catégorie, pas de nouvelle tentative le même jour. V2 disponible pour rollback contrôlé.

En parallèle, utiliser le fichier cible B2 privé déjà préparé, le diagnostic HTTP 403 et les documents de gouvernance existants. Aucun contournement d'accès ni annulation non autorisée. OCI Always Free A1 est une piste d'hôte, pas une ressource créée; compte, région, capacité, quota et validation processeur requis. Ne pas partager les fichiers vendeurs avant validation. Conserver v3 et Preview historique. Aucun nouveau test général sans modification pertinente.

## 15 décembre 2026 — Reprise des diagnostics opérationnels

Lire le premier bloc de PROJECT_STATUS.md sur qa/operational-diagnostics-20261215. L'instance ANQA du 15/12 UTC a atteint une étape et retourné ok=false: ne pas redéclencher aujourd'hui. Le correctif diagnostic isolé a passé 16 tests ciblés; vérifier CI/dry-run et autorisation de déploiement QA avant toute nouvelle version puis invocation canonique lors d'une autre journée UTC. N'autoriser qu'un code de diagnostic listé, jamais un secret ni une erreur brute. Garder le checkout et le webhook désactivés tant que GET Sandbox et signature réelle ne sont pas qualifiés.

B2: ne plus chercher à partir de la date seule. La cible exacte d'un seul multipart synthétique non finalisé du deuxième essai est enregistrée sur Vanessa dans ~/.local/share/academie/evidence/b2-reconciliation-20261215/operator-target.private.json (0600). Ne pas copier dans le chat ou Git. Opérateur autorisé: rapprocher la clé et uploadId exacts dans l'interface B2, vérifier absence de finalisation et propriété de la fixture; aucune annulation sans autorisation applicable, puis relire preuve fournisseur et conserver une attestation privée. Aucun nouvel upload avant réconciliation.

HTTP 403 canonique confirmé avec CF-Ray, Access not_enabled; examiner les règles/événements accessibles sans modifier de sécurité, ne pas contourner. Pas de session Google réelle vérifiée. V4: préserver v3 et l'historique, ne pas activer sans identité/fixtures, preuve d'isolation et retour arrière. Scanner: utiliser les dossiers de gouvernance existants, preuve contractuelle/processeur/hôte et consentement par fichier avant transfert réel. Ne pas refaire les 645 tests du bundle marketplace sans changement pertinent; la CI automatique du nouveau patch reste distincte.

## 15 décembre 2026 — Reprise après qualification compilée consolidée
Lire PROJECT_STATUS.md en tête. Runtime bef5c42db64f41e466e58f70874648038a20644a, qualification c327467771430c00872af20764b46364e24f8222. CI 645/645, Worker compilé 13/13 achats/download, 8/8 auth Candidate, 24/24 HTTP local, artifact 16816630730. Ne pas refaire la qualification inchangée, ni backup déjà restauré, ni ClamAV clean/EICAR. Gates restants: ANQA à prochaine date UTC, B2 réconciliation opérateur, identité/fixtures, isolation réelle, processeur et gouvernance scanner. Pas de nouvel accès B2 ni rejeu ANQA ce jour UTC, aucun changement production ou publication.

## 15 décembre 2026 — Reprise après correctif concurrence téléchargement
Branche qa/download-revocation-race-20261215, code bef5c42db64f41e466e58f70874648038a20644a, Linux CI 645/645 PASS. Quatre réversions pendant l'attente du GET stockage, testées dans lifecycle SQLite existant; lecture du droit renouvelée avant remise du flux, annulation sur refus. Ne pas refaire le lifecycle déjà vérifié. Ne pas assimiler ce test à un download Papi/B2 distant ou à la révocation de bytes déjà émis. Voir PROJECT_STATUS.md et docs/DOWNLOAD_REVOCATION_RACE_QA_FR.md. Aucun changement à l'application active; gates ANQA/B2/identité/isolation/gouvernance restent distincts.

## 15 décembre 2026 — Reprise après QA scanner et inventaire historique ciblé
Lire le bloc le plus récent de PROJECT_STATUS.md et docs/SCANNER_TRANSPORT_HARDENING_FR.md. Code scanner d187e409d2b77f1b8bdf47a3803836d618085dd1, CI 644/644, protocole FFprobe file vérifié sur une vidéo synthétique. Ne pas répéter tests ou inventaire inchangés, scan lourd ClamAV, sauvegarde D1 déjà restaurée ou saisie des secrets. 45 déploiements historiques depuis la création de D1 Candidate examinés, aucun binding Candidate. Les quatre sources Candidate recompilées passent 352 refus. Ceci réduit la surface connue, sans prouver toute isolation d'écriture. ANQA v2 déjà déployée: prochaine instance seulement à la nouvelle date UTC, preflight puis un POST unique, lecture booléenne. B2 preuve d'annulation toujours absente; pas de nouveau PUT ni contournement. Scanner: ne pas inventer validation processeur ou consentement. Ne pas activer les profils, publier ou modifier la production sur la seule base de ces preuves.

## 15 décembre 2026 — Reprise du Workflow ANQA privé
Worker QA déployé v1, Workflow créé. Instance UTC anqa-verify-20261214 complete/ok=false/0 step: aucun GET qualifié. Ne pas rejouer ni restart. Le paramètre REST relu est la chaîne JSON canonique; compatibilité stricte ajoutée en QA avec diagnostics booléens. Relire CI, version déployée et ingress; prochaine invocation canonique uniquement sur un jour UTC distinct. Pas de saisie Termux, nouvelle clé ou activation Candidate v4 sur cette seule preuve. Voir docs/ANQA_MANAGED_SECRET_REVIEW_FR.md.

## 14 décembre 2026 — Reprise ANQA après provisioning Cloudflare

Les deux secrets ANQA du magasin academie-secure-store sont active (scope workers), GET de métadonnées vérifié. L'ancien parcours Termux/Agent Lea n'est plus le parcours principal. Ne pas réimporter, relire ou renouveler leurs valeurs. Le code de revue QA propose une seule invocation Workflow quotidienne canonique par l'API de gestion Cloudflare, sans endpoint public ni cron. Avant création/invocation distante: compiler sans déploiement, vérifier le périmètre du Worker et autorisation QA explicite; lire docs/ANQA_MANAGED_SECRET_REVIEW_FR.md. Ne pas connecter Papi au profil v3. Aucun POST Papi dans ce Workflow. Ne pas considérer un résultat booléen de lecture comme preuve webhook. Les autres gates historiques restent en vigueur.

## 14 décembre 2026 — Reprise à partir de la synthèse actuelle

Lire d'abord la synthèse en tête de PROJECT_STATUS.md et le checkpoint 7699577752. Code QA 4409089e46bf8c06a2fd5089971f9ec8b0451c27, 620/620 PASS; ne pas rerun les suites inchangées, ClamAV synthétique déjà qualifié et backup D1 déjà restauré avec empreinte. Vérifier les SHA et l'état du checkout local avant toute écriture; ne pas déplacer le HEAD actif de PR #170 (98f0eba1), ni les branches QA d'origine.

1. **Identité**: le titulaire indique avoir terminé Google dans son Chrome. La session MCP est distincte. Un seul membre non système présent dans D1; l'email n'est pas stocké et aucune preuve de dernière connexion n'existe dans audit_log à la lecture. Ne pas confondre absence de colonne email et absence de compte. Ne jamais lire/exporter le bearer token, cookie, mot de passe ou OTP pour transférer la session. Vérifier l'espace connecté sans secret; si une preuve d'identité UUID autorisée n'est pas accessible, conserver le gate. Pas de deuxième login inutile.
2. **Fixtures**: tester l'insertion et le rollback sur copie isolée du backup D1 existant (sans modifier rôle/achat, propriétaire unique et produit synthétique pending). Cette répétition locale ne prouve ni la session réelle ni une création distante. N'insérer aucune fixture distante et n'activer aucun profil avant rapprochement de l'identité et revue du périmètre.
3. **B2**: résoudre l'unique multipart synthétique exact dont le PUT est resté sans réponse confirmée; interface opérateur autorisée et preuve d'annulation. Ne pas contourner le refus d'exécution ni rejouer l'upload; préserver les permissions. Les tests transport antérieurs et les tests compilés ne prouvent pas le parcours distant complet.
4. **V4**: vérifier writer isolation et rollback, relire la configuration à partir de GET réel, puis revue/activation contrôlée autorisée d'un seul profil. Les plans déjà vérifiés sont hors ligne et emploient des UUID synthétiques. N'utiliser que des UUID liés à des fixtures réellement autorisées; ne pas substituer un membre ou un produit historique.
5. **ANQA**: déverrouillage local Lea par le titulaire, preuve GET sur boutique/test existant puis preuve webhook séparée. Ne pas recréer ou révoquer les clés sans diagnostic. Ne pas passer les secrets au chat/Git/CI. Profil média et Papi exclusifs.
6. **Scanner/publication**: preuve moteur réelle clean/EICAR déjà acquise. Processeur, transferts, conservation, consentement et modération avant tout vrai fichier vendeur. Production NO GO; aucun paiement live ni publication.

Ce passage est documentaire, sans changement runtime, profil, données ou permissions.

## 14 décembre 2026 — Coffre ANQA et suivi multipart

Sur Vanessa, ~/.local/bin/anqa-setup appelle anqa-check dans un terminal interactif et propose agent-lea set uniquement si le coffre signale explicitement une entrée dédiée manquante. Les valeurs doivent être disponibles localement avant la saisie. Ne jamais transmettre ces valeurs dans une conversation. Le GET final ne prouve pas la signature webhook.

Avant un nouvel essai B2, vérifier les sessions multipart inachevées du bucket Candidate via une interface opérateur autorisée. Ne pas élargir les droits de la clé. La tentative du 14 décembre vers 06 h 50 à Madagascar ne conserve pas les identifiants de reprise. Ne pas annuler de session sur la seule base de son horaire. Prévoir la conservation privée des identifiants de reprise avant un prochain PUT.

## 14 décembre 2026 — Vérification du schéma restauré

Avant les fixtures v4, exécuter le contrôle de restauration isolée sur un export autorisé et son empreinte. Comparaison stricte du SQL applicatif, y compris les triggers et index. Examiner les différences de format de l’export en cas de refus. La table système d1_migrations reste contrôlée par la liste ordonnée des migrations. Pour ANQA, utiliser les entrées dédiées du coffre local déverrouillé et le GET de contrôle. Ne pas renouveler la clé sur la seule base de l’expiration de la session de transfert.

## 13 décembre 2026 — Reprise ANQA après lecture authentifiée

Le reçu manuel est lisible avec la clé de remplacement. Conserver le contrôle strict du lien standard, y compris le chemin minuscule observé. Ne pas rejouer le paiement manuel. Confirmer séparément la conservation sécurisée, le secret de signature et la réception du webhook sur une commande API synthétique dédiée avant de conclure. Ne rien ajouter au profil v3.

## 13 décembre 2026 — Contrôles avant création des fixtures

Sur le terminal autorisé, vérifier le compte Wrangler et la cible D1 Candidate. Exporter hors dépôt dans un nouveau répertoire privé avec umask 077 selon https://developers.cloudflare.com/d1/best-practices/import-export-data/. Conserver le fichier SQL en 0600 et son SHA-256 séparément, sans exposer de lien signé.

À la racine du dépôt, uniquement pour un export de confiance, exécuter python3 scripts/verify-candidate-restore.py "$EXPORT_SQL" "$SHA256_ATTENDU". Le vérificateur contrôle la somme, restaure dans une copie temporaire privée puis rouvre la copie en lecture seule. Il vérifie intégrité, FK, inventaire des objets, migrations et effectifs avant v4. Si les données évoluent, revoir la référence sans modifier la source. Le rapprochement B2 reste séparé.

Pour ANQA, vérifier le GET sur le reçu manuel avant toute création API. La signature du callback exige une commande API distincte.

## 13 décembre 2026 — Reprise v4 après qualification du code

Sur Vanessa, vérifier le HEAD du PR et les changements locaux avant toute écriture. Tests ciblés: node --test tests/candidate-workspace-auth.test.mjs tests/candidate-storage-mode.test.mjs tests/papi-shared.test.mjs (28/28 sur le patch). Lecture privée uniquement pour le produit intitulé Candidate media QA fixture (synthetic only), le compte UUID autorisé, qa.pdf (16 Mio maximum) ou qa.png (couverture, 5 Mio maximum), consentement valide, statut pending. Après upload vérifié, GET /api/products/{id}/media?downloadMediaId={mediaId}; comparer le SHA-256 avec le fichier synthétique local. Aucun accès de ce type sur v3, Papi ou Preview historique.

Avant Papi, exécuter scripts/verify-anqa-credentials.mjs via Agent Lea dans le terminal local déverrouillé avec mappings des deux entrées ANQA existantes (ne pas deviner leurs noms, ne pas réutiliser celles de Nanou Browser). La preuve GET historique ne crée aucune commande et ne prouve pas la signature du webhook. Si elle échoue, aucun POST fournisseur. Conserver le contrôle de callback signé et frais sur une commande API distincte. Ne pas activer les deux profils simultanément.

Préflight D1 distant: intégrité OK, 24 migrations, bookmark disponible. Ne pas confondre avec export/restauration. Préparer restauration sur copie isolée; ne jamais restaurer la base active en place. Aucune modification des ressources historiques ni activation scanner tant que les gates de gouvernance restent incomplets.

## 13 décembre 2026 — Rapprochement Papi et contrôle des couvertures

Exécuter node --test tests/candidate*.mjs tests/papi*.mjs. Vérifier le rejet sans consentement, du mauvais type, des fichiers de plus de 5 Mio et du doublon. Pour une commande API ANQA distincte, rapprocher la référence marchand de la commande, les frais boutique et le montant reçu. Contrôler que le rejeu ne duplique aucune écriture. Ne jamais associer le lien manuel ANQA-20261213-01 à une commande Candidate.

## 13 décembre 2026 — Qualification des API v4 hors production

Conserver la configuration v3 comme référence de retour. Ces profils API exigent les contrôles v3 et deux UUID v4 dédiés aux tests, CANDIDATE_QA_USER_ID et CANDIDATE_QA_PRODUCT_ID. Ne pas copier un vendeur ou un produit de la Preview historique. Les écrans de dépôt restent fermés.

- candidate-media-qa-v4 concerne un produit de test privé en attente détenu par le compte de test. Activer uniquement la reprise vérifiée et les couvertures en plus du socle v3. Créer avec protocol=verified-v1. Vérifier le manifeste, le consentement et le statut pending. Aucun accès scan, publication ou paiement.
- candidate-papi-sandbox-v4 concerne un acheteur de test et un produit synthétique distinct approuvé. Vérifier la boutique ANQA en Sandbox avant tout appel, isoler les secrets de cette boutique et conserver les routes média fermées. Contrôler le reçu, le callback et les écritures. Le statut local du checkout ne vaut pas reçu du prestataire.

Avant tout déploiement, vérifier la cible D1, les identifiants des fixtures, les bindings, le profil et le retour arrière. Ne pas ajouter les secrets Papi au profil v3. Relancer les tests candidate-storage-mode et candidate-workspace-auth puis la QA du Worker compilé.

## 13 décembre 2026 — Contrôle du consentement jusqu’à l’attestation

Exécuter les tests media-scan-claim, media-scan-claim.sqlite, media-scan-callback et marketplace-lifecycle.sqlite sur données synthétiques. Si le consentement est retiré, vérifier que le job ne reçoit aucun verdict, que l’inspection reste en attente et que la modération reste bloquée. Ne pas réactiver un consentement révoqué.

Les conditions GitHub Actions limitent les traitements sans lien avec le développement du logiciel (https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features). Réserver les runners hébergés aux fixtures de test en l’absence de justification contractuelle. Avant tout traitement opérationnel, documenter le processeur, le transfert, les durées et les garanties de suppression. Si les textes changent, recueillir une preuve individuelle correspondant aux nouvelles versions et empreintes.

## 13 décembre 2026 — Reprise des tests Papi

La boutique de test existe déjà. Ne pas réutiliser de clé d’un autre projet. Le contrat fournisseur candidate-papi-sandbox-v4 exige le code ANQA, MVOLA, l’origine exacte et une relecture Sandbox. Le middleware refuse toujours ce mode en l’absence de profil approuvé. Ne pas ajouter les secrets Papi au profil v3. Prévoir une qualification isolée avec données synthétiques, contrôle des routes et retour arrière avant activation.

Vérifier séparément la notification signée, les frais, le rejeu, les droits et les réversions. Une capture du checkout hébergé seul ne valide pas le parcours intégré. Pour le scanner, conserver la séparation entre préflight hors ligne, contrôle de portée B2 et traitement de fichiers autorisé.

## 13 décembre 2026 — reprise après activation v3

Le déploiement de référence est 0a1f5fa4-ecff-4f63-85f5-196c11dcb3f4, source 1678ec0. Les commits de documentation ne nécessitent pas de nouveau déploiement. Ne pas relancer l'installateur B2 sur v3. Vérifier le déploiement portant l'alias et ses bindings, pas uniquement la dernière entrée en file. Les credentials restent dans Pages Preview et sur le terminal autorisé. Ne pas réutiliser le token temporaire ni le recopier dans les journaux.

Conserver la séparation avec la Preview historique et le PDF privé. Avant tout accès applicatif aux objets, prévoir une phase distincte avec autorisation par propriétaire, contrôle des routes, tests de reprise, refus anonyme, limitation de taille, empreintes et nettoyage par version. Un GET 403 ne confirme jamais à lui seul une suppression. La connexion Google réelle après déploiement et la connexion marchand Papi restent à effectuer par le titulaire. Confirmer l'environnement Sandbox avant tout appel de test. Ne pas activer le scanner réel avant validation du processeur, de la conservation, des transferts et du consentement individuel.

---

## 13 décembre 2026 — préflight v2 confirmé, profil v3 préparé

Vérifier le SHA exact, CI et QA compilée. Après validation, contrôler à nouveau --check puis exécuter une seule fois --apply depuis le terminal autorisé. Relire Pages Preview, types secret_text B2 et Turnstile, D1 et production inchangées avant le déploiement manuel de la branche Candidate. Si résultat incertain, relire sans répéter le PATCH. Après déploiement contrôler alias, SHA, health, config, identité et refus des routes fermées. Le témoin v2 de restauration est conservé séparément. Ne pas appliquer le profil v2 seul sur des bindings v3.

## 13 décembre 2026 — reprise Candidate après contrôle runtime

1. Vérifier le nouveau SHA et la CI. Ne pas confondre les entrées Pages queued/idle avec la version portant l'alias (7ff72a55 lors du contrôle). Conserver le profil actif v2.
2. Vanessa, terminal protégé uniquement. Fournir localement le token Pages Edit du seul compte, durée 24 h, et les variables B2 existantes. Agent Lea exige une entrée et un déverrouillage local. Relancer --check (dernier résultat CLOUDFLARE_CREDENTIALS_UNAVAILABLE). Un GET réussi ne prouve pas le droit d'écriture. Vérifier séparément les droits et la durée.
3. Après revue et CI, promouvoir le profil v3, adapter le test qui prend actuellement le profil actif comme témoin négatif v2, puis appliquer et relire avant déploiement Preview contrôlé. Ne jamais relancer aveuglément un PATCH incertain. V3 qualifie les bindings uniquement. Prévoir une phase séparée pour les routes média, le multipart et les couvertures, avec RBAC et tests synthétiques.
4. Les tests de récupération SQLite sont locaux. Exiger une restauration isolée avant lancement. Papi marchand sandbox et gouvernance du scanner restent indépendants. Ne transférer aucun PDF privé.

---

## Reprise prioritaire — installation B2 Candidate v3

La cle dediee existe et le verificateur officiel a confirme sa portee reelle, sans objet accede. Checkout exact c4f716c8: 24/24 tests; nouvel installateur securise 8/8. Preflight reel: CLOUDFLARE_CREDENTIALS_UNAVAILABLE sur Vanessa. Ne pas recreer la cle. Utiliser une authentification Cloudflare autorisee localement, --check puis profil v3 approuve et --apply; conserver le mode deploye v2 jusqu'a la release controlee. Aucun secret en chat/Git/CI. Papi marchand et gouvernance scanner restent independants. Google inscription D1 deja validee. [Details](docs/CANDIDATE_STORAGE_QUALIFICATION_FR.md).

---

## Reprise prioritaire — feedback login v2 livré

[Preuves](docs/CANDIDATE_STORAGE_QUALIFICATION_FR.md). Source 7ff72a5, CI 7/7, 564/564, auth bundle 4/4, Worker 24/24, artifact 16618171809, Preview 35dd62ee success et smoke 14/14. D1 toujours 0 membre hors système après déclaration login; feedback persistant publié, opérateur doit vérifier CONNECTÉ sur alias exact. B2 candidate privée 0 clé, scope verifier/v3 préparés non activés. Canal secret et scope réel avant v3; aucun upload lourd, scan, paiement ou production. Anciennes ressources intactes.

---

## Reprise prioritaire — feedback login et qualification stockage

[Preuves](docs/CANDIDATE_STORAGE_QUALIFICATION_FR.md). D1 candidate toujours uniquement système après déclaration de login; Opera candidate NON CONNECTÉ. Diagnostic UI persistant ajouté; ne pas fabriquer compte/role. B2 candidate privée, 0 clé, token Cloudflare local absent, vérificateur scope et mode v3 préparés non actifs; profil reste v2. 67/67 ciblés, CI à relire. Déployer correction UI v2 uniquement après CI; installer future clé par canal sécurisé et vérifier scope avant v3. Aucun accès objet, upload lourd, scan, paiement ou production.

---

## Reprise prioritaire — OAuth v2 livrée, login réel à vérifier

[Preuves](docs/CANDIDATE_OAUTH_ACTIVATION_FR.md). Ne pas recréer OAuth/Turnstile/Pages/D1/B2. 972c8ea CI 7/7, 551/551, auth bundle 3/3, Worker 24/24, artifact 16617650390; déploiement Preview be6b3056 success, smoke 20/20. Config v2 et workspace activés; utilisateur doit effectuer login Google/challenge sur alias exact, vérifier compte sans attribution de rôle ou achat artificiel. B2 phase médias et canal sécurisé, scanner gouvernance, Papi sandbox restent indépendants. Autos fermés, ancien stable/production inchangés. Aucun upload lourd ni paiement réel.

---

## Reprise prioritaire — OAuth fourni, release v2 à vérifier

[Preuves](docs/CANDIDATE_OAUTH_ACTIVATION_FR.md). JSON utilisateur client Web dédié et origine exacte vérifiés sans secret. Profil v2 préparé, 79/79 + 28/28 locaux. QA fa5bbac 48974414437 failure readiness (reload et modules npm/SQL), harness corrigé à vérifier, auth bundle test ajouté. Relire CI; si vert, alignement config candidate seule, secret Turnstile préservé, déploiement Preview exact et smoke puis login utilisateur. Pas de recréation D1/B2, upload lourd, scan/paiement/production.

---

## Reprise prioritaire — OAuth opérateur et transport B2 durci

[Preuves](docs/CANDIDATE_B2_TRANSPORT_FR.md). 65f0161 CI 7/7, 544/544, Worker 24/24, artifact 16614233221. Google projet academie-numerique-2026 identifié; actions Clients explicitement bloquées, ne pas contourner. Client Web dédié/origine exacte et ID public à obtenir par opérateur. B2 candidate privée existante 0 clé, transport durci et health exact, 101/101 puis 27/27 ciblés. Relire nouveau CI. Ne pas recréer ressources, installer B2 en v1/v2, exposer secrets, scanner/payer/upload lourd ou déployer production.

---

## Reprise prioritaire — auth candidate et Turnstile déjà installé

[Preuves](docs/CANDIDATE_AUTHENTICATION_FR.md). NE PAS recréer widget Pages/D1/B2. Turnstile candidate créé et secret installé dans configuration Preview; déploiement v1 actuel intact. Nouveau mode v2 non activé, 72/72 ciblés. Google Console Opera inaccessible (timeouts); client Web dédié et origine exacte à vérifier, ID public uniquement. Ne pas redéployer profil v1 avec credentials. Après validation Google, préparer profil v2 exact et CI, smoke puis login utilisateur. B2/scan/Papi restent fermés, pas d'upload lourd/production.

---

## Reprise prioritaire — candidate isolée lecture seule livrée

[Preuves](docs/DEDICATED_CANDIDATE_HOSTING_FR.md). NE PAS recréer le projet Pages candidate/D1/B2. Source bf68867, CI 6/6, 541/541, Worker 24/24, artifact 16613901598; deployment Preview 35aa692a success, alias exact, smoke 13/13. Ancien stable/production/D1 inchangés. Auth et stockage non configurés: préparer OAuth origine exacte, Turnstile dédiée et garde workspace authentifiée, puis clé B2 via canal sécurisé. Autos désactivés; aucun scan réel, paiement ou upload lourd.

---

## Reprise prioritaire — hébergement candidate dédié

Voir [preuves](docs/DEDICATED_CANDIDATE_HOSTING_FR.md). Nouveau projet Pages academie-numerique-candidate existe, même repo, Preview DB candidate 24 migrations, autos désactivés. NE PAS recréer. Profil lecture seule anonyme, staging exact Git, 27/27 ciblés. Relire CI/staging, déployer une seule Preview autorisée, vérifier bindings/alias et requêtes légères; auth et B2 restent désactivés, anciennes ressources intactes. Pas de scan, paiement, upload lourd ou production.

---

## Reprise prioritaire — garde et liaison candidate

Voir [contrat](docs/CANDIDATE_WORKSPACE_MODE_FR.md). Ressources D1/B2 déjà créées, NE PAS recréer. Wrangler Android en cache incompatible workerd; GitHub auth OK, aucun token Cloudflare; permission_groups compte 403. Ne pas réessayer à l'identique ni extraire secrets. Profil inactif et middleware mode texte strict, 34/34 ciblés. Relire CI. Pages Preview partagé, anciennes clés/services présents; aucune bascule avant isolation/installation sécurisée. Aucune suppression des secrets, upload lourd, scan réel, paiement, production.

---

## Reprise prioritaire — ressources candidate existantes

Voir [preuves](docs/CANDIDATE_RESOURCE_PROVISIONING_FR.md). Autorisation reçue, e53c2ca CI 6/6, artifact 16612945905. NE PAS recréer D1 candidate d2f844d4-d5dd-46d0-a985-d0d31efeeb13 ni bucket privé academie-numerique-candidate-20261212; schéma distant candidate 24/24 et FK PASS, ressources historiques intactes. Liaison runtime/credentials encore à faire: config actuelle historique, aucun canal sécurisé B2->Pages établi sur Vanessa, pas de clé candidate créée. Préparer configuration et origines strictes, installation sécurisée des secrets, preuve d'isolement effective; aucune copie de données privées, activation scan/paiement, déploiement production ou upload lourd.

---

## Reprise prioritaire — package backend et isolation des ressources

Voir [preuve et architecture proposée](docs/BACKEND_RELEASE_AND_ISOLATION_FR.md). CI b922e5e 5/5; partage D1 des trois deployments confirmé, une base dans le compte. Nouveau workflow de revue (sans déploiement) et 10/10 tests ciblés. Relire le nouveau CI et archive. Isolation D1/B2 et jobs à préparer sans créer de service ni modifier permissions sans autorisation; scanner/Papi origines spécifiques, migrations et gates opérationnels inchangés. Ne pas promouvoir par l'ancien workflow UI-only, ne pas supprimer les anciens deployments ni uploader de fichiers lourds.

---

## Reprise prioritaire — récupération et activation D1 vendeur

Voir PROJECT_STATUS et [procédure](docs/SELLER_D1_UPGRADE_AND_RECOVERY_FR.md). Candidat e3f4ccf : CI 7/7, suite 525/525, Worker 24/24. Répétition SQLite 0020→0024 et restauration exacte PASS. D1 distante non migrée, bookmark disponible. BLOCKED sur preuve d'isolement/alignement des anciens écrivains et autorisation; l'alias stable et l'ancien candidat restent accessibles. Ne pas confondre sauvegarde locale et Time Travel distant, ni restaurer D1 sans traiter les opérations B2/financières après bookmark. Pas de test lourd, mutation, merge ou déploiement manuel. Continuer les travaux indépendants sur fixtures, scanner gouvernance et Papi sandbox selon leurs gates.

---

## Reprise prioritaire — espace vendeur et QA compilée

Voir PROJECT_STATUS et [preuves](docs/SELLER_WORKSPACE_AND_CANDIDATE_QA_FR.md). 37/37 tests ciblés, 24 migrations/invariants/build PASS; QA compilée candidate distincte du workflow UI-only, verdict CI à relire. D1 Preview en lecture seule: schéma 0021–0024 absent, catalogue approuvé vide. Pas de migration/flag distant ni promotion. Aligner écrivains, sauvegarde/restauration, activation autorisée et gates scanner/Papi. Pas d'upload lourd, scan réel ni service payant.

---

## Reprise prioritaire — lot vendeur planned-v1

Consulter PROJECT_STATUS et [contrat](docs/SELLER_SUBMISSION_PLAN_FR.md). Suite 515/515 locale, 23 migrations/invariants/build PASS. Lot immuable enregistré avant transfert, identité des octets liée à la première admission, refus publication partielle et réallocation non réconciliée. Pas de migration/flag distant. Ne pas promouvoir via la procédure UI-only. [Qualification grands fichiers](docs/LARGE_FILE_SCANNER_QUALIFICATION_FR.md): capacité ClamAV toujours bloquante; aucun achat/activation de provider. Continuer brouillons avant soumission, notifications et QA Worker compilé; préserver gates et budget. Smoke stable curl 6/6; Python 403 non diagnostiqué, ne pas modifier WAF.

---

## Reprise prioritaire — couverture et capacité des contenus

Voir [preuves et limites](docs/PRODUCT_COVER_AND_UPLOAD_CAPACITY_FR.md). Couverture facultative distincte du contenu vendu, correction MIME EPUB/MOBI; suite locale 510/510, 22 migrations/invariants/build PASS. Migrations 0021/0022 et flags non activés à distance; aligner tous les écrivains, vérifier Worker compilé et QA avant activation. Demande de suppression plafond de taille enregistrée; BLOCKED sur capacité de scan complet au-delà de 2 Gio, ne pas supprimer les gates ou marquer clean des blocs séparés. Poursuivre qualification scanner et chantiers vendeurs indépendants; aucune répétition ClamAV lourd/SSH sans diagnostic, aucun paiement ou déploiement réel.

---

## Reprise prioritaire — multipart verified-v1

Voir [preuves et contrat](docs/VERIFIED_MULTIPART_RESUME_FR.md) et PROJECT_STATUS. Tests locaux 504/504, 21 migrations/invariants/build PASS. Migration 0021 et flag non activés. Le probe de colonne ne certifie pas la migration; tous les écrivains D1/B2 doivent être alignés avant ouverture, pas de promotion UI-only. Suite indépendante: persistance du lot de fichiers non commencés et ajout contrôlé au dépôt partiellement rempli, notifications vendeur. Ne pas répéter ClamAV lourd/SSH sans diagnostic. Pas de scan réel/paiement/production.

---

## Reprise prioritaire — correctif FIN-02

Consulter [preuves Papi](docs/PAPI_REVERSAL_QA_FR.md) et le checkpoint en tête de PROJECT_STATUS. Régression après refund/chargeback reproduite puis 22/22 tests ciblés locaux et 494/494 en suite générale; migrations/invariants/build PASS. Remise préautorisée en SQLite: comptabilisation et réversion validées, mais pas de politique promotionnelle ni de checkout fournisseur réel. Ne pas réexécuter le test lourd ClamAV ou SSH sans diagnostic nouveau. Poursuivre les chantiers indépendants, notamment reprise vendeur persistante avec identité des octets et réconciliation, puis revue Worker compilé avant promotion stable distincte. Aucune activation de paiement, scanner, retrait ou publication réelle.

---

## Reprise prioritaire — parcours vendeur résilient

Source applicative candidate `25e3fe08555f04706b7f457798d5c619e52081bd`. [Linux CI 48949505199](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48949505199) : **490/490**, 0 échec/skipped, migrations/invariants financiers, syntaxe et build success. [Browser QA 48949505229](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48949505229) : **9/9** largeurs, 320–2560 px, trois thèmes, espaces membre/vendeur, six scènes et rotation réelle, captures synthétiques artifact 16606012813. [Preview candidate](https://47b539b0.academie-numerique-preview.pages.dev/) deployment 47b539b0-5477-4341-a927-47ff943dc785, commit exact, deploy success relu par API Cloudflare. Smoke GET via Desktop Commander autorisé : **8/8**, accueil Mes dépôts, app.js v4/clientMediaId, health/config/catalogue 200, me/seller-deposits/moderation protégés 401. Vérification HTTP publique uniquement, aucun login ni dépôt réel.

Consulter le checkpoint en tête de [PROJECT_STATUS.md](PROJECT_STATUS.md) et [preuves vendeur](docs/SELLER_DEPOSITS_FR.md). Ne pas répéter les tests déjà réussis sans changement ou nouveau diagnostic. La reprise inter-appareil ou après fermeture avec des blocs déjà transférés reste ouverte : vérifier identité des octets et références côté serveur avant une reprise, sans assimiler nom/taille à une empreinte. Si l'identifiant B2 initial n'a jamais été reçu, réconciliation nécessaire. Pas de nouvel essai lourd ClamAV Android. Scanner synthétique GitHub Actions déjà validé; SEC-01/03 gouvernance et consentement réel inchangés. Papi réel sandbox, remises/réconciliation fournisseur, multi-devises/external signing, conformité retraits, notifications durables, statistiques vendeur et lancement restent à traiter selon leurs gates. CS-04 SSH existant bloqué au dernier contrôle; pas de nouvelle tentative SSH sans preuve nouvelle. Continuer les chantiers indépendants sur fixtures. Stable non promu, main inchangée, pas de production, de traitement réel du média pilote ni de paiement live.

---

## Reprise prioritaire — intégration et correctif retrait

Consulter le checkpoint en tête de [PROJECT_STATUS.md](PROJECT_STATUS.md) : source 6e0fb9b192d328e02d35dda8774142bb7408d16e, Linux 483/483; [preuves marketplace/finance/scanner](docs/MARKETPLACE_LIFECYCLE_QA_FR.md). Le seul changement runtime de cette session concerne l'audit atomique de revue retrait. Preview candidate vérifiée, stable conservée. Codespace unique Shutdown; pas de répétition SSH/rebuild sans diagnostic nouveau. Scanner réel non autorisé, travaux indépendants validés sur fixtures.

---

## Checkpoint prioritaire — Preview stable livrée, 12 décembre 2026, 08:20 Madagascar

- **[Preview stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev/)** : deployment `e14967a3-055e-4979-b509-a64b4a2c67bf`, source applicative `0aaad13d622370d520158bbfcec53625a5c44743`, branche de déploiement Preview `scan-mainline-preview`, étape deploy success à 08:20:47 Madagascar. Main et le ref Git stable historique ne sont pas déplacés. Production `da1f1528-f708-46ba-a963-1b88ab4c613f` inchangée, production_auto=false.
- Smoke stable exécuté via Desktop Commander : **24/24**. 18 assets publics conformes aux sources (HTML après retrait de l'unique enveloppe Analytics injectée de 214 octets), six WebP hashes/MIME conformes; health D1/B2/Turnstile configured, catalogue public 200 vide, membre/wallet/Admin anonymes 401, paiements disabled. Le manifeste 18 assets et les bindings retournés correspondent au déploiement Preview automatique vérifié. Pas de nouveau login réel.
- La cause de non-reproductibilité (un commentaire de chemin temporaire Wrangler) est traitée; la comparaison canonique reste identique sur trois builds. Le Worker brut réellement livré est un **nouveau rebuild validé**, SHA256 8e8a2de525663da3a6f0335853662c6dc9ed979927d1b5a63cb5c74d13045691, 332849 octets. L'ancien fichier historique de 357911 octets n'a pas été retrouvé; aucune prétention d'identité binaire historique. Revue fondée sur diff source complet, égalité canonique, bindings et nouveaux tests runtime. [Linux CI 48935277725](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48935277725) 482/482; [Release QA 48935277727](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48935277727) : 19/19 fichiers statiques, **17/17 requêtes Worker compilé / D1 local avec toutes les migrations**, artifact 16599877702. Tests exclusivement synthétiques, aucune mutation de données réelles.
- Browser QA 48934266088 : 9/9 largeurs, les six scènes réellement décodées à 390 et 1366 px, boucles et rotation réelle 8 s après reprise, artifact 16599895690. [Smoke navigateur stable 48935870304](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48935870304) completed/success sur b2acc56f0d5bf3cc48db80587f017c626ee7b833 : 6/6 scènes à 390 et 1366 px, boucles, fermeture, rotation réelle, deux captures scène 06 (artifact 16600021004). GET/HEAD exclusivement, tiers bloqués, sans login ni mutation. Linux CI 48935870259 success. Pas de test Google réel, Safari/Firefox ou téléphone physique.
- Codespaces : instance unique, budget 0 USD/Usage blocked précédemment confirmé, devcontainer SSH validé en CI. Rebuild ordinaire demandé avec metadata clean; Available ensuite, mais SSH réel a encore échoué `failed to start SSH server`. Logs de création indisponibles; la configuration du worktree réellement utilisée reste à vérifier. Stop ciblé exécuté et état Shutdown relu. Pas de deuxième instance ni de nouvelle relance à l'identique. [Runbook Codespaces](docs/CODESPACES_RUNBOOK_FR.md) : reprendre via terminal VS Code Web, inspecter worktree, fetch/switch détaché uniquement si clean, vérifier Dockerfile et rebuild; ne pas écraser les changements.
- Scanner : GitHub Actions clean/EICAR déjà validé (48780839319 attempt 2), aucun retour à Android lourd. Gates contractuels et protection des données/consentement toujours requis pour traitement réel; aucun transfert de média vendeur, scan réel ou publication. Continuer les intégrations marketplace/finance synthétiques. [Plan directeur](docs/PLAN_DIRECTEUR_FR.md) · [Runbook release](docs/PREVIEW_RELEASE_RUNBOOK_FR.md). Aucune modification de paiement, retrait, Production, secrets ou RBAC.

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

## Reprise prioritaire — 12 décembre 2026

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

## État prioritaire — noir absolu, orange-or chromé et mini-switch, 11 décembre 2026

Code applicatif **`c93f00b289b223d4d4b8c38d77fca5261e6b0181`**, branche `fix/ops-agent-current-preview-origin-20261210`, PR #170 draft/non fusionnée. Fond sombre `#000000`, cartes `#080808`, accent `#FFB323` chromé ; switch soleil/lune de 42 × 22 px dans une cible de 44 × 44 px. Automatique reste accessible par Espaces → Apparence. Aucun nouveau changement de logique runtime pendant cette continuation.

**[Linux CI 48853202545](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202545) : 466/466 tests ; [Browser QA 48853202562](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202562) : 9/9 largeurs Chromium**, 320/360/390/430/768/1024/1366/1920/2560 px, contrastes ciblés ≥ 4,5:1. Les 20 captures de l'artifact 16558328054 sont synthétiques, sans requête externe ni mutation réelle. Safari/Firefox/téléphone physique et audit WCAG complet non couverts.

**[Preview stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev/)** : déploiement `07f5d751-7969-4bbf-8e5d-f4b3ffc2080e`, source c93f00b2, étape deploy success à **22:24:08 Madagascar** ; alias stable confirmé par Cloudflare. **Smoke HTTP à 22:26:57 Madagascar : 9/9 statuts attendus**, health `ok:true`, D1/B2/Turnstile configurés, dispatch `github-actions-queue`, paiements disabled, catalogue vide ; endpoints membre/Admin sans authentification HTTP 401. Quatre assets CSS/JS/manifest identiques aux SHA256 source ; le HTML n'est pas déclaré identique octet pour octet. **Revue publique vérifiée** : noir réel, chrome, dimensions du switch, bascule clavier, focus visible, Auto via Apparence et Escape ; viewport 1363 px sans débordement. [Capture sombre](docs/ui-chrome-20261211/accueil-sombre-stable.jpg) · [capture claire](docs/ui-chrome-20261211/accueil-clair-stable.jpg). Aucun nouveau blocker de livraison CSS. 49 backend/config et bundle Worker conservés identiques. Main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` inchangée, Production automatique désactivée ; aucun merge, paiement, secret ou nouveau login réel.

[Checkpoint complet et preuves](PROJECT_STATUS.md) · [Runbook UI](docs/ADAPTIVE_UI_RUNBOOK_FR.md). Les anciens états UI et blockers ci-dessous sont historiques ; les deux runs actuels réussis ne justifient aucune relance ni réouverture d'un problème billing résolu.

[Rapport technique et mesures](docs/ui-chrome-20261211/verification.json).

---

## État prioritaire — UI adaptative appliquée le 11 décembre 2026

Code `f70b267f68fdbb779af1128f2dc0618cf3429225` appliqué au [Preview stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev/) : déploiement `f3668679-f0b0-447a-9f65-5eb14ca54353`, deploy success à 19:41:55 Madagascar. Health à 19:43:01 : D1/B2/Turnstile configured, paiements disabled, scanner dispatch GitHub Actions.

Thèmes auto/clair/sombre, launcher étendu, profil, navigation mobile, filtres sur contenus chargés, fiche produit et progression des transferts. CI exacte : **466/466 tests** et **9/9 largeurs Chromium** avec fixtures isolées. Pas de nouveau login réel ni transfert privé pendant ce chantier UI. [Runbook UI](docs/ADAPTIVE_UI_RUNBOOK_FR.md), [checkpoint et preuves](PROJECT_STATUS.md).

La branche source reste `fix/ops-agent-current-preview-origin-20261210`, PR#170 draft/non fusionnée; main fbc4f4c inchangée. Les anciens blockers Google/Turnstile/billing dans l’historique ci-dessous sont supersédés par PROJECT_STATUS, pas des résultats courants. Scanner sur GitHub Actions; ne pas relancer le scanner lourd Termux. Catalogue public encore vide, gates de scan privé et paiements inchangés.

---

## Reprise prioritaire — GitHub public, 11 décembre 2026, après 16:28 Madagascar

- Décision utilisateur appliquée: dépôt **public**, confirmé API et accès anonyme 200 à 16:27:48. Ne pas redemander la visibilité ni proposer un abonnement pour résoudre le refus précédent.
- **Scanner de test sur GitHub Actions, pas sur Termux.** Le vrai clean/EICAR ClamAV 1.5.5 / base 28208 a réussi à 16:28:33, [run 48780839319](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48780839319), tentative 2, job150008252347, neuf étapes SUCCESS. Source9d81c2ed...; workflow/selftest/lib comparés identiques à25715f2.... Une seule relance, aucun média réel/B2/callback.
- Utiliser [docs/GITHUB_SCANNER_RUNBOOK_FR.md](docs/GITHUB_SCANNER_RUNBOOK_FR.md). Conserver les anciens diagnostics Termux comme historique uniquement; pas de nouveau scan lourd ni d'activation de daemon local. Le manque de RAM du téléphone n'est plus un blocker de cette voie.
- Google: demande de login sécurisée ChatGPT présentée/soumise, puis erreur de site « Something went wrong ». Ne pas réessayer automatiquement ce même échec. Reprise humaine sur l'onglet Google existant; après login, ne pas recharger l'app et vérifier les sections Admin au moyen de la navigation UI. Tests source Auth/Admin49/49PASS, aucune preuve E2E authentifiée nouvelle.
- Les gates de scan réel restent false/draft; succès synthétique distinct de la revue de processeur et du consentement. Main/Production et médias réels inchangés. Les preuves historiques ci-dessous restent valables à leurs dates, mais les anciens refus CI et budgets téléphone ne doivent pas être réintroduits comme blockers actuels sans preuve nouvelle.

## Reprise prioritaire — 11 décembre 2026, PR #170

Ce checkpoint prévaut sur les états historiques ci-dessous. Application déployée `87365b30b12c801cfbc0d7c076d6b6f69339180f`, branche `fix/ops-agent-current-preview-origin-20261210`, PR draft/non fusionnée; main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` inchangée. Autorisations techniques données; identité publique fournie: [responsable identifié dans la notice dédiée], [contact conservé dans la notice dédiée], [adresse du responsable conservée dans la notice dédiée]. Ne pas redemander ces faits ni les credentials résolus.

- **Runtime final:** Pages `6836934e-182b-4658-8de9-5c90aa2e473c`, SUCCESS **15:49:55 Madagascar**, [alias stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev). À **15:51:57**, readiness authentifiée **200 JSON, 25 checks / 13 blockers / ready=false**, quatre B2 vrais, versions **draft-2** exactes, contrôle par fichier true, scanner false. App.js 200/94051 octets, blob `9f7b8d000e36373f5d1a80f4eee244dbaa5a295b`; deux GET HTTP + un GET GitHub, zéro mutation, rapport `final-v6-6836934e.json` relu.
- **Versions/config:** notice et consentement draft-2 contiennent les coordonnées fournies; UI/serveur/Wrangler alignés et testés. Manifest format numérique reste 1, records draft/pending. Les seize variables Preview sont versionnées dans `env.preview.vars`; les huit faits ajoutés sont relus dans le déploiement. Suivre la [source de vérité Wrangler](https://developers.cloudflare.com/pages/functions/wrangler-configuration/), garder les secrets chiffrés hors source. Le V5 **15:37:12** était réellement **draft-1**, 25/13: conserver cette preuve historique; ne pas réutiliser les anciens 19/21 blockers comme résultat courant.
- **Validation:** suite locale intégrée **450/450 PASS**, préflight **20/20**, build applicatif PASS. Derniers fichiers préflight/docs n'altèrent aucun des 60 fichiers runtime vérifiés; pas de redéploiement Pages pour ce correctif local. Schéma D1 déjà compatible, aucune migration/donnée réelle à modifier.
- **CI actuelle:** run [48785852949](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48785852949), check `149985898656`, annotation relue sur head applicatif actuel: refus avant toute step pour paiements du compte ou limite de dépenses. Cause précise non distinguée, API d'usage HTTP 404. Pas de rerun identique ni modification de facturation; aucun verdict ClamAV Linux nouveau.
- **Worker résolu:** `academie-numerique-ops-agent-preview`, déploiement `c416c00d855b4125a7165860bd0955e5`, code relu exact, origine canonical stricte. Namespace SQLite `12c3d644d45141d88ef589d8fb68a5d7`/migration v1 et settings conservés; workers.dev/Preview URLs false, cron/domaine custom zéro. Aucun nouveau Worker/namespace nécessaire; E2E Admin reste distinct.
- **Accès/B2 résolus:** status secret Cloudflare Preview/GitHub aligné; runner/callback/uploader restreint configurés. Scope scanner réel vérifié **15:15:18 Madagascar**: readFiles seul, bucket `academie-numerique-private`, préfixe `products/`; variables GitHub conformes. Ne pas refaire/créer ces clés. Dernière queue agrégée lue sur V4: six compteurs zéro, lecture historique distincte du GET readiness V6.
- **Préflight local prêt et diagnostiqué:** script `scripts/private-media-scan-local-preflight.mjs`, [runbook dédié](docs/LOCAL_SCANNER_RUNBOOK_FR.md), blob testé `2f7a54a108bed0372633472dbd4e929b81446a50`. Le faux rejet Android a été corrigé; vrai diagnostic final **15:55:33**: Android / Node 26.4.0 accepté, 22,134 s, exit 1 attendu, stderr vide, ClamAV 1.5.5 / DB 28208 fraîche, FFprobe 8.1.2, permissions/cleanup vérifiés, zéro canary restant. Rapport mode 0600 `local-preflight-android-fix-report.json` relu. MemAvailable ~870 MiB, SwapFree ~19,75 MiB, temporaire ~5,07 GiB: budgets conservateurs **du projet** de 4 GiB / 6 GiB non satisfaits. Neuf blockers locaux, `engineVerdict=unverified`, `scannerReady=false`. Aucun réseau/secret/B2/claim/scan; pas de polling/daemon/run-once ni nouvel essai lourd. Ne pas déclarer le téléphone scanner opérationnel ni OOM; les anciennes mesures ~838 MiB / ~465 MiB sont historiques.
- **Google/Admin:** dernière lecture NON CONNECTÉ, bouton Google normal; handoff humain initial préservé. Login humain puis session serveur/Admin à vérifier sans demander/saisir password ou OTP. Garder Turnstile et RBAC.
- **Récurrence inactive:** `.github/workflows/operations-agent.yml` et `scripts/operations-agent.mjs` absents de main. Aucun cron GitHub opérationnel revendiqué; intégration distincte et prérequis nécessaires.
- **Chemins sécurisés, noms uniquement:** Termux `~/.config/academie-numerique/`: `b2-preview-uploader.env` (uploader restreint), `b2-readonly-scan.env` (scanner vérifié), `scanner-shared-secrets.env` (runner/callback), `media-scan-status-secret` (status aligné). L'ancien `b2-preview.env` est non restreint; ne pas l'utiliser ni afficher de valeurs. Le préflight local ne charge aucun de ces fichiers.
- Conserver scanner false et records draft/pending; finaliser rétention/base juridique/procédures des droits/retrait et revue du processeur. Contrôle technique par fichier déjà `true`; ce fait ne remplace aucune validation documentaire. Scans GitHub limités aux fixtures synthétiques. Aucun média réel, claim/callback, merge, Production, paiement, wallet, retrait ou suppression. Voir [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Scanner checkpoint — 10 décembre 2026, Preview HTTP re-testé

- Preview scanner : `https://scan-mainline-preview.academie-numerique-preview.pages.dev`, deployment `d800c56c-06f3-49ae-ab94-60af8111828e`, commit `c285b7765018935ad6220ce13f359746392c1c5e`, Deploy SUCCESS.
- HTTP GET fraîchement relancés via Opera : `/api/health` 200; `/api/config` 200; `/api/products` 200 (`items=[]`); `/api/admin/moderation` sans token 401. Résultat attendu : **4/4 PASS**. Cela ne prouve ni un scan réel ni l'E2E Admin authentifié.
- Les six fichiers scanner comparés entre ce commit Preview et le code HEAD main `d06b90b...` ont des blob SHAs identiques. La branche Preview est toutefois divergente au niveau Git (16 ahead / 5 behind); ne pas déclarer les arbres entiers identiques.
- Cloudflare Preview contient les noms runner/callback en `secret_text`; ne jamais lire les valeurs.
- La fonction B2 exige exactement `capabilities=["readFiles"]`, `buckets=[{name:"academie-numerique-private"}]` et `namePrefix="products/"`. B2 v4 expose ces champs sous `apiInfo.storageApi.allowed`. Vérifier la réponse d'autorisation; ne pas présumer qu'un preset UI « Read Only » fournit uniquement `readFiles`.
- Clé B2 dédiée non confirmée/créée; les cinq GitHub Actions secrets et la variable `PRIVATE_MEDIA_SCAN_ENABLED` restent non vérifiés. Le connecteur GitHub n'expose pas les endpoints Secrets/Variables; le navigateur Opera n'a pas fourni d'arbre Settings exploitable. Backblaze est actuellement à l'écran Sign In.
- PR #169 était un audit temporaire; aucun run Actions n'a été déclenché, PR fermée sans merge, aucun changement main.
- Notice/terms, consentement vendeur traçable, revue du sous-traitant GitHub Actions et validation juridique/owner ne sont pas prouvés. **Ne transférer aucun média privé** et ne pas activer `PRIVATE_MEDIA_SCAN_ENABLED` avant ces gates.
- Aucun job créé, aucun objet B2 lu, aucun média privé transféré, aucun scan réel/callback, aucune écriture D1 distante.

### Procédure après authentification humaine

1. Le propriétaire se connecte lui-même à Backblaze dans Opera; ne jamais transmettre de mot de passe ou de clé dans le chat.
2. Créer une Application Key scanner séparée, bucket unique `academie-numerique-private`, préfixe `products/`, capability exacte `readFiles` uniquement. Si le formulaire UI ne permet pas de choisir les capabilities individuellement, créer la clé via B2 Native API v4 `b2_create_key` avec un compte autorisé `writeKeys`; ne jamais utiliser cette clé de gestion pour scanner/télécharger.
3. Enregistrer directement dans GitHub Actions Secrets : `MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET`, `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, `B2_READONLY_BUCKET_NAME=academie-numerique-private`. Les deux premiers doivent correspondre aux secrets Cloudflare Preview; aucune valeur dans le chat.
4. Vérifier la présence des noms/variables et exécuter uniquement l'appel `b2_authorize_account` de validation de scope (pas de listing ni téléchargement) avant tout scan.
5. Obtenir la revue privacy/processor, la notice/terms et le consentement vendeur explicite/traçable; puis seulement décider séparément si le scanner Preview peut être activé. Garder Production et paiements désactivés.

---

## État vérifié — 10 décembre 2026, après merge PR #167 et #168

> Ce checkpoint supersède les anciens états Git/CI ci-dessous lorsqu'ils divergent. Il ne modifie pas les anciennes preuves Preview/Production ni les gates humains.

### Git et intégration
- Branche par défaut: `main`; code HEAD avant les mises à jour documentaires: `d06b90b06f3851f2e2f3d51f3425f992ef9b18ab`. Les commits de cette session qui suivent sont documentaires uniquement.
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

## Checkpoint courant — 10 décembre 2026, 08:14 UTC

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

## Checkpoint courant — 10 décembre 2026, 08:12 UTC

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

## Checkpoint courant — 10 décembre 2026, 08:07 UTC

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

# PARALLEL_ORCHESTRATION_RUNBOOK — Académie Numérique

**Mis à jour le 10 décembre 2026.** Ce document est le runbook opérationnel du dépôt; il ne remplace ni `PROJECT_STATUS.md` (état vérifié) ni les contrats de sécurité du code.

## Checkpoint vérifié — scanner GitHub Actions, 10 décembre 2026, 08:01 UTC

- Main demeure au SHA `a9c68a2b68b5a4a496521a391a5f84148ff53881`. Branche dédiée `feat/github-actions-private-media-scan-20261210`, HEAD `da937b712e799cfd8f9a6b16ff407e33cf975a67`, 66 commits ahead et 0 behind; PR #142 OPEN/Draft, mergeable, non fusionnée.
- GitHub Actions Linux CI #1891 push et #1892 pull_request, SHA `da937b712e799cfd8f9a6b16ff407e33cf975a67`: **336/336 tests PASS**, 0 fail pour les deux; vérification SQLite migration/financial reversal invariants, syntax-check routes/runner et build SUCCESS.
- Cloudflare Pages Preview deployment `55b56bc9-f19b-48fe-b3dc-6e2af33c08ce`, URL `https://55b56bc9.academie-numerique-preview.pages.dev`, commit `da937b7...`, cinq étapes `deploy/success`; aucun smoke HTTP authentifié, E2E Google/Turnstile ni scan réel effectué.
- Scanner queue code livré dans la branche, mais non activé: repository variable `PRIVATE_MEDIA_SCAN_ENABLED` et Actions secrets nécessaires non confirmés configurés. Ne pas activer cron/scan tant que configuration owner et privacy gate ne sont pas terminés.
- Aucun média privé transféré, aucun objet B2 lu, aucune attestation créée, aucune donnée D1 écrite par cette intégration. PR #142 OPEN/Draft, mergeable, non fusionnée; PR #140/#141 et PR #5 inchangées. Aucun merge, Production deploy, paiement, wallet movement ou payout.

## Correction critique — déploiement Production-labelled existant (9 décembre 2026, 18:36 UTC)

- Cloudflare Pages canonical deployment `da1f1528-f708-46ba-a963-1b88ab4c613f`, URL `https://da1f1528.academie-numerique-preview.pages.dev`, `environment=production`, créé ad_hoc le 8 décembre à 05:46 UTC depuis main commit `3dba2b9d137fa176200b96386d9702408f7da067`.
- GET public read-only : home 200; health 200 mais D1/B2 `not-configured`; products 503 (DB binding absent); auth/moderation/wallet 503 (auth service non configuré).
- `production_deployments_enabled=false` dans le projet désactive le déclenchement automatique des nouveaux déploiements main, mais n'enlève pas le déploiement ad_hoc existant.
- Il n'est pas prêt à la production. Ne pas le supprimer, modifier, remplacer, brancher les ressources Production ou publier un nouveau déploiement pendant les tâches Preview sans décision spécifique du propriétaire. Cette note corrige les anciennes formulations qui disaient qu'aucun déploiement Production n'existait.

## Dernier point de contrôle vérifié — 9 décembre 2026, 18:30 UTC

- Main GitHub : `b868bcf65c4a38444868903cd7c9652dcf7b56ab`; CI #1720 / run `48371189320` : 322/322 PASS, migrations/ledger, JS et build SUCCESS.
- PR #121, #122, #125 et #134 sont fusionnées. Seule PR ouverte : #5, Draft (seller-storage billing), non activée.
- Preview Pages : `https://62e5b883.academie-numerique-preview.pages.dev`; étapes de déploiement SUCCESS et smoke HTTP home/health/products 200; routes privées sans token 401.
- D1 Preview : migrations 0001–0019; users=2, product=1 rejected, media=1 rejected; aucune inspection, tâche de scan, upload multipart, commande, tentative Papi, transaction wallet ou demande de retrait. Vérification SELECT-only sans écriture.
- Aucun service Binding de scanner, aucune clé B2 scanner read-only dédiée; auth E2E et Papi Sandbox E2E non configurés. Retraits restent hold/reject uniquement.
- Checkout Termux `work/commission-ledger-bsc` HEAD `1863d565...` clean mais distinct de GitHub main; ne pas le synchroniser automatiquement.
- Le déclenchement automatique des nouveaux déploiements Production depuis main est désactivé. Le déploiement ad_hoc déjà marqué Production reste présent mais non fonctionnel (D1/B2/auth non configurés), comme indiqué dans la correction ci-dessus. Aucun changement Production, service payant, secret lu, paiement réel, wallet movement, retrait, payout ou transfert de média privé n'a été effectué.

Ce point prévaut sur les références de PR/HEAD/état des anciennes sections, qui restent des traces historiques.

## 1. Source de vérité et périmètre

- Dépôt : `pascalnanousympathie-alt/digital-learning-marketplace` (privé).
- Branche de référence : `main`. Vérifier son HEAD GitHub avant chaque nouvelle série de changements.
- Le code et les migrations versionnés sont la source de vérité. `PROJECT_STATUS.md` décrit les états réellement vérifiés; les anciens snapshots restent historiques.
- Périmètre exclusif : marketplace Académie Numérique. Ne pas réutiliser les branches, ressources, comptes, bases de données, fichiers ou secrets d'autres projets.
- La branche Termux `work/commission-ledger-bsc` a déjà été observée comme un ancien checkout distinct de GitHub `main`. Ne jamais supposer qu'elle est alignée; inspecter son état avant toute opération, et ne pas la changer pour synchroniser automatiquement.

## 2. Séquence obligatoire avant intervention

1. Lire `README.md`, le snapshot supérieur de `PROJECT_STATUS.md`, l'historique Git récent et les PR/commits/Actions concernés.
2. Lire ce runbook et les documents du sous-système concerné : scanner, B2, Papi, wallet, modération ou sécurité.
3. Contrôler repository, branch, HEAD, upstream et `git status`. Si un worktree est dirty ou d'un autre projet, ne pas le reset, clean, stash, rebase, pull, switch ou écraser.
4. Reproduire le diagnostic avec le premier failing step, les annotations et logs. Un runner vide ou un ancien état de CI n'est pas une root cause.
5. Définir le plus petit patch possible sur une branche dédiée depuis le bon commit; écrire un test de régression ciblé avant de modifier plusieurs sous-systèmes.
6. Sauvegarder, relire les fichiers modifiés et leurs diff, lancer les tests ciblés puis la suite requise.
7. Vérifier le commit sur GitHub, le CI correspondant au SHA exact, les tests/build logs et le Preview de la même branche lorsqu'il est disponible.
8. Mettre à jour `PROJECT_STATUS.md` et, si nécessaire, le README dans une PR de documentation séparée. Ne jamais présenter un état ancien comme actuel.

## 3. Branches et orchestration de PR

- Une PR applicative backend doit normalement partir de `main` et rester indépendante de la UI.
- Une PR qui dépend explicitement d'une autre PR peut être empilée; indiquer clairement la base, le SHA du parent et l'ordre de fusion attendu.
- PR #122 (UI premium) et PR #125 (manifest PWA, icônes et breakpoint responsive) sont fusionnées dans `main`; les anciens PR #118/#120 sont fermés/remplacés. PR #134 (upload universel et contrat callback scanner) est aussi fusionnée. Ne pas recréer ces changements.
- PR #121 (récupération des jobs de scan expirés) est fusionnée dans `main`; ne pas dupliquer le retry/lease déjà corrigé.
- PR #119 (documentation et runbook) a été fusionnée dans `main` au commit `f041d24d8fc5e63b72a64a48e503b40c4936422e`.
- Vérifier les bases/HEADs et les comparaisons avant d'ajouter une modification. Éviter deux PR qui modifient le même fichier sur des branches parentes incompatibles.
- Ne pas fusionner, activer l'auto-merge, rebaser ou publier en Production sans autorisation explicite.

## 4. Tests et critères de preuve

Sur toute PR applicative :
- `npm test` — tous les tests Node doivent réussir.
- `python3 scripts/verify-purchase-reversal-schema.py` — vérifier migrations SQLite et invariants de reversal/ledger.
- `node --check public/assets/app.js` — syntaxe du JavaScript navigateur.
- `npm run build` — production assets doivent être générés sans erreur.
- Lire le log CI et vérifier le nombre exact de tests, pass/fail et le SHA testé.
- Pour les API Preview, vérifier HTTP status et réponse sans exposer tokens/secrets; tester aussi les refus sans session.
- Après chaque modification visuelle, inspecter un screenshot desktop et mobile/tablette, pas seulement les tests de chaînes CSS.
- PASS ne signifie pas E2E, scan réel, paiement réel ou Production readiness si ces flows n'ont pas été exécutés.

## 5. D1 et migrations

- D1 Preview actuel : `digital-learning-marketplace-preview`. Migrations `0001`–`0019` sont enregistrées au contrôle du 9 décembre 2026; ne pas réexécuter ces migrations.
- Vérifier `d1_migrations` avant toute application; ne jamais réexécuter une migration déjà enregistrée.
- Les SELECT sont la méthode de diagnostic par défaut. Confirmer `changed_db=false` et `rows_written=0` pour une session strictement read-only.
- Une nouvelle migration doit être testée sur une base SQLite isolée, revue pour rollback/compatibilité, et appliquée seulement à Preview après confirmation du schéma/HEAD.
- Production D1 et les données réelles restent intouchées. Aucune restauration, suppression de données, migration Production ou requête destructive sans approbation distincte.

## 6. B2, médias privés et modération

- Garder le bucket B2 privé. Ne jamais activer une ACL publique ou exposer une object key, une clé d'accès, une URL signée ou le corps d'un fichier dans les logs.
- Les clés B2 générales de l'application ne prouvent pas qu'une clé scanner dédiée est read-only. Le scanner doit avoir sa propre Application Key limitée au bucket/préfixe et strictement en lecture seule.
- Contrôles de type/signature, taille, ownership, métadonnées et multipart ne sont pas un scan antivirus.
- Limite d'upload et de scan complet actuellement alignée à **2 GiB**; les fichiers au-delà sont refusés avant création d'un multipart B2.
- Un média reste `pending` et privé jusqu'à une attestation serveur complète et une décision de modération distincte. Un résultat `clean` exige identité/version du scanner, version de signatures, SHA-256 calculé sur le flux complet, nombre exact d'octets, `scanComplete=true` et `limitsExceeded=false`.
- Tout timeout, erreur, signature obsolète, flux incomplet ou limite dépassée doit échouer fermé. Ne jamais remplacer le scan par SHA-256 seul, YARA seul, inspection partielle ou service antivirus public non approuvé.
- Le contrat historique PR #50 fournit nonce/lease/HMAC; la récupération des jobs expirés PR #121 est déjà mergeée. Dans la nouvelle intégration GitHub Actions de la branche dédiée, les jobs queue ont un TTL de 24 h pour supporter le poller planifié toutes les heures. Les jobs non consommés expirés peuvent être réessayés; les jobs actifs/terminaux restent protégés.
- Aucune purge d'objet B2 sans demande admin explicite, statut rejeté, absence d'entitlement/achat payé, tâche durable et audit.

### 6.1 Scanner privé — GitHub Actions queue, aucun host distinct

- Runtime choisi : GitHub-hosted Actions runner éphémère. **Ne pas chercher, demander ou configurer un scanner host permanent**, un service Binding scanner, un self-hosted runner, un PC ou Android/Termux.
- Route Admin `POST /api/admin/media/:id/scan-job` crée le scan job durable dans D1, avec dérivation HMAC du nonce/lease à partir de `MEDIA_SCAN_RUNNER_SECRET`; le Worker ne fait pas d'appel GitHub API et ne nécessite pas de PAT/`GITHUB_SCAN_DISPATCH_TOKEN`.
- Workflow `.github/workflows/private-media-scan.yml`: `schedule` toutes les heures + `workflow_dispatch` manuel. Le job n'exécute que sur `main` et si la variable repository `PRIVATE_MEDIA_SCAN_ENABLED=true`; elle doit rester désactivée tant que les gates owner/privacy/secrets ne sont pas validées.
- Le runner appelle `/api/internal/media-scan-claim` avec Bearer `MEDIA_SCAN_RUNNER_SECRET`, réclame un seul job pending (ou un ID spécifique), fait l'atomic one-time claim `pending -> running`, puis obtient nonce/lease et les métadonnées de l'objet privé depuis D1. Replay, lease invalide, objet non-pending ou taille/MIME/key inattendue sont refusés.
- B2 Native API v4: `allowed` et `downloadUrl` sont imbriqués sous `apiInfo.storageApi`; `authorizationToken` reste à la racine. Le code et les tests utilisent ce schéma v4. Application key scanner distincte, limitée à un seul bucket privé, préfixe `products/` et capability `readFiles` seulement. Le runner refuse les droits write/delete, bucket multiples, préfixe différent ou endpoint non-HTTPS. Ne jamais utiliser Master Key ni key générale d'upload.
- Scan: download by name, redirect disabled, vérification content-length + byte count, SHA-256 sur le flux complet, ClamAV full scan avec signatures fraîches (max 24h), FFprobe pour vidéo, callback HMAC vers le endpoint existant. Aucun fichier dans workflow inputs, logs, artifact ou cache. Temp files en mode 0600 et cleanup.
- Secrets requis: Preview `MEDIA_SCAN_RUNNER_SECRET` + GitHub Actions Secret de même valeur; Preview `MEDIA_SCAN_CALLBACK_SECRET` existant copié directement dans GitHub Actions Secrets; `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, `B2_READONLY_BUCKET_NAME` dans Actions Secrets. Aucun secret lu, affiché ou commité. Owner configure directement les secrets dans les dashboards; ne pas demander de les coller dans le chat.
- Quota GitHub Free: polling horaire ≈720 déclenchements programmés/mois; les minutes réellement consommées dépendent du runtime. Ne pas activer de paid runner ni auto-recharge.
- Privacy gate obligatoire: GitHub est un processeur tiers. Ne pas transférer d'objet vendeur privé avant privacy notice/terms, seller consent/contract, processor review et owner approval explicites. Jusqu'à là, aucun scan réel de média vendeur; les tests CI/synthetic uniquement.
- `scan clean` ne publie pas le produit: l'attestation persistée complète reste nécessaire, puis Admin moderation est séparée. Pending/rejected restent privés. Toute erreur/limite/replay/timeout/callback failure = fail-closed.


## 7. Authentification et autorisations

- Google OIDC vérifie l'ID token et l'audience; les rôles sont lus depuis D1, jamais depuis les claims client.
- Turnstile doit être vérifié côté serveur par Siteverify, avec contrôle hostname/action et fail-closed.
- Les tests sans session doivent refuser les routes protégées. Les tests authentifiés Admin/Moderator/Member doivent couvrir permissions permises et interdites.
- Un login Google, challenge humain, consentement ou test d'identité réel nécessite une interaction du propriétaire; ne jamais demander ni manipuler son mot de passe, OTP ou secret.
- Ne jamais loguer bearer tokens, cookies, ID tokens ou valeurs de secrets.

## 8. Paiements, ledger et retraits

- Papi Hosted Checkout est du code d'intégration; un test de code n'est pas un checkout sandbox E2E.
- Utiliser uniquement une application Papi Sandbox dédiée et ses secrets Preview saisis directement par le propriétaire. Ne jamais utiliser une boutique Production en mode test comme substitut.
- BNB reste désactivé tant que les gates de paiement n'ont pas été explicitement approuvées.
- Tester commissions sur net payé, frais provider séparés, split 50/50 et 50/25/25, double-entry, idempotence et reversals uniquement avec des données/transactions sandbox.
- Les retraits requièrent éligibilité, limites, KYC/compliance, fraude/risque, revue et payout sandbox. Aucun payout automatique/réel n'est autorisé dans les phases de développement.

## 9. Coût, secrets et Production

- Conserver le budget à zéro lorsque possible; vérifier tarifs/quotas actuels avant de choisir un service. Ne pas activer plan payant, auto-recharge ou abonnement.
- Ne jamais afficher, committer, copier dans le chat, lire à des fins de diagnostic ou demander un mot de passe, OTP, seed phrase, private key, API key ou secret.
- Les secrets doivent être saisis directement dans le gestionnaire Cloudflare Preview par le propriétaire, jamais dans Git ni un fichier de configuration.
- Les deployments Production restent désactivés. Pas de publish, DNS, paiements, wallet custody, transfert, retrait ou configuration Production sans autorisation explicite séparée.
- Un blocage dépendant d'une identité, d'un consentement, d'une décision métier/légale ou d'une clé de fournisseur doit être marqué **BLOCKED**, avec preuve et action précise requise; poursuivre les tâches indépendantes.

## 10. Rapport de session

Chaque checkpoint doit résumer :
- VITA : changements concrets et fichiers.
- TESTS : commandes, compte exact PASS/FAIL et CI/sha vérifiés.
- GIT : repository, branche, HEAD, statut et PR.
- PREVIEW : URL et statut du déploiement/HTTP réellement contrôlé.
- BLOCKED : root cause, diagnostic et action qui dépend du propriétaire.
- NEXT : prochaine étape utile, sans répéter les travaux déjà résolus.


## 11. Registre anti-répétition — scanner média

Ce registre prévaut sur les anciennes étapes historiques lorsqu'elles décrivent un travail déjà terminé.

- **PR #37 / GitHub Actions ClamAV self-test : déjà réalisé.** Le runner a détecté le fichier EICAR synthétique. PR #37 a été fermée comme remplacée par PR #50. Ne pas recréer ni relancer ce self-test comme s'il débloquait le scan des objets B2 : il ne prouve que le fonctionnement de ClamAV sur le runner.
- **PR #50 : déjà fusionnée dans main.** Elle fournit les routes scan-job/callback HMAC, le nonce/lease anti-rejeu et la migration 0013. La migration 0013 est déjà appliquée au D1 Preview; ne pas la réexécuter et ne pas reconstruire ces endpoints.
- **PR #117 : déjà fusionnée dans main.** L'admission upload et le scan intégral sont alignés à 2 GiB; ne pas refaire ce correctif.
- **PR #134 : déjà fusionnée dans main le 9 décembre.** Elle livre l'upload de tous les types jusqu'à 2 GiB, le MIME par signature, les clés UUID, le callback HMAC et les métadonnées vidéo, avec migrations 0018/0019. Les CI main #1720 et PR pré-merge ont validé 322/322 tests; ne pas refaire le même travail ni confondre le contrat de callback avec un scanner réel.
- **PR #121 : correctif de récupération des jobs expirés fusionné dans main.** CI PR #1507/#1508 : 301/301 tests PASS; check-run post-merge #48330405862 SUCCESS. Son périmètre est le retry des leases expirés; ce n'est pas un moteur antivirus. Ne pas dupliquer le correctif.
- **Secret callback Preview : déjà présent.** L'audit Cloudflare en lecture seule confirme MEDIA_SCAN_CALLBACK_SECRET de type secret_text dans Preview. Ne pas le recréer, le lire, l'afficher ou le faire tourner sans preuve nouvelle d'absence/compromission. Sa présence ne crée pas le service de scan.
- **Scanner GitHub Actions queue implémenté dans la branche dédiée, pas encore fusionné/activé.** Il remplace le projet de Service Binding/service ClamAV permanent: aucun host scanner distinct ne doit être recherché.
- **Code livré dans la branche:** route Admin de création durable du job; endpoint runner claim protégé; workflow planifié/manual; exécution ClamAV/FFprobe; SHA-256/byte count; callback HMAC réutilisant le contrat existant. Aucun fichier dans workflow inputs/artifacts/cache.
- **Tests courants:** Linux CI #1891 / run `48500197962` et #1892 / run `48500211209` sur `da937b7...`, 336/336 tests PASS pour push et pull_request; syntax/build/migration ledger SUCCESS. Preview deployment `55b56bc9...` pour le même SHA, cinq stages success.
- **Configuration owner encore requise:** Preview `MEDIA_SCAN_RUNNER_SECRET`; Actions Secrets portant les mêmes runner secret, existing callback secret, dedicated B2 read-only key ID/application key et bucket name; repository variable `PRIVATE_MEDIA_SCAN_ENABLED=true`. Ces valeurs ne doivent jamais être lues/affichées ni fournies dans chat. Aucune configuration de ce type n'est confirmée comme terminée ici.
- **Clé B2 scanner:** séparée, un seul bucket privé, prefix `products/`, readFiles only; Master key et upload keys interdites.
- **Privacy gate:** aucun média privé utilisateur ne doit être transféré à GitHub-hosted runners avant notice/terms, consentement vendeur/contrat, revue du sous-traitant et approbation du propriétaire. Aucun objet réel n'a été téléchargé/scanné. EICAR PR #37 déjà terminée et remplacée par PR #50; ne pas la répéter comme preuve du scan B2.
- **Correctifs déjà fusionnés dans main et non répétables:** PR #50 (scan-job/callback HMAC/nonce/lease + migration 0013), #117 (2 GiB alignment), #121 (expired lease recovery), #134 (universal upload/MIME/video metadata/callback contract).
- **Root cause du no-job workflow check historique:** `runner.temp` était référencé dans job-level `env`; déplacé dans scanner step-level `env` au commit `c10a494...`. Aucun nouveau scan-workflow failure/no-job run observé après ce correctif; Linux CI SUCCESS.
- **Quota GitHub Free:** polling horaire ≈720 déclenchements programmés/mois; les minutes réellement consommées dépendent du runtime. Ne pas activer de paid runner ni auto-recharge.
- **Confidentialité:** aucun média privé transféré, aucun B2 objet lu, aucun secret lu, aucun D1 write, aucun vrai scan ni attestation créée.

Avant toute nouvelle action scanner, relire ce registre et le code du poller/claim; vérifier les Actions Secrets et repository variable par métadonnées sans lire ny mamoaka ny valeurs. Ne jamais demander un scanner host.

## Operations Agent target alignment — 10 décembre 2026 (PR #170)

- The current scanner Preview origin is https://scan-mainline-preview.academie-numerique-preview.pages.dev (deployment d800c56c-06f3-49ae-ab94-60af8111828e).
- The Operations Agent source/config had remained pinned to the retired feat-github-actions-private alias. PR #170 updates ops-agent/src/readiness-audit.js, ops-agent/wrangler.toml, ops-agent/README.md, ops-agent/tests/readiness-audit.test.js and ops-agent/scripts/verify-config.py to the current scanner Preview origin.
- Regression coverage explicitly rejects the retired alias without network access.
- CI at branch HEAD d75ffec7ec6ee2eb53b091303d082c90352801de: Linux CI 372/372 PASS + build PASS; Operations Agent CI 6/6 PASS, Preview-only config PASS, Wrangler dry-run PASS. PR #170 remains Draft/unmerged; no Worker deploy has been performed.
- GitHub Actions audit run 48570992009 confirms runner/callback secrets are present but the three dedicated B2 read-only scanner secrets are missing. B2 scope was not checked. Do not use the general B2 upload credentials for scanning.
- Until PR #170 is reviewed/merged and the Worker Preview deployment is deliberately updated, treat the deployed Operations Agent target as unchanged. Do not enable PRIVATE_MEDIA_SCAN_ENABLED, create a scan job or transfer private seller media until the B2 read-only key, privacy notice/terms, seller consent, processor review and owner approval are satisfied.

## 2026-12-10 — Autonomous Operations Agent phase 2 (PR #170)

- Added deterministic scheduled operations cycle `scripts/operations-agent.mjs` and `.github/workflows/operations-agent.yml` (twice daily on main, plus manual dispatch). It runs the regression suite and build, then checks only the canonical Preview health/config/catalogue endpoints.
- Added authenticated aggregate queue endpoint `GET /api/internal/media-scan-status`; it exposes counts only and requires a dedicated `MEDIA_SCAN_STATUS_SECRET` plus the existing Preview-only `OPERATIONS_AGENT` Service Binding.
- Added narrowly scoped idempotent recovery `POST /api/internal/media-scan-status`: it expires only pending/running jobs whose lease has expired, clears corresponding expired inspection leases, and writes audit rows. It cannot read/download media, change review status, publish products or create retries.
- The Agent dispatches the existing private scanner workflow only when a pending job exists, no scanner run is already queued/in progress, all dedicated scanner secrets exist, and all six governance variables are true: `PRIVATE_MEDIA_SCAN_ENABLED`, `PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED`, `PRIVATE_MEDIA_SCAN_CONSENT_APPROVED`, `PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED`, `PRIVATE_MEDIA_SCAN_OWNER_APPROVED`, `PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED`. The workflow and claim script independently enforce the same gates; the central policy API and exact B2 read-only scope are checked first.
- Dedicated `MEDIA_SCAN_STATUS_SECRET` still needs to be configured separately in Cloudflare Pages Preview and GitHub Actions. It must not reuse runner/callback secrets.
- Current scanner activation remains blocked: dedicated B2 read-only key/secrets are absent; privacy notice/seller consent and hosted-runner processor review/owner approval are not verified. Do not set the three gates to true until those prerequisites are actually complete.
- The Agent does not handle OAuth consent, bypass CAPTCHA/Turnstile, retrieve passwords/OTPs, control arbitrary browser sessions, access Production, make payments or publish content.
- No deployment, merge, B2 object read, private-media transfer, payment, wallet or Production change was performed.

### Verification at PR #170 code head 03193df9f1d3ec1136666c36109f755ae0050355
- Linux CI run 48592702221: **386/386 PASS**, build PASS.
- Operations Agent CI run 48592702289: **6/6 PASS**, Preview-only config PASS, Wrangler dry-run PASS (8.07 KiB / 2.55 KiB gzip).
- PR #170 is still Draft/open/unmerged; no Worker deploy was performed. The new scheduled operations workflow will not run until the PR is merged to main and the dedicated status secret is set in Pages Preview and GitHub Actions.
- Scanner remains fail-closed pending dedicated B2 read-only credentials and documented consent/processor/owner approvals.

- Added HTTP E2E smoke coverage to the scheduled Agent: `GET /` must return HTML 200; anonymous `GET /api/me` and `GET /api/admin/moderation` must return 401. This checks the public entry point and anonymous RBAC boundary, not an authenticated browser session. Full logged-in Admin E2E remains blocked on the owner-controlled Google OAuth origin/consent and real Turnstile challenge.


## 2026-12-10 — Operations Agent CLI exit-code invariant (PR #170)

- A direct Agent run is successful only when the returned report has `status === "ok"`. `blocked` and `degraded` reports must set process exit code 1 so GitHub Actions cannot mark an incomplete cycle green.
- Regression test: invoke `scripts/operations-agent.mjs` with a deliberately non-allowlisted Preview origin; assert blocked report, exit 1, and no network call.
- Verified HEAD `41d6e9cad3f450bf30e6e324d505a7f21954e346`; CI run `48610913070`: 387/387 tests PASS, SQLite invariants PASS, JS syntax PASS, build PASS.
- Preview Pages deployment `4db6037c-20cc-4bc3-a84e-011570af2f8e` completed successfully for the same HEAD. It is not a Worker or Production deployment.
- Do not remove or weaken the status-secret, dedicated B2 read-only key, or privacy/consent/processor/owner gates to make the workflow green. Missing prerequisites must remain an explicit blocked state.
- Keep notification feature work separate from PR #170; Social Network Service remains deferred.


## 10 Dec 2026 — per-file seller consent and legal gate update

- Per-file consent is now implemented in the upload flow and D1 migration `0020_media_scan_per_file_consent.sql`; scan-job creation requires an active consent record. CI still needs to confirm the latest checkpoint.
- The privacy notice and consent are now detailed French drafts, not published legal documents. The processor review dossier identifies GitHub-hosted runners, DPA applicability, logs retention and cross-border transfer questions under Madagascar Law 2014-038 Art. 20.
- Claim API and runner claim script fail closed unless the central policy and all six approvals are formally approved.
- Do not mark processor review, owner approval, B2 scope or privacy notice as complete without actual evidence. Do not transfer seller media to GitHub Actions until the international-transfer and legal basis review is completed.


## GitHub Actions production-use restriction — 10 Dec 2026

GitHub's public Additional Product Terms state that Actions may only be used to develop and test applications. Therefore GitHub Actions is not approved as a production scanner for real seller-uploaded files unless GitHub gives written authorization. The central manifest still records `processorReview.status = "pending"`; the operational decision for real seller-media scanning is BLOCKED. Do not enable the scanner for seller files based solely on technical gates or consent; choose a permitted production processor or obtain written vendor authorization first.


## 2026-12-10 — credential synchronization and current PR #170 state

- Current PR head `13c067df08b5c48c105d46deabfe09ed4212e9b7`; Linux CI run `48629894610` and Operations Agent CI run `48629894633` both completed SUCCESS. PR remains Draft/open/unmerged.
- The canonical Pages Preview readiness endpoint accepted the local status secret (HTTP 200). That same local value was written to GitHub Actions secret `MEDIA_SCAN_STATUS_SECRET`; GitHub secret metadata confirms the name exists. Never read back or print secret values.
- GitHub Actions secret metadata lists the status, runner, callback and three B2 read-only secret names. This is metadata only; it is not proof that B2 credentials authorize the exact scope, and it is not legal approval.
- Pages Preview metadata lists status, runner and callback secret names as `secret_text`. The status secret is not bound to the Operations Agent Worker; it belongs in Pages Preview.
- Preview Worker configuration is aligned to `AGENT_MODE=preview`, canonical scanner Preview origin and the existing `OPERATIONS_AGENT` Durable Object. No Production Worker was changed.
- Do not enable `PRIVATE_MEDIA_SCAN_ENABLED` or any of the six governance gates. No job, B2 object read, real scan, callback or seller-media transfer has occurred.
- GitHub Actions Additional Product Terms limit Actions to development/testing. Do not use GitHub-hosted runners to process real seller uploads as a production service without written GitHub authorization; choose an approved alternative processor if authorization is unavailable.
- Legal/privacy and owner approvals remain BLOCKED. Continue independent engineering/documentation work without claiming readiness for real-media scanning.
- Android local checkout remains clean on the separate `work/commission-ledger-bsc` branch; do not mix it into PR #170.

## Checkpoint d'exécution — 10 décembre 2026 — PR #170, HEAD `0028fb56b3c4103a3b124921394bef7b32c41821`

- Code HEAD PR #170: `0028fb56b3c4103a3b124921394bef7b32c41821`; PR OPEN/DRAFT/non fusionnée. `main`: `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`.
- CI: Linux `48636104386` (**398/398 PASS**, build et invariants PASS); Operations Agent `48636104262` (**6/6 PASS**, Preview-only config et Wrangler dry-run PASS).
- Pages Preview correspondant à ce HEAD: `https://bf871d81.academie-numerique-preview.pages.dev`, déploiement `bf871d81-9d4a-4008-a267-9701e0e55138`, cinq étapes SUCCESS.
- Smoke navigateur/User-Agent: health/config/products/home = HTTP 200; Admin non authentifié = 401; readiness non authentifiée = 401. Ces deux 401 sont les refus attendus, pas une validation d'authentification réelle.
- Cloudflare indique `production_deployments_enabled=false`; aucun Production deployment.
- Termux Android ARM64: `b2 bucket list --json` PASS; bucket `academie-numerique-private` unique et `allPrivate`. Ceci confirme que le contexte B2 CLI peut lister le bucket, sans prouver le type exact du credential et sans lire d'objet.
- ClamAV `clamscan` 1.5.5 installé; la détection EICAR de cette session n'a pas produit de résultat final vérifiable.
- Pages Preview contient les noms status/runner/callback secrets et des noms B2 génériques, mais aucune variable de scope scanner ni approval flag n'est configurée. Le scope requis reste bucket unique `academie-numerique-private`, préfixe `products/`, `readFiles` uniquement; la vérification manuelle est false/absente.
- Le texte PR mentionne les six noms de GitHub Actions secrets; ne jamais en déduire que leur valeur est valide ou que le scope B2 est prouvé.
- Notice de confidentialité et consentement vendeur encore en brouillon; revue processeur, transfert international/Loi malagasy 2014-038 Art. 20/CMIL et approbation du propriétaire en attente.
- GitHub Actions est contractuellement réservé au développement et aux tests (Terms for Additional Products and Features, version effective 27 août 2026). Pas de traitement de vrais fichiers vendeurs sur GitHub-hosted runner sans autorisation écrite GitHub; retenir un processeur autorisé pour l'usage réel.
- **BLOCKED**: aucun dispatch scanner, lecture d'objet B2, téléchargement ou transfert de média vendeur. Ne pas activer les six gates. Le Master Key reste dans Termux; ne pas le transférer vers GitHub/Cloudflare et ne pas créer un autre key sans instruction distincte.
- Piste technique hors du périmètre déjà implémenté: étudier un runner local Termux utilisant le credential existant, après sécurisation du polling/callback et validation juridique/consentement. Ce runner n'est pas présent ni testé aujourd'hui.
- Aucun merge, Production, paiement, mouvement wallet, retrait, payout, purge ou mutation de média.



## Reprise — 11 décembre 2026: OAuth stable et scanner local

- L'origine stable `https://scan-mainline-preview.academie-numerique-preview.pages.dev` atteint le formulaire Google. Reprendre le login/consent par handoff sécurisé puis vérifier visuellement la session et l'accès Admin. Ne pas demander de secrets dans le chat.
- Attention au stable ancien: `/api/internal/media-scan-readiness` y retourne actuellement du HTML 200, pas l'API. Toute preuve doit inclure Content-Type et JSON attendu. Le code PR refuse déjà les réponses HTML; préserver ce contrôle.
- Avant un éventuel upload manuel Preview du code PR vers l'alias stable, restaurer/vérifier les bindings B2/runner manquants dans les nouveaux déploiements depuis leur source sécurisée existante. Les GET Cloudflare renvoient des secrets masqués vides: ne jamais les réécrire. Ne pas fusionner/force-push les branches divergentes pour changer un alias.
- Configuration locale vérifiée: `CLAMAV_DATABASE_DIRECTORY=/data/data/com.termux/files/usr/var/lib/clamav`. Le self-test peut être lancé par `node scripts/local-scanner-selftest.mjs` avec cette variable; il n'utilise que ses fixtures temporaires, sans réseau/B2/claim/callback. Les deux verdicts réels et une base récente sont obligatoires avant de déclarer le scanner disponible.
- Dernier essai réel: signatures 28208 actualisées, mais scan synthétique interrompu au délai de 180 s sans verdict. Ne pas répéter le même test lourd sans nouveau diagnostic; ne pas désactiver les contrôles antivirus pour obtenir un PASS.
- Le workflow B2 preflight n'autorise que l'API `b2_authorize_account`, sans fichiers. Lire son vrai résultat après push. Ses credentials dédiés ne sont pas les credentials uploader ou le Master local. Un résultat valide ne publie pas une notice et n'active aucun des six gates.
- Continuer à préserver les six gates, la consent evidence par fichier, les secrets et les opérations Production. Aucune modification des autres projets.

- Scope scanner vérifié réellement pendant cette session depuis `~/.config/academie-numerique/b2-readonly-scan.env`: readFiles seulement, bucket et prefix exacts. Ne plus le décrire comme absent. Le preflight Actions vérifiera séparément la copie des secrets GitHub.
- Ne pas restaurer B2 uploader depuis `b2-preview.env`: scope réel non restreint. Autorisation spécifique de nouvelle clé uploader et de transfert des deux HMAC vers Preview en attente dans le chat après rejet auto-review; aucune copie confirmée. Reprendre seulement après réponse explicite couvrant ces actions.
