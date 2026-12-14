# Scanner de test sur GitHub Actions — Académie Numérique

## Verdict réel vérifié — 11 décembre 2026

Après publication du dépôt à 16:27:48 Madagascar, une seule relance du [run 48780839319](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48780839319), tentative 2, a terminé **SUCCESS**: job150008252347, neuf étapes réussies. À **16:28:33 Madagascar**, le moteur **ClamAV 1.5.5**, base **28208** fraîche, a validé la fixture propre et détecté EICAR. Le commit exécuté est9d81c2ed90b032e8338e43623874ee8b09f9e971; les trois fichiers workflow/selftest/lib sont identiques au checkpoint25715f2fc7dab7e2373389d9d10295fe426aad59. Le mot « Local » dans le log est le libellé historique du script; l'exécution a eu lieu sur le runner GitHub Ubuntu. Aucun scan Termux, accès B2, média vendeur, claim ou callback.

## Décision du 11 décembre 2026

Le propriétaire demande d'exécuter la charge antivirus sur GitHub Actions et de ne plus la faire porter au téléphone Android/Termux. Le préflight local reste une preuve historique et un outil de diagnostic facultatif; les ressources du téléphone ne sont pas un prérequis pour le test GitHub.

Le workflow `.github/workflows/clamav-synthetic-selftest.yml` exécute déjà le moteur ClamAV complet sur un runner GitHub. Il génère uniquement deux fixtures éphémères : un fichier texte propre et le fichier de test antivirus EICAR. Il ne lit aucun document vendeur, ne contacte pas B2 ou Preview et ne réclame aucun job applicatif. Aucun secret applicatif n'est injecté.

## Runner et limites

- Runner standard `ubuntu-latest`, Node.js 24, job limité à 15 minutes, concurrence limitée à une exécution.
- Les paquets officiels Ubuntu `clamav` et `clamav-freshclam` sont installés; `freshclam` actualise les bases officielles dans `/var/lib/clamav`.
- La vérification de version et les deux scans utilisent explicitement ce même dossier. Aucune réduction de signatures ou substitution de base n'est autorisée.
- `contents: read` seulement; checkout sans persistance de credentials; aucun cache ni artifact de fichiers de test.
- Le script efface son propre dossier temporaire à la fin, y compris en cas d'échec.

La [documentation GitHub des runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), consultée le 11 décembre 2026, indique 4 vCPU, 16 Go de RAM et 14 Go de stockage pour les runners Ubuntu standards des dépôts publics. Ce sont les caractéristiques annoncées du runner; la mémoire et le disque réellement disponibles restent à lire dans l'exécution si un problème de capacité apparaît.

L'usage de ces runners standards dans un dépôt public n'est pas facturé à la minute selon cette documentation. Les limites de concurrence, de durée et d'usage acceptable restent applicables. Un changement de visibilité ne prouve pas à lui seul que GitHub a accepté une nouvelle exécution.

## Déclenchement contrôlé

1. Lire la visibilité réelle du dépôt et le HEAD de `fix/ops-agent-current-preview-origin-20261210`. La demande de visibilité publique ne remplace pas sa vérification effective.
2. Exécuter le workflow sur cette branche interne. Son filtre `push` couvre uniquement le workflow et les deux scripts scanner concernés; un changement documentaire ne le déclenche pas.
3. Si le workflow n'est pas encore disponible par `workflow_dispatch` sur la branche par défaut, relancer une exécution existante de ce workflow après résolution du refus de démarrage. Ne pas fusionner `main` uniquement pour obtenir un bouton de lancement.
4. L'exécution historique `48780839319`, workflow `449766485`, commit `9d81c2ed90b032e8338e43623874ee8b09f9e971`, constitue un candidat à relancer. Ce run n'est pas une preuve de succès; comparer les fichiers exécutés au source courant avant de réutiliser sa définition.
5. Attendre le résultat et lire les steps ainsi que le premier échec. Un job refusé avant démarrage ne produit aucun verdict ClamAV. Ne pas relancer le même échec sans diagnostic ou changement pertinent.

La relance d'un run utilise son commit d'origine. Conserver ce SHA dans la preuve; ne pas attribuer ses résultats à un autre HEAD.

## Résultat attendu et preuve

Le résultat réussi doit montrer : installation et actualisation des signatures terminées, sortie de version avec base fraîche, verdict `clean` pour la fixture propre, détection de la fixture EICAR, puis succès du job. Le script retourne un code d'échec si la signature est absente/périmée, si le moteur dépasse sa limite de temps, s'il n'inspecte pas complètement le contenu ou si les deux résultats ne correspondent pas aux attentes.

Conserver l'URL du run, le SHA exécuté, l'attempt, les conclusions des steps et les versions moteur/signatures. Une suite de tests Node qui simule ClamAV ne remplace pas ce verdict moteur réel.

## Fichiers privés et activation ultérieure

Le workflow `private-media-scan.yml` et le scanner applicatif restent distincts du test synthétique. Leurs contrôles de consentement par fichier, de scope B2, de lease, de hash/taille et de callback HMAC restent obligatoires. La visibilité publique du code ne rend pas les objets B2 publics et ne valide aucun record de gouvernance.

Les [conditions GitHub Actions](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features), version effective du 27 août 2026 consultée le 11 décembre, encadrent l'usage pour le développement et les tests et excluent l'utilisation comme composant d'un service serverless. Le test synthétique du logiciel entre dans le périmètre de CI décrit ici. Le traitement continu de documents vendeurs d'une marketplace exige une décision de processeur et d'hébergement compatible avec ces conditions; il ne doit pas être déclaré disponible parce que le dépôt devient public.

Avant tout transfert réel, conserver les gates de la [gouvernance du scan](PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md), notamment notice, consentement traçable, revue du processeur et approbation. Aucun scan réel, téléchargement B2, callback, activation de cron ou déploiement Production n'est autorisé par l'exécution de ce self-test.
