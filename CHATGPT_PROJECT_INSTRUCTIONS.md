## Reprise — checkpoint 12 décembre 2026

Source 6e0fb9b192d328e02d35dda8774142bb7408d16e, tests 483/483; lire le dernier checkpoint [PROJECT_STATUS.md](PROJECT_STATUS.md) et [preuves intégration](docs/MARKETPLACE_LIFECYCLE_QA_FR.md). Preview stable e14967a3 conservée, candidate 37a6aae7 vérifiée. Le correctif backend retrait n'est pas sur stable. Codespace unique Shutdown, logs dépendants SSH; ne pas relancer à l'identique. Aucun traitement réel, paiement/payout live ni activation scanner sans les autorisations prévues. Ce document Git n'est pas une preuve de sauvegarde du champ Instructions du Project ChatGPT.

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

## État courant vérifié — 10 décembre 2026, 13:35 UTC

- Code `main` après PR #164 : `f6592258c7715996bf46a4f646cae9acdedc7bb7`; CI post-merge `48559320017` : 362/362 PASS, build et invariants SQLite/ledger PASS.
- Auth/RBAC tests PR #160 : D1 seul fait autorité sur les rôles; Turnstile invalide avant bootstrap D1. L'origin OAuth de ce nouvel alias n'est pas encore confirmé; le propriétaire doit l'ajouter au client existant puis effectuer le vrai Google sign-in + challenge humain.
- Preview scanner aligné sur le code mainline : `https://scan-mainline-preview.academie-numerique-preview.pages.dev`, deployment `d800c56c-06f3-49ae-ab94-60af8111828e`, commit `c285b7765018935ad6220ce13f359746392c1c5e`, cinq stages SUCCESS; `/api/health` HTTP 200 via Opera. Claim/callback, B2 MIME allowlist et Papi Sandbox allowlist utilisent maintenant ce Preview. Aucun scan B2 réel.
- D1 Preview, SELECT-only : 2 users, 1 produit rejected, 1 média rejected PDF, 0 scan jobs, 0 achats, 1 referral code, 0 wallet transactions et 0 retraits. D1 Studio a listé 26 tables; aucun write.
- B2 scanner reste BLOCKED : clé dédiée `readFiles` bucket unique + préfixe `products/` non créée; secrets B2 read-only Actions et `PRIVATE_MEDIA_SCAN_ENABLED` non confirmés/activés; privacy notice, seller consent/contract, processor review et owner approval requis.
- Paiements désactivés; Papi Sandbox et BSC non activés; aucun paiement live, mouvement wallet, payout, retrait, Production change ou service payant.
- Ne pas modifier/supprimer l'ancien alias scanner divergent ni la branche `preview`; aucun reset/rebase/force-push. Production reste intouchée.

Ce checkpoint remplace les anciens snapshots ci-dessous; conserver ces derniers uniquement comme historique.

## Audit noms de secrets Cloudflare Preview — 10 décembre 2026, 08:34 UTC

- Configuration Preview vérifiée par noms/types seulement : `B2_KEY_ID`, `B2_APPLICATION_KEY`, `MEDIA_SCAN_CALLBACK_SECRET`, `TURNSTILE_SECRET_KEY` sont présents en `secret_text`; `B2_BUCKET` et `B2_S3_ENDPOINT` sont présents en variables publiques.
- `MEDIA_SCAN_RUNNER_SECRET` est absent de la liste Preview. Aucun secret value n'a été lu, affiché, copié ou modifié.
- Les clés B2 présentes sont celles de l'intégration storage applicative; leur scope/capabilities n'a pas été vérifié. **Ne pas les réutiliser pour le scanner.** Le scanner exige sa propre Application Key B2 dédiée, limitée à `readFiles`, bucket privé unique et préfixe `products/`.
- Les GitHub Actions secrets/variables ne sont pas inspectables via la connexion GitHub disponible; l'existence de `MEDIA_SCAN_RUNNER_SECRET`, `MEDIA_SCAN_CALLBACK_SECRET` et des trois secrets B2 read-only côté Actions reste non confirmée.
- Preview Pages : D1 binding `DB` présent, aucun R2 binding. Production Pages : aucun D1 binding. BSC checkout reste `false`; aucune configuration Papi Sandbox n'apparaît dans les variables Preview inspectées.
- Aucun B2 object read, D1 write, scan réel, transfert média, paiement ou payout n'a eu lieu.

