# Plan directeur — Académie Numérique, 12 décembre 2026

Source de vérité : code et PR #170; consulter PROJECT_STATUS et PARALLEL_ORCHESTRATION_RUNBOOK. Desktop Commander (connexion choisie par le propriétaire) sert au contrôle léger. Codespaces sert au développement Linux interactif, GitHub Actions aux tests/CI. Ni l'un ni l'autre ne remplace l'autorisation de traitement de médias vendeurs opérationnels. Cloudflare Pages/Functions + D1 et B2 privé restent le runtime.

| ID | Travail | Critère de sortie / dépendance |
|---|---|---|
| CS-01 | Compte, quota et garde-fou coût | Solde et plafond bloquant attestés |
| CS-02 | Devcontainer | Configuration relue, build et runtime CI validés |
| CS-03 | Un Codespace 2 CPU | Après CS-01 et CS-02; branch/HEAD/ports privés confirmés |
| CS-04 | Tests Codespaces | Preflight, npm test, invariants SQLite, build, arrêt |
| DOC-01 | Continuité | Etat actuel, preuves privées hors dépôt public; Instructions ChatGPT vérifiées séparément |
| UI-01 | Smoke launcher | Hash WebP, HTTP, rotation, contraste, navigateur |
| UI-02 | Preview stable | Diff ref/artefact stable, auth/config préservés; pas de force push |
| SEC-01 | Consentement/processor review | Notice/droits/rétention/transfert, preuves et approbations réelles |
| SEC-02 | Scanner intégration synthétique | Erreurs, tailles, hashes, leases, HMAC, refus consentement obsolète |
| SEC-03 | Scan privé pilote | Après SEC-01, moteur autorisé; revue Admin distincte |
| MKT-01 | Multi-vendeur, catalogue, bibliothèque | E2E synthétique, backend persistant, éligibilité après achat, entitlement |
| FIN-01 | Papi sandbox | Moyens supportés, webhooks signés/idempotents, accès test |
| FIN-02 | Attribution/commissions | Net payé après remise, frais séparés, reversal/chargeback |
| FIN-03 | Wallet hybride multidevises | Ledger équilibré, pending/available/reserved, signature externe sans custody |
| FIN-04 | KYC, risque, retraits sandbox | Limites, holds, revue humaine, aucun payout live |
| OPS-01 | Operations Agent | Diagnostic, alertes, recovery; pas de faux succès |
| LAUNCH-01 | Pré-lancement | Sécurité, copyright, backup/restore, performance, validation humaine |

Les tests marketplace/finance avec fixtures avancent indépendamment des gates de scanner réel. Production, paiements, retraits et crypto live restent désactivés. Réseau social, analytics vendeurs, facturation stockage PR #5 restent conditionnés aux décisions métier.

- Préserver le stack HTML/CSS/JS, Functions, migrations D1. Tests ciblés, suite complète, invariants, syntaxe, build, Browser QA; sauvegarder et relire SHA exact.
- Aucun reset, clean, stash, rebase, pull, force push, overwrite dirty work, merge ou changement Production non autorisé. Protéger secrets et données privées.
- ClamAV clean/EICAR GitHub Actions déjà réussi (run 48780839319 attempt 2); pas de retour à un scanner lourd sur Android. Les anciens échecs billing et RAM téléphone ne sont plus des blockers CI.
- Le média pilote est déjà uploadé. Ne pas répéter. La readiness 25 contrôles / 13 blockers du dernier audit authentifié concerne la gouvernance. Pas de scan réel avant autorisation contractuelle de l'usage opérationnel ou processeur compatible, revue conformité et consentement actualisé.
- Commission : Admin avec affilié 50/50; vendeur et affilié distinct 50/25/25; vendeur auto-affilié 50/50. Remboursements et réversions dans le ledger.
- Identifier le premier step en échec, diagnostiquer, corriger; pas de relance identique. Trois tentatives maximum avec diagnostics distincts. Continuer les chantiers indépendants.
- Les détails du média pilote restent dans le registre privé; modifier les snapshots publics courants ne supprime pas les commits historiques.

[Runbook Codespaces](CODESPACES_RUNBOOK_FR.md) · [Etat](../PROJECT_STATUS.md) · [Runbook](../PARALLEL_ORCHESTRATION_RUNBOOK.md) · [Gouvernance scan](PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md).

## Avancement vérifié — 12 décembre 2026, intégration locale

