# Préparation de la livraison Preview stable — 12 décembre 2026

## État confirmé

- Source applicative `6e1847a5945bc4d58c35ad1a5e5ef794934f7c88`: [Linux CI 48932212321](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48932212321), 475/475 tests, 0 échec ou skipped, build et invariants SQLite/ledger réussis. [Codespaces QA 48932212320](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48932212320), build Docker et runtime validés. Browser QA 48932217983 et Operations Agent CI 48932217937 réussis.
- Cloudflare deployment `8fe7b42e-4682-4fd1-900e-22cdd7da5cf9`, [Preview exacte](https://8fe7b42e.academie-numerique-preview.pages.dev/), deploy success à 07:42:56 Madagascar; Production automatique désactivée.
- Smoke HTTP exécuté depuis Desktop Commander : 13/13 contrôles. Accueil et module launcher, CSS, six WebP HTTP 200; SHA256 et MIME exacts 6/6, total 492930 octets. Health ok, D1 et B2 configured, dispatch github-actions-queue, payments disabled; catalogue 200 vide, routes membre et Admin anonymes 401. Ce n'est pas un login ni une revue visuelle réelle.
- Alias stable : deployment `07f5d751-7969-4bbf-8e5d-f4b3ffc2080e` source `c93f00b2`, branche de déploiement `scan-mainline-preview`. Le ref Git stable pointe vers `c285b776`, divergé. Ne pas redéployer aveuglément ce ref, ni le déplacer par force-push.
- La comparaison du SHA réellement déployé stable à `6e1847a5` ne change que UI, tests, devcontainer et documentation; aucun changement Functions, config, migration ni Wrangler. Ce constat n'est pas une preuve de bundle octet-identique.
- Le commit `55a8363cb668f7e2afb459f4d0dd4b2396a8a3bd` a entre-temps ajouté openssh-server au devcontainer; ses CI Linux, Codespaces QA, Browser QA et Operations Agent ont réussi. Le checkpoint de ce commit rapporte le budget Codespaces de 0 USD et Usage blocked. Le contrôle CLI direct confirme une seule instance, machine basicLinux32gb, metadata Git clean/synchronized, état ShuttingDown. Ne pas créer de seconde instance ni reconstruire avec une configuration non vérifiée. Aucun identifiant privé d'instance dans ce dépôt.

## Artefact contrôlé, sans déploiement

Le workflow `preview-release-prepare.yml` s'exécute uniquement sur la branche PR #170. Il compile la source exacte avec Wrangler 4.172.1, vérifie l'absence de diff backend/config par rapport au déploiement stable, conserve les routes /api/*, compare chaque fichier statique construit au blob Git et calcule SHA-256 du Worker et des assets. La comparaison avec l'empreinte historique du Worker est indiquée dans `release-evidence.json`; elle ne doit pas être simulée. Si la compilation ou les vérifications échouent, analyser le premier step. Ne pas utiliser un artefact incomplet.

L'archive ne contient que les assets publics construits, le Worker compilé et les preuves de build; elle expire après deux jours. Aucun secret Cloudflare nécessaire au build. Le résultat CI ne constitue pas un déploiement.

Avant un déploiement manuel sur l'alias Preview stable : vérifier HEAD et SHA testé, artefact, hashes, bundle Worker (si différent de l'historique, revue explicite requise), routes et bindings Preview, maintien de production_auto=false. Utiliser uniquement le projet Pages existant et la branche de déploiement Preview stable avec le SHA applicatif exact; conserver le ref Git historique. Après déploiement, relire ID, SHA, alias, étapes et bindings sans secrets; relancer le smoke public, puis vérifier le launcher dans le navigateur. Aucun changement Production, paiement ou gates de scan.

Le workflow ne lance pas de scanner : tests ClamAV synthétiques déjà validés dans GitHub Actions. Aucun retour aux scans lourds Android. Le scan privé réel reste soumis à la gouvernance.

## Diagnostic après première préparation — run 48933352666

Le premier artifact 16598502611 a réussi : 19 fichiers statiques exacts, 8/8 tests ciblés, Worker 332842 octets / SHA-256 702facdd1d5e904f87aeb2a2e63aab0aacdeed873f7e3a6bd4a72d9c6e95035e. Le Linux CI 48933352601 a réussi 479/479. Le hash historique déployé c93f00b2 (322920fdd8d7b7bf6c66ab29f3afdcc4f978f91cf5a221d787143cefce6c24d7, 357911 octets) diffère. Ne pas déployer sur la seule preuve du diff source. Le nouveau contrôle recompile les deux commits depuis des archives Git distinctes au même chemin, avec Wrangler 4.172.1 et options identiques; il exige l'égalité complète des octets avant d'archiver. Ce contrôle distingue une différence entre sources d'une différence de pipeline historique, mais ne prouve pas que le Worker historique effectivement déployé est identique au nouveau. Une revue de ce dernier écart reste requise si son empreinte diffère. Aucun déploiement stable effectué.

## Comparaison brute — run 48933496845

Linux CI 48933496823 : 480/480 PASS, build success. Les deux compilations isolées ont réussi, mais leur assertion de comparaison a échoué : stable reconstruit fa2262e7bdbadcea13488b92582140761a7cd625157bab1d0b0b44adf166c11c, candidat eab8c9706793c47a3a2b4d5d6abfe5e050a493aaab86be4de3633191d9693739. Aucun nouvel artifact de release, aucun déploiement. Le diagnostic ajouté compare les groupes de lignes modifiées et reconstruit le candidat identique une seconde fois pour isoler une non-détermination du compilateur. Les fichiers compilés et le rapport sont archivés séparément en cas d'échec, pour un jour seulement. L'égalité brute reste obligatoire; une classification de commentaires ne suffit pas à autoriser un déploiement.

## Cause racine confirmée — 12 décembre 2026

Run 48933628334 / artifact diagnostic 16599471799 : trois compilations, trois hashes relus sur les fichiers téléchargés, tous conformes aux logs. Dans les deux comparaisons, un seul groupe d'une ligne diffère, à la ligne 6793. Lecture du contexte : le commentaire `// ../.wrangler/tmp/pages-<6 caractères>/functionsRoutes-0.<chiffres>.mjs` précède immédiatement `var routes = [`. Les chemins et nombres sont générés aléatoirement par Wrangler, y compris deux builds du même commit. Linux CI 48933628354 : 481/481. Le code source des Functions et la configuration sont inchangés.

Correctif : conserver les trois bundles bruts et leurs SHA-256; comparer les trois versions après normalisation déterministe en mémoire de ce seul commentaire généré strictement identifié. Exactement une occurrence par bundle, contexte obligatoire, UTF-8 intact; toute autre différence d'octets reste bloquante. Tests de refus : route modifiée, autre commentaire modifié, marqueur absent ou doublé, contexte invalide, UTF-8 invalide. Aucune suppression générale de commentaires ni transformation du JavaScript exécutable; le bundle distribué reste brut. Les résultats de comparaison canonique ne sont pas une égalité brute et doivent être décrits distinctement.

Cette correction résout la cause du test de reproductibilité, sous réserve de son nouveau CI. Elle ne prouve pas l'identité avec le bundle historique réellement déployé de 357911 octets. Le contrôle historique et la revue des bindings restent requis avant livraison stable. Aucun déploiement effectué.
