# Fonds photographiques des accès rapides — 12 décembre 2026

Six illustrations photoréalistes générées pour Académie Numérique, dont cinq révisées à la demande du propriétaire à partir de ses références de personnages; la scène bibliothèque ne montre pas de visage. Les photos sources ne sont pas dans le dépôt. Ces illustrations ne constituent pas des témoignages ni des photographies de clients réels. WebP 1439 × 810 px, total 492 930 octets. Fichiers décoratifs uniquement, distincts des documents vendeurs privés.

Image latérale à partir de 1100 px et au-dessus des raccourcis sur petits écrans; panneau opaque respectant le thème. Défilement toutes les 8 secondes, précédent/suivant, pause/reprise. Suspension si fermé ou onglet masqué, démarrage en pause si reduced-motion ou économie de données. Les chargements obsolètes sont ignorés; la dernière scène valide est conservée en cas d'erreur. Aucune nouvelle préférence persistante ni appel externe. Aucun changement auth, RBAC, paiement, scan ou stockage privé.

Vérifications exigées : tests/launcher-wallpapers.test.mjs, CI et scripts/ui-responsive-smoke.mjs. Ce document décrit le patch; il n'atteste pas encore d'une livraison Preview ou d'un scan média pilote privé.


## Checkpoint vérifié — launcher personnalisé, 12 décembre 2026

- Code applicatif `060b4829d85669fd4b4f79ca8b9abeb55c7818ec`, PR #170 draft/non fusionnée; main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` inchangée au contrôle. Les anciens checkpoints UI décrivent l'historique et ne remplacent pas cette preuve.
- Six illustrations décoratives WebP 1439 × 810, 492 930 octets au total, cinq révisées selon les références du propriétaire. Les originaux ne sont pas ajoutés au dépôt. Rotation 8 secondes, précédent/suivant, pause/reprise, suspension onglet masqué/dialogue fermé, démarrage en pause pour reduced-motion ou économie de données.
- [Linux CI 48927189036](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48927189036) : **471/471 tests, 0 échec, 0 skipped**, vérifications SQLite/ledger, syntaxe et build success; les cinq tests launcher nouveaux sont inclus. [Browser QA 48927188917](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48927188917) : **9/9 largeurs Chromium** (320/360/390/430/768/1024/1366/1920/2560), fixtures synthétiques; vérification des contrôles d'images, contraste ciblé et navigation. [Operations Agent CI 48927193485](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48927193485) : success, bundle sans déploiement.
- [Preview exacte du launcher](https://f07b7752.academie-numerique-preview.pages.dev/) : Cloudflare a confirmé le déploiement `f07b7752-e4d5-4979-89ec-1a72902239be`, source `060b4829d85669fd4b4f79ca8b9abeb55c7818ec`, cinq étapes success, terminé le 12 décembre à 06:49:07 Madagascar. Ne pas confondre avec un smoke navigateur réel ou la validation Google sur cette origine.
- Alias stable `scan-mainline-preview.academie-numerique-preview.pages.dev` : dernière preuve Cloudflare `07f5d751-7969-4bbf-8e5d-f4b3ffc2080e` / `c93f00b2`. Le ref Git `scan-mainline-preview` est divergé (branche développement 166 commits ahead et 16 behind par rapport au ref stable selon la comparaison GitHub du 12 décembre); ne pas forcer son déplacement. Préserver les différences de configuration Preview/OAuth, vérifier le diff réel et effectuer un déploiement stable distinct uniquement après contrôles. Aucun nouveau smoke HTTP complet attesté.
- Scanner : upload pilote privé confirmé; aucun verdict réel ni publication. GitHub Actions a validé le moteur sur fixtures; ne pas relancer de scan lourd sur le téléphone. La connexion de contrôle Desktop Commander a été confirmée depuis ce checkpoint. Les autorisations du processeur et la gouvernance restent à résoudre; Codespaces et Actions sont réservés au développement/test.
- Aucun changement de secrets, de politique approuvée, de paiement, de retrait, de main ou de Production. Le fichier CHATGPT_PROJECT_INSTRUCTIONS.md est une source Git, pas une preuve de sauvegarde dans les paramètres ChatGPT Project.

---