| ID | Résultat / limite restante |
|---|---|
| CS-01/02/03 | Budget bloquant attesté historiquement, instance unique, devcontainer CI success |
| CS-04 | SSH réel non validé; instance Shutdown; diagnostic logs dépendant SSH |
| UI-01/02 | Stable launcher validée, 6 fonds; smoke stable revalidé 9/9 |
| SEC-01/03 | Gouvernance et autorisation de traitement réel requises; inchangées |
| SEC-02 | Pipeline claim/callback et triggers PASS sur fixtures; ClamAV synthétique déjà validé |
| MKT-01 | Lifecycle authentifié SQLite PASS, publication, accès/refund; upload réel complet distinct |
| FIN-01 | Trois providers simulés et callbacks HMAC PASS; compte/API Papi sandbox réel non vérifiés dans cette session |
| FIN-02 | Trois splits, attribution et réversions équilibrées PASS; frais distincts; scénario remise réelle reste à valider |
| FIN-03 | Wallet MGA, réservations, solde et rollback PASS; multi-devises/external signing à poursuivre |
| FIN-04 | Gates limites/KYC/hold/rejet et audit atomique PASS sur fixtures; aucun payout et aucune validation réglementaire réelle |
| OPS-01 | Operations Agent CI success; diagnostic SSH isolé, aucun faux succès |
| LAUNCH-01 | Pas prêt pour lancement réel; ne pas publier en production |

Source applicative 6e0fb9b192d328e02d35dda8774142bb7408d16e. Linux CI 48947142578 : 483/483. [Preuves et limites](MARKETPLACE_LIFECYCLE_QA_FR.md). Ne pas répéter les tests lourds déjà passés ni contourner les gates.


## Avancement vendeur vérifié — 12 décembre 2026