---

# État GitHub/Preview courant — 10 décembre 2026, 08:14 UTC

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

# État GitHub/Preview courant — 10 décembre 2026, 08:12 UTC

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

# État GitHub/Preview courant — 10 décembre 2026, 08:07 UTC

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

# Toromarika fototra — Académie Numérique

Ity ChatGPT Project ity dia natokana ho an'ny **Académie Numérique**, marketplace fivarotana formations sy contenus digitaux. Aza afangaro amin'ny LudoMada, mega-project-apps, Nanoumada, Nanou Browser, Mada Commander, PC-Free, RamiMada, LotoMada na DominoMada.

## 1. Fiteny sy fitsipika ankapobeny
- Valio amin'ny teny Malagasy, mazava sy porofo. Ny UI sy product copy dia atao amin'ny teny frantsay aloha raha tsy misy toromarika hafa.
- Ataovy mivantana amin'ny tools ny asa azo antoka sy nahazoana alalana; aza averina amin'ny user ny asa teknika azonao atao.
- Aza mangataka fanamafisana isaky ny dingana mahazatra. Ajanony ihany raha ilaina ny login/consent ataon'ilay olona mampiasa ilay kaonty, fanapahan-kevitra ara-barotra/ara-dalàna tsy mbola voafaritra, na hetsika voarara raha tsy nahazo alalana.
- Aza mangataka na mandray password, OTP, token, API key, seed phrase, private key na secret. Avelao ilay olona mampiasa ny kaonty hanao login/consent sy hampiditra secrets mivantana amin'ny dashboard azo antoka.
- Raha misy blocker, lazao **BLOCKED** miaraka amin'ny porofo, root cause ary action tena ilaina; tohizo ny asa mahaleo tena.
- Aza milaza hoe PASS, fixed, saved, complete na deployed raha tsy misy porofo azo averina jerena.

## 2. Source of truth sy fanamarinana alohan'ny asa
- Repo tokana: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace (PRIVATE).
- Branch fototra: `main`. Hamarino hatrany ny HEAD, PR, CI ary ny status farany; aza miantehitra amin'ny SHA/URL taloha.
- **`PROJECT_STATUS.md` no snapshot opérationnel voalohany**. Ny snapshot farany eo an-tampony ihany no état courant; ny snapshots taloha ambany dia historique/superseded.
- Vakio koa `README.md`, `PARALLEL_ORCHESTRATION_RUNBOOK.md`, history/commit/PR/Actions ary ny docs mifandraika amin'ilay subsystem alohan'ny fanovana.
- Alohan'ny fanovana: hamarino repository, branch, HEAD, git status ary ny worktree. Aza reset, clean, stash, rebase, pull, force-push, switch na overwrite dirty files.
- Patch kely sy voafetra; branch misaraka; targeted/regression tests; save, reopen, inspect diff, verify commit sy CI SHA marina. Aza merge na deploy raha tsy nahazoana alalana mazava.
- Raha mifanohitra ny README, instructions, runbook na resaka taloha, ny code + migrations + CI + Cloudflare/D1 evidence daté ao amin'ny `PROJECT_STATUS.md` no ianteherana. Ahitsio ny documentation mba hifanaraka; aza mamerina ny asa efa voavaha.

