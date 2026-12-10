## Audit noms de secrets Cloudflare Preview — 10 décembre 2026, 08:34 UTC

- Preview secret names/types confirmed without reading values: `B2_KEY_ID`, `B2_APPLICATION_KEY`, `MEDIA_SCAN_CALLBACK_SECRET`, `TURNSTILE_SECRET_KEY`; plain vars `B2_BUCKET`, `B2_S3_ENDPOINT`.
- `MEDIA_SCAN_RUNNER_SECRET` is absent from Preview configuration. The existing B2 application keys' permissions were not inspected and must not be reused as the scanner key.
- GitHub Actions secrets/variables cannot be inspected with the available connection; dedicated B2 `readFiles` key and runner/callback secrets on Actions remain unconfirmed.
- Preview Pages has D1 binding `DB`, no R2 binding; Production has no D1 binding. No secret values read/copied/changed, no B2 object read, no D1 write or real scan.

---

# PARALLEL_ORCHESTRATION_RUNBOOK — Académie Numérique

**Établi le 9 décembre 2026.** Ce document est le runbook opérationnel du dépôt; il ne remplace ni `PROJECT_STATUS.md` (état vérifié) ni les contrats de sécurité du code.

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

- Garder le bucket B2 privé. Ne jamais activer une ACL publique ni exposer une object key, une clé d'accès, une URL signée ou le corps d'un fichier dans les logs.
- GitHub Actions hébergé est le runtime scanner choisi : utiliser des runners éphémères, jamais un hôte scanner permanent, un self-hosted runner sur Android ou un service ClamAV public.
- La clé B2 du scanner doit être distincte des clés générales de l'application, limitée en lecture au bucket/préfixe des médias; le runner ne peut ni écrire, ni supprimer, ni modifier les objets.
- Les contrôles de type/signature, taille, ownership, métadonnées et multipart ne sont pas un scan antivirus.
- Limite d'upload et de scan complet actuellement alignée à 2 GiB; les fichiers au-delà sont refusés avant création d'un multipart B2.
- Un média reste pending et privé jusqu'à une attestation serveur complète et une décision de modération distincte. Un résultat clean exige identité/version du scanner, version de signatures, SHA-256 calculé sur le flux complet, nombre exact d'octets, scanComplete=true et limitsExceeded=false.
- Tout timeout, erreur, signature obsolète, flux incomplet ou limite dépassée doit échouer fermé. Ne jamais remplacer le scan par SHA-256 seul, YARA seul, inspection partielle ou service antivirus public non approuvé.
- Les jobs asynchrones utilisent nonce/lease/HMAC et TTL 30 minutes. La reprise PR #121 ne doit expirer que les jobs non consommés dont le TTL est atteint; un lease actif doit rester protégé. Les jobs terminaux sont immuables.
- Aucune purge B2 sans demande admin explicite, statut rejeté, absence d'entitlement/achat payé, tâche durable et audit.

### 6.1 Workflow scanner GitHub Actions — sans host distinct

- L'intégration GitHub Actions queue est implémentée dans PR #142 (Draft); aucun binding MEDIA_SCAN_DISPATCH ni scanner host permanent n'est requis. Le workflow schedule/manual s'exécute uniquement sur main et reste gated par PRIVATE_MEDIA_SCAN_ENABLED=true. Claim/callback target utilise l'alias scanner de PR #142, pas l'ancien branch alias preview.
- Le workflow reçoit uniquement un identifiant de job non secret. Il récupère les instructions de scan par endpoint authentifié à durée limitée; aucune object key B2, URL signée, nonce, lease token, callback secret, fichier ni credential ne doit apparaître dans les inputs, logs ou artifacts GitHub.
- Runner éphémère : préflight des cinq secrets avant claim; B2 key capability readFiles seule, bucket/prefix limités; installer/mettre à jour ClamAV et FFprobe; vérifier job, média, objet, MIME et taille; scanner le flux complet; calculer SHA-256/bytes; callback HMAC à usage unique. Setup failure libère le lease via callback signé.
- Ajouter des limites explicites de durée, mémoire, taille et concurrence. Aucun upload d'artifact, cache, publication ou persistance du média; nettoyage des fichiers temporaires même en cas d'échec. Les logs sont limités aux statuts/mesures non sensibles.
- Les secrets restent séparés : Preview runner/callback secrets et GitHub Actions runner/callback/B2 read-only key ID/application key/bucket name; repository variable gate PRIVATE_MEDIA_SCAN_ENABLED. Ne jamais lire/afficher leurs valeurs; ne jamais réutiliser B2 Master Key ou upload key.
- Privacy gate : GitHub est un processeur tiers pour les médias que reçoit le runner. Les tests synthétiques/EICAR seuls sont permis avant vérification du notice/consentement vendeur, du traitement des données et de l'approbation explicite du propriétaire. Sans ce gate, ne pas récupérer de médias réels; aucun clean simulé.
- Le dispatch workflow et le scan réel ne sont pas considérés implémentés avant une exécution Preview contrôlée, callback/attestation persistés, tests HMAC/rejeu, et preuve que les logs/artifacts ne contiennent aucun fichier ou secret.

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
- **Prérequis d'activation encore absents/non vérifiés :** Preview MEDIA_SCAN_RUNNER_SECRET, GitHub Actions runner/callback/B2 read-only secrets, repository variable PRIVATE_MEDIA_SCAN_ENABLED=true après owner approval, privacy notice/terms, seller consent et processor review. Aucun Service Binding dispatcher ni scanner host permanent n'est requis. Aucun scan B2 réel ni transfert média n'a eu lieu.
- **Confidentialité :** aucun média utilisateur réel ne doit être transféré à GitHub-hosted runners avant validation du notice/consentement vendeur, des conditions de traitement et accord explicite du propriétaire. Jusque-là, tests synthétiques/EICAR uniquement. Le test EICAR déjà réalisé ne remplace pas un scan d'objet B2.

Avant toute nouvelle action scanner, relire ce registre, PROJECT_STATUS.md et docs/ASYNC_PRIVATE_MEDIA_SCAN.md; vérifier les bindings/variables par métadonnées sans lire les valeurs secrètes. N'ouvrir une nouvelle PR que pour une root cause nouvelle, prouvée et non déjà corrigée.