Source applicative candidate `25e3fe08555f04706b7f457798d5c619e52081bd`. [Linux CI 48949505199](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48949505199) : **490/490**, 0 échec/skipped, migrations/invariants financiers, syntaxe et build success. [Browser QA 48949505229](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48949505229) : **9/9** largeurs, 320–2560 px, trois thèmes, espaces membre/vendeur, six scènes et rotation réelle, captures synthétiques artifact 16606012813. [Preview candidate](https://47b539b0.academie-numerique-preview.pages.dev/) deployment 47b539b0-5477-4341-a927-47ff943dc785, commit exact, deploy success relu par API Cloudflare. Smoke GET via Desktop Commander autorisé : **8/8**, accueil Mes dépôts, app.js v4/clientMediaId, health/config/catalogue 200, me/seller-deposits/moderation protégés 401. Vérification HTTP publique uniquement, aucun login ni dépôt réel.

MKT-01 amélioré : Mes dépôts propriétaire, suivi du refus, récupération d'un dépôt vide, validation avant transfert, idempotence création produit/multipart et reçu de finalisation. Tous les tests locaux passent, mais MKT-01 réel n'est pas déclaré complet. Reste la reprise multi-session/inter-appareil avec identité vérifiable, l'upload réel de bout en bout, les brouillons avant première soumission et notifications/statistiques persistantes. Le stable reste au commit 0aaad13d; validation du Worker compilé et promotion contrôlée backend à traiter séparément.

La reprise inter-appareil ou après fermeture avec des blocs déjà transférés reste ouverte : vérifier identité des octets et références côté serveur avant une reprise, sans assimiler nom/taille à une empreinte. Si l'identifiant B2 initial n'a jamais été reçu, réconciliation nécessaire. Pas de nouvel essai lourd ClamAV Android. Scanner synthétique GitHub Actions déjà validé; SEC-01/03 gouvernance et consentement réel inchangés. Papi réel sandbox, remises/réconciliation fournisseur, multi-devises/external signing, conformité retraits, notifications durables, statistiques vendeur et lancement restent à traiter selon leurs gates. CS-04 SSH existant bloqué au dernier contrôle; pas de nouvelle tentative SSH sans preuve nouvelle.


## Avancement FIN-02 — 12 décembre 2026

Correctif statut/reprise Papi après refund et chargeback; 22/22 tests ciblés et 494/494 en suite générale locale, migrations/invariants/build PASS. Le net remisé 9 999 MGA et frais séparés 137 MGA ont été validés jusqu'à réversion dans une SQLite isolée. La fixture ne crée pas de politique de remise, ni de checkout réel. [Preuves et limites](PAPI_REVERSAL_QA_FR.md). FIN-01 sandbox réel et FIN-02 politique/calcul serveur de remise et réconciliation fournisseur restent ouverts; aucun paiement live autorisé.


## Avancement reprise multipart vérifiée — 12 décembre 2026

MKT-01: protocole verified-v1, manifeste ordonné SHA-256, contrôle serveur des octets, CAS des reçus, liste propriétaire et reprise inter-session d'un fichier déjà admis. 504/504 tests locaux, 21 migrations et invariants/build PASS. [Preuves et limites](VERIFIED_MULTIPART_RESUME_FR.md). Migration 0021 et flag désactivés/non appliqués à distance; validation Worker compilé, alignement de tous les écrivains et QA navigateur du commit nécessaires avant activation. Reste la reprise du lot non commencé, brouillons persistants, notifications, test B2 réel autorisé et les gates de gouvernance.


## Avancement couverture et formats — 12 décembre 2026

MKT-01: couverture facultative avec aperçu, rôle distinct, diffusion après scan et approbation; correction admission/finalisation EPUB/MOBI. Suite locale 510/510, 22 migrations et invariants/build PASS. [Preuves et limites](PRODUCT_COVER_AND_UPLOAD_CAPACITY_FR.md). Activation distante non effectuée. Nouvelle exigence: supprimer les plafonds arbitraires de taille des contenus; BLOCKED sur limite ClamAV et absence de preuve de scan intégral au-delà de 2 Gio. Qualifier la capacité du processeur autorisé, ressources/coût et adapter le protocole, les migrations et validations ensemble. Ne pas contourner la sécurité. La limite illustration 5 Mio et quota actuel 30 contenus sont distincts.


## Avancement lot vendeur planned-v1 — 12 décembre 2026

MKT-01: lot persistant soumis avant tout transfert, reprise par élément non commencé, reprise verified-v1 des éléments admis, état réconciliation durable et blocage de publication partielle. 515/515 tests locaux, 23 migrations/invariants/build PASS. [Preuves](SELLER_SUBMISSION_PLAN_FR.md). Flags et migrations distants non activés; QA Chromium du commit et Worker compilé à vérifier. Restent brouillons persistants avant soumission, modifications du lot contrôlées et notifications vendeur. [Qualification scanner grands fichiers](LARGE_FILE_SCANNER_QUALIFICATION_FR.md): aucun candidat gratuit autorisé démontré pour >2 Gio; plafond conservé, pas de service payant ou transfert réel.


## Avancement espace vendeur et QA compilée — 12 décembre 2026

MKT-01: brouillon privé persistant et notifications internes, lecture durable, révision et consommation atomique. 37/37 ciblés, 24 migrations/invariants/build PASS. [Preuves et limites](SELLER_WORKSPACE_AND_CANDIDATE_QA_FR.md). QA compilée candidate prête à exécution CI, verdict non établi; préflight D1 Preview confirme l'absence des migrations nouvelles. Activation distante, sauvegarde/restauration et alignement des écrivains restent à préparer. Scanner autorisé et Papi sandbox réel restent des gates séparées. Pas de test upload lourd.


## Avancement migration et récupération vendeur — 12 décembre 2026

MKT-01: e3f4ccf, CI 7/7, suite 525/525 et Worker compilé 24/24. Préflight distant D1 0001–0020, aucun transfert/job/achat, bookmark accessible, zéro mutation. Répétition synthétique backup/migration/restauration/réapplication PASS; aucune restauration distante. [Procédure et preuves](SELLER_D1_UPGRADE_AND_RECOVERY_FR.md). Activation 0021–0024 BLOCKED sur alignement/isolement vérifié des anciens écrivains D1/B2, revue release backend et autorisation. Scanner autorisé et Papi sandbox réel restent des gates indépendantes; pas d'upload lourd ou production.


## Avancement revue backend et isolation — 12 décembre 2026

MKT-01 / LAUNCH-01: b922e5e CI 5/5; partage du D1 entre candidat et ancien stable confirmé. Package de revue automatique exact avec preuve QA/récupération et hash, aucun déploiement; 10/10 tests ciblés, build et diff PASS, résultat CI/artefact nouveau à relire. [Preuves et séparation proposée](BACKEND_RELEASE_AND_ISOLATION_FR.md). D1/B2 et origines scanner/Papi à isoler, autorisation nécessaire avant mutations. Aucun scan, paiement, upload lourd ni production.


## Avancement provisionnement candidate — 12 décembre 2026

MKT-01 / LAUNCH-01 : e53c2ca CI 6/6, artifact 16612945905; autorisation reçue et ressources candidate créées. D1 distante isolée d2f844d4-d5dd-46d0-a985-d0d31efeeb13, journal 24/24, FK 0, aucune donnée privée copiée. Bucket B2 candidate allPrivate SSE-B2, aucun upload. Ressources historiques intactes. [Preuves](CANDIDATE_RESOURCE_PROVISIONING_FR.md). Liaison Pages et clés isolées non effectuées, canal sécurisé des secrets et configuration des origines/jobs à établir. Pas de répétition de création, scan réel, paiement ni production.


## Avancement garde runtime candidate — 12 décembre 2026

MKT-01 / LAUNCH-01 : profil inactif candidate-workspace-v1 et garde API métadonnées strictes, séparation des origines et refus des secrets/bindings historiques; 34/34 tests ciblés, build/syntaxe/TOML PASS. [Diagnostic et contrat](CANDIDATE_WORKSPACE_MODE_FR.md). Liaison effective encore bloquée par canal sécurisé CF sur Android et partage configuration Preview. Ressources D1/B2 existantes intactes, aucun secret créé ou exposé, aucun upload lourd. Relire CI puis isoler le runtime avant activation.


## Avancement hébergement candidate dédié — 12 décembre 2026

LAUNCH-01 / MKT-01 : projet Pages candidat séparé créé avec D1 existante, même repo et aucune configuration Production/secret; build dédié exact Git et garde anonyme lecture seule, 27/27 ciblés. [Contrat et preuves](DEDICATED_CANDIDATE_HOSTING_FR.md). CI/staging et déploiement à relire; auth, B2, scanner et paiement restent des gates.


## Avancement livraison candidate isolée — 12 décembre 2026

LAUNCH-01 / MKT-01: bf68867, CI 6/6, 541/541, Worker 24/24, artifact 16613901598. Déploiement Preview dédié 35aa692a success, smoke 13/13, D1 candidate exacte, aucun secret, catalogue anonyme en lecture seule, protections actives. [Preuves](DEDICATED_CANDIDATE_HOSTING_FR.md). Anciennes ressources intactes. Prochaines gates: origine OAuth, Turnstile dédiée, workspace authentifié, B2, scanner et Papi sandbox. Pas de production.


## Avancement authentification candidate — 12 décembre 2026

MKT-01 / LAUNCH-01 : widget Turnstile dédié créé et secret installé dans projet candidat; ancien runtime v1 intact. Mode v2 auth et métadonnées sécurisé, 72/72 tests locaux, build PASS. [Preuves](CANDIDATE_AUTHENTICATION_FR.md). Activation BLOCKED sur client OAuth Web dédié/origine Google et login réel; aucun paiement, upload, scanner ou production activé.


## Avancement transport B2 — 12 décembre 2026

MKT-01 / SEC-01 / LAUNCH-01 : auth v2 65f0161 CI 7/7, 544/544, Worker 24/24. Google projet confirmé mais actions Clients bloquées; action opérateur requise. Transport B2 signé refuse redirection/fallback ambigu et erreurs brutes; health exact. 101/101 régression, 27/27 final ciblé; [preuves](CANDIDATE_B2_TRANSPORT_FR.md). Bucket candidat privé existant, aucune clé créée; préparation phase média avant installation sécurisée. Aucun déploiement ou transfert réel.


## Avancement OAuth candidate — 12 décembre 2026

MKT-01 / LAUNCH-01 : export OAuth Web dédié fourni par utilisateur, origine exacte confirmée, ID public épinglé, profil v2 et UI métadonnées préparés. Tests 79/79 backend + 28/28 UI locaux. QA compilée précédente readiness failure, isolation dossier et diagnostic ajoutés; nouveau CI à vérifier. [Preuves et séquence](CANDIDATE_OAUTH_ACTIVATION_FR.md). Aucun secret transféré, aucun upload réel, activation seulement après CI et relecture de bindings; login interactif reste à prouver.


## Avancement OAuth candidate v2 livrée — 12 décembre 2026

MKT-01 / LAUNCH-01 : 972c8ea CI 7/7, Linux 551/551, auth bundle 3/3, Worker 24/24, artifact 16617650390; Preview be6b3056 success, smoke 20/20. OAuth public, Turnstile et workspace métadonnées configurés; refus anonymes et isolation vérifiés. [Preuves](CANDIDATE_OAUTH_ACTIVATION_FR.md). Login interactif réel à vérifier. B2 phase média, scanner/Papi et conformité fermés, aucune production.


## Avancement qualification stockage candidate — 12 décembre 2026

MKT-01 / SEC-01 / LAUNCH-01 : D1 relue, login réel non confirmé (aucun membre nouveau), diagnostic UI persistant. B2 privée vérifiée, 0 clé, préflight Native v4 et mode v3 strict préparés, profil reste v2. 67/67 tests ciblés; [preuves](CANDIDATE_STORAGE_QUALIFICATION_FR.md). CI et feedback v2 à relire; canal secret/scope réel nécessaires avant qualification v3. Média, scanner, paiement et production fermés.


## Livraison feedback login v2 — 12 décembre 2026

7ff72a5 CI 7/7, Linux 564/564, auth bundle 4/4 et Worker 24/24. Déploiement Preview 35dd62ee success, smoke 14/14, diagnostic login disponible; D1 encore 0 membre hors système. [Preuves](CANDIDATE_STORAGE_QUALIFICATION_FR.md). v3 stockage préparé non activé; clé dédiée et canal sécurisé, scanner/Papi et production encore bloqués.