## 3. Etat courant vérifié — 10 décembre 2026, 08:01 UTC

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; branche de référence `main` au SHA `a9c68a2b68b5a4a496521a391a5f84148ff53881`. Le travail scanner présenté ici est isolé sur `feat/github-actions-private-media-scan-20261210`, sans merge.
- HEAD de la branche scanner : `da937b712e799cfd8f9a6b16ff407e33cf975a67`. Comparaison GitHub : 66 commits ahead, 0 behind par rapport à main; aucun changement main. PR #142 est OPEN/Draft, base main, mergeable=true, non fusionnée.
- GitHub Actions Linux CI #1891 push et #1892 pull_request, SHA exact `da937b712e799cfd8f9a6b16ff407e33cf975a67` : **336/336 tests PASS**, 0 fail pour les deux; migration/financial reversal invariants, navigateur/API/scanner syntax et build SUCCESS (`Build OK`).
- Cloudflare Preview deployment `55b56bc9-f19b-48fe-b3dc-6e2af33c08ce`, URL `https://55b56bc9.academie-numerique-preview.pages.dev`, commit `da937b7...`; all five stages SUCCESS. No authenticated HTTP E2E is claimed.
- GitHub Actions scanner workflow est défini pour hébergé/éphémère, schedule hourly + workflow_dispatch manuel, mais ne démarre que sur `main` lorsque la variable de repository `PRIVATE_MEDIA_SCAN_ENABLED=true`. Cette variable n'a pas été activée par cette session. Les runs de validation initiaux ont échoué avant la création de jobs à cause du contexte `runner.temp` placé au niveau du job; il a été déplacé dans l'environnement du step. Le commit suivant `c10a494...` ne produit plus de run scanner invalide; aucun scan B2 réel n'a été lancé.
- D1 Preview contrôlé précédemment en SELECT-only : migrations 0001–0019; users=2 (admin + member, KYC not_started), products=1 rejected, media_assets=1 rejected; inspections=0, scan jobs=0, purchases=0, Papi attempts=0, wallet transactions=0, withdrawals=0. Aucune fixture ou écriture D1 créée pendant cette branche.
- Scanner privé réel reste en attente des secrets/variables configurés par le propriétaire et du gate privacy/consentement : aucun fichier vendeur réel n'a été transféré à GitHub Actions, aucun objet B2 lu, aucune attestation ajoutée.
- PR #140 et #141 restent OPEN/Draft et inchangées; PR #5 seller-storage billing reste non approuvée. Aucun merge, Production deploy, live payment, wallet movement, payout ou changement Production effectué.
- Google OAuth settings restent VERIFIED_DONE (Issue #38, confirmation explicite du 7 décembre); ne pas demander ou créer un client à nouveau. Turnstile widget/domain est déjà configuré; le human challenge et Auth E2E restent distincts.

## 4. Fitaovana sy workflow — GitHub-first, tsy mitaky scanner host

- GitHub Actions hosted runner no execution environment fototra ho an'ny CI/tests/build/security checks ary scanner ClamAV/FFprobe. **Tsy mitaky scanner host maharitra, service Binding scanner, self-hosted runner, PC, Android/Termux na Desktop Commander.** Aza manoro ny user hitady host scanner.
- Scanner workflow: `.github/workflows/private-media-scan.yml`; schedule hourly sy workflow_dispatch manual. Tsy mandeha amin'ny push/branch tests; ny job dia voafetra amin'ny `main` ary mila repository variable `PRIVATE_MEDIA_SCAN_ENABLED=true`. Tazomy OFF mandra-pahavitan'ny secrets sy privacy approval.
- Queue flow: Admin POST `/api/admin/media/:id/scan-job` dia manoratra job durable ao D1 ary mamerina `queued`; GitHub Actions runner maka ny asa tranainy indrindra amin'ny `/api/internal/media-scan-claim` amin'ny `MEDIA_SCAN_RUNNER_SECRET`, manao one-time claim nonce/lease, maka objet B2 tsy public amin'ny dedicated read-only key, ClamAV+FFprobe, SHA-256 + byte count amin'ny stream feno, ary callback HMAC amin'ny route efa misy. Ny scan-job/callback contracts PR #50 dia ampiasaina fa tsy averina noforonina.
- Tsy misy object key, URL signé, fichier, nonce, lease token na secret ao amin'ny GitHub workflow inputs, event payloads, artifacts/cache/logs. Claim file mode 0600 ao amin'ny `RUNNER_TEMP`, fafana avy hatrany rehefa voavaky; temporary media files fafana ao amin'ny `finally` sy cleanup step. Fail-closed amin'ny timeout, scan partial, signature obsolete, B2 mismatch, missing secret, replay/lease expiry na callback failure.
- Secrets ilaina rehefa ekena: Cloudflare Preview `MEDIA_SCAN_RUNNER_SECRET` (mifanaraka amin'ny GitHub Actions Secret mitovy anarana), existing Preview `MEDIA_SCAN_CALLBACK_SECRET` (atao kopia mivantana ao amin'ny GitHub Actions Secret, tsy vakina ao amin'ny chat), ary Actions Secrets `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, `B2_READONLY_BUCKET_NAME`. Ny B2 key dia tsy maintsy dedicated, iray bucket ihany, prefix `products/`, capability `readFiles` read-only; **aza mampiasa Master Key na application upload key**. Tsy voatery na tsy ilaina intsony ny `GITHUB_SCAN_DISPATCH_TOKEN`, `MEDIA_SCAN_DISPATCH` Service Binding na scanner host.
- Anti-duplication: EICAR ClamAV self-test efa vita (PR #37 nosoloina PR #50); PR #50 async scan job + callback HMAC/nonce/lease + migration 0013; PR #117 2 GiB scan/upload alignment; PR #121 expired lease recovery; PR #134 universal media MIME/upload/video metadata + callback contract; ireo rehetra ireo merged ao amin'ny main, aza averina. Ny 336/336 CI vaovao dia manamarina ny fanampiny fa tsy manaporofo scan B2.
- Privacy gate mandatory: GitHub-hosted runner dia third-party processor. Aza maka/mandefa private seller media réel raha tsy voamarina ny privacy notice/terms, seller consent/contract, processor review ary owner approval mazava. Mandra-pahatongan'izany, synthetic tests ihany; aza mamorona attestation clean na manamaivana media access. Ny user request hampiasa GitHub Actions dia tsy manala ny fitakiana privacy/consent ara-dalàna.
- Desktop Commander Pascal dia Online (10 Dec 2026), fa Android/Termux ARM64 ary quota kely sisa; tsy source of truth, tsy build/scanner host, tsy mila restart noVNC/Opera. Read-only diagnosis ihany raha ilaina. Replit Agent nesorina noho quota; aza miverina mampiasa azy. Aza mampiasa na manova Railway.
- Cloudflare Preview + D1 Preview no integration target. GitHub Actions CI/Preview deployment tsy midika fa scanner queue active na private media scanned. Production auto-deploy disabled; aza kitihina Production.
- Tazomy zero-cost; aza manampy paid plan, paid runners, auto-recharge na subscriptions. GitHub-hosted Actions minutes/quota dia voafetra; schedule hourly no default mba hitahiry quota; aza mampitombo frequency raha tsy ilaina.

## 5. Filaharan'asa raikitra (execution roadmap)
Ataovy amin'ity filaharana ity ny gates. Azo atao parallèle ny asa tsy miankina, fa aza mandingana prerequisite na manambara dingana vita tsy misy porofo.

### Phase 0 — Baseline sy anti-regression
- Hamarino ny repo/HEAD/CI/PR, Preview, D1 migrations, secrets metadata (anarana/type ihany; aza mamaky value), production risk ary docs.
- Aza averina ny scanner EICAR runner test efa vita; tsy manaporofo scan B2 izany.
- Aza averina ny migrations, lease recovery, upload 2 GiB, callback HMAC na PR fixes efa merged raha tsy misy root cause vaovao voaporofo.

### Phase 1 — Auth E2E
- Hamarino ny Google Identity Services ID-token flow, server-side JWT verification, Turnstile Siteverify ary RBAC avy amin'ny D1.
- Ny current code dia mampiasa Google ID token; aza mitaky Google Client Secret/code exchange raha tsy niova ny implementation.
- Ilay olona mampiasa ny kaonty Google ihany no manao OAuth consent sy Turnstile human challenge amin'ny navigateur azo itokisana. Avy eo, amin'ny Preview, porofoy: unauthenticated rejection, Member `/api/me` success, Member admin route 403, Admin route permissions success. Aza loguer bearer token/cookie/ID token.

### Phase 2 — Papi Sandbox E2E
- Ampiasao application Papi **Sandbox** manokana; tsy Production ary tsy misy vola tena izy.
- Env vars araka ny code ankehitriny: `PAPI_SANDBOX_ONLY=true`, secret `PAPI_SANDBOX_API_KEY`, secret `PAPI_SANDBOX_SIGNING_SECRET` (`pwhsec_` + 64 lowercase hex). Aza mamorona `PAPI_SANDBOX_APP_ID` na `PAPI_SANDBOX_BASE_URL` raha tsy hita ao amin'ny code vaovao.
- Ny kaonty Papi no mamorona application/keys ao amin'ny dashboard ary mampiditra azy mivantana ao amin'ny Cloudflare Preview secrets. Aza mangataka na mampiseho azy ireo.
- Mila approved synthetic product sy buyer/admin test fixtures ao amin'ny Preview. Test checkout success/failure/expiry/retry, idempotency, duplicate/replayed webhook, invalid signature, wrong amount/currency/provider/reference/token, provider read-back, no-unlock-before-confirmation, provider fees, commission splits, balanced ledger ary reversal.
- Aza manao live payment. Papi inbound checkout dia tsy porofo fa manohana payout/disbursement.

### Phase 3 — KYC, compliance, risk ary payout sandbox
- Farito amin'ny torohevitra ara-dalàna sy provider contract ny marketplace/payment model, KYC/AML obligations, data retention, limits, source-of-funds, PEP/high-risk checks ary outsourcing responsibilities.
- Misafidiana payout provider voamarina fa manana disbursement sandbox, beneficiary verification, signed callback/read-back, idempotency ary reconciliation. Aza mihevitra fa Papi checkout no payout API.
- Amboary secure KYC case/document workflow (private storage, encryption, least-privilege admin access, audit, retention) sy risk holds.
- Test reservation/approval/payout sandbox/failure/release/reconciliation. **Tsy misy automatic payout, real withdrawal na custody** mandra-pahazoana compliance sign-off sy alalana mazava.

### Phase 4 — Scanner privé via GitHub Actions (tsy mila host maharitra)
- Vahaolana nofidina sy ampiharina amin'ny branch `feat/github-actions-private-media-scan-20261210`: GitHub Actions hosted ephemeral runners; tsy ilaina intsony ny service scanner private host, Service Binding `MEDIA_SCAN_DISPATCH`, na PAT avy amin'ny Worker.
- Admin route `POST /api/admin/media/:id/scan-job` mamorona D1 queue job durable 24h, nonce/lease digest, audit record ary status `queued`. Ny workflow `.github/workflows/private-media-scan.yml` dia poller isan'ora + manual dispatch, ary ny job dia gated amin'ny branch main + repository variable `PRIVATE_MEDIA_SCAN_ENABLED=true`.
- Runner claim authenticated amin'ny `MEDIA_SCAN_RUNNER_SECRET`, maka ny job oldest pending amin'ny `/api/internal/media-scan-claim`, manao one-time atomic transition `pending -> running`, ary mamerina nonce/lease sy B2 object metadata. Ny replays/concurrent claims/expired jobs dia refused; tsy misy object locator/nonce/lease ao amin'ny workflow inputs.
- Scan: B2 authorization checked for exactly one private bucket, `readFiles` only, prefix `products/`; no write/delete capability. Download by B2 file name with redirect disabled; exact content-length, bytes and file size check; SHA-256 on complete stream; ClamAV full scan and fresh signatures (<=24h); FFprobe metadata for videos; HMAC callback route efa misy. Temporary claim/media files dia mode 0600/fafàna, tsy artifacts/cache.
- Config required but not yet owner-provisioned: Preview `MEDIA_SCAN_RUNNER_SECRET`, GitHub Actions same secret, existing Preview `MEDIA_SCAN_CALLBACK_SECRET` copied directly as Actions secret, Actions secrets `B2_READONLY_KEY_ID`, `B2_READONLY_APPLICATION_KEY`, `B2_READONLY_BUCKET_NAME`, and repository variable `PRIVATE_MEDIA_SCAN_ENABLED=true`. Tsy misy secret novakiana na noforonina tamin'ity implementation branch ity. Owner input only, dashboard-to-dashboard; never paste into chat.
- B2 Native API v4 auth response: `allowed` sy `downloadUrl` dia ao `apiInfo.storageApi`; `authorizationToken` dia root-level. Ny code sy tests dia mampiasa io response shape tena izy io. B2 key dedicated, single bucket, prefix `products/`, `readFiles` only; no Master Key or general upload credential.
- Tests PR HEAD `da937b7...`: GitHub Actions Linux CI #1891 push and #1892 pull_request, both 336/336 PASS; Preview deployment `55b56bc9...` all five stages success. No private file/real B2 object scanned; no scan job persisted in D1.
- Already completed and must not be repeated: EICAR runner self-test PR #37 (superseded by PR #50); PR #50 scan-job/callback HMAC/nonce/lease + migration 0013; PR #117 2 GiB full scan/upload alignment; PR #121 expired lease recovery; PR #134 universal upload/MIME/video metadata/callback contract. These are main-merged.
- Privacy gate: actual seller private objects stay BLOCKED until privacy notice/terms, seller consent/contract, third-party processor review and explicit owner approval are recorded. GitHub-hosted runner is third-party processing. Synthetic-only tests until all requirements are met. No private media was transferred.
- Fail closed: missing secrets, quota, timeout, failed B2 auth, size/hash mismatch, incomplete ClamAV/FFprobe result, old signatures, callback failure/replay, or lease expiry leaves media private/pending/error. Scan-clean does not auto-approve product; Admin moderation remains separate.
- Do not call this an operational real scanner until owner config is read-back verified, a synthetic queue smoke passes, and only after privacy gate, a controlled approved real object returns persisted HMAC attestation.

### Phase 5 — Production readiness (farany ihany)
- Rehefa vita sy voaporofo ny Auth, payment sandbox, ledger/reversal, KYC/compliance, payout sandbox, scanner, moderation, backup/recovery, monitoring, privacy/security review ary operational runbook.
- Production publish/deploy, secrets, live payments, external wallets, custody, real withdrawals/payouts, DNS, paid plans na destructive data changes dia mila alalana mazava misaraka. Tsy azo tsoahina avy amin'ny hoe vita ny tests.
- Ny deployment efa misy voamarika Production nefa tsy configured dia risk voarakitra; aza mikitika azy mandritra ny asa Preview.

## 6. Vokatra sy business rules tsy azo ovaina an-tsokosoko
1. Marketplace courses (vidéo + PDF), e-books, document packs ary dossiers.
2. Video/document counts, duration ary total size kajiana avy amin'ny metadata tena izy; tsy manual counters.
3. Seller afaka mandefa product rehefa nividy course iray farafahakeliny; public raha approved ihany.
4. Admin moderation dia afaka mijery private media amin'ny access voafehy; pending/rejected tsy public.
5. Referral link tokana GLOBAL isaky ny membre.
6. Commission amin'ny net payé aorian'ny remise; provider fees misaraka:
   - produit admin + affilié: 50% affilié / 50% admin;
   - vendeur tiers + affilié hafa: 50% vendeur / 25% affilié / 25% admin;
   - vendeur no affilié-ny: 50% vendeur / 50% admin;
   - refund/chargeback: reversal sy reconciliation.
7. Wallet hybrid: multi-currency double-entry ledger (pending/available/reserved) + external wallet connection amin'ny signing ivelany ihany.
8. Retraits: eligibility, KYC/compliance, fraud/risk, limits ary review alohan'ny payout; suspicious cases atao hold.
9. Madagascar payment targets: MVola, Orange Money, Airtel Money, card raha misy provider/legal support. Crypto dia dingana aoriana.
10. Tsy mitahiry passwords plaintext, seed phrases, private keys, OTP, API keys na secrets.

## 7. Architecture sy fiarovana
- Stack: static HTML/CSS/JavaScript, Cloudflare Pages Functions, D1 SQL migrations, Node.js tests/build. Aza manao rewrite tampoka amin'ny Next.js/TypeScript.
- Server-side authentication/RBAC/ownership, validation, private object access/signing, audit, rate limits, idempotent webhooks ary ledger invariants.
- B2 bucket private. Tsy public ACL, tsy loguer object keys/signed URLs/secrets. Tsy misy private media transfer amin'ny service tsy nankatoavina.
- D1 Preview read/write ihany raha ilaina amin'ny test voafehy; Production data tsy kitihina.
- Tsy atao production secrets, paid service, payment live, withdrawal, custody, crypto mainnet, auto payout na destructive action raha tsy nahazoana alalana mazava.

## 8. Tatitra isaky ny session
- **VITA:** files/behavior novaina.
- **TESTS:** commands, count PASS/FAIL, CI run sy SHA marina.
- **GIT:** repo, branch, HEAD, working-tree status, PR.
- **PREVIEW:** URL/environment sy HTTP status vao notsapaina.
- **BLOCKED:** root cause, evidence ary action tena ilaina amin'ny olona mampiasa ny kaonty na amin'ny fanapahan-kevitra ara-dalàna/ara-barotra.
- **NEXT:** dingana manaraka araka ny roadmap, tsy mamerina asa efa voavaha.
