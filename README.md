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

## Dépôt public et scanner GitHub — 11 décembre 2026

Ce checkpoint prévaut sur les anciens blocages de facturation et de capacité Termux ci-dessous.

- Dépôt devenu **public** sur demande explicite du propriétaire, vérifié à **16:27:48 Madagascar** par réponse GitHub puis GET anonyme HTTP 200. Aucune modification de facturation.
- **Vrai ClamAV clean/EICAR PASS sur GitHub Actions** à **16:28:33 Madagascar**: [run 48780839319, tentative 2](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48780839319), job `150008252347`, neuf étapes SUCCESS, ClamAV 1.5.5, base 28208 fraîche. Une seule relance après le changement de visibilité.
- Source exécutée `9d81c2ed90b032e8338e43623874ee8b09f9e971`; workflow/selftest/lib strictement identiques au checkpoint `25715f2fc7dab7e2373389d9d10295fe426aad59`. Le mot « Local » dans le log est un ancien libellé du script: le moteur tourne sur GitHub Ubuntu.
- Le téléphone n'est plus une cible scanner: aucun nouvel essai antivirus Termux. Voir [le runbook GitHub](docs/GITHUB_SCANNER_RUNBOOK_FR.md). Aucun média vendeur, objet B2, claim ou callback traité; les gates du workflow réel restent en place.
- Google: formulaire sécurisé ChatGPT présenté et soumis; Google a ensuite affiché « Something went wrong ». Pas de succès de connexion/Admin revendiqué; reprise humaine dans ce même navigateur nécessaire. Tests ciblés Auth/Admin 49/49 et scanner simulé 15/15 PASS.
- Cette reprise ne modifie que la documentation. Main non fusionné, application Preview `87365b30...` inchangée. Détails et limites dans [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Checkpoint actuel — 11 décembre 2026, PR #170

Ce checkpoint prévaut sur les états historiques ci-dessous. Code applicatif déployé [`87365b30b12c801cfbc0d7c076d6b6f69339180f`](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/commit/87365b30b12c801cfbc0d7c076d6b6f69339180f): coordonnées du responsable fournies par l'utilisateur intégrées aux drafts notice/consentement `draft-2`, versions UI/serveur alignées; contrôles de consentement, upload, auth et configuration conservés. **450/450 tests locaux PASS**, dont **20/20** pour le préflight local corrigé. La CI [48785852949](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48785852949) reste refusée avant toute step: annotation actuelle « paiements du compte ou limite de dépenses », cause précise non distinguée. Aucun changement de facturation.

[Preview stable](https://scan-mainline-preview.academie-numerique-preview.pages.dev): déploiement **`6836934e-182b-4658-8de9-5c90aa2e473c`**, SUCCESS à **15:49:55 Madagascar**. À **15:51:57**, readiness authentifiée **200 JSON, 25 checks / 13 blockers / ready=false**; quatre checks B2 vrais, versions `draft-2` exactes, contrôle par fichier vrai, scanner false. App.js 200 et hash vérifié. Les records de gouvernance, rétention, base juridique, procédures des droits et revue du processeur restent à compléter; identité/contact ne sont plus manquants.

Le Worker Preview est corrigé et relu exact, sans changement de namespace/config. Le diagnostic Termux final reconnaît Android/Node 26.4.0, ClamAV/FFprobe et la base fraîche; **~870 MiB disponibles et ~5,07 GiB temporaires** restent sous les budgets conservateurs du projet (4/6 GiB). Le préflight est bloqué, aucun verdict antivirus. Les scans GitHub restent réservés aux fixtures synthétiques; aucun média vendeur réel n'est traité.

Les autorisations techniques demandées sont accordées. Google/Admin E2E attend la connexion humaine; dernière lecture navigateur NON CONNECTÉ, bouton Google normal, handoff préservé. PR #170 draft/non fusionnée, main inchangée; workflow/script du cycle récurrent absents de main, audits effectués ponctuellement. Production et paiements désactivés. Voir [PROJECT_STATUS.md](PROJECT_STATUS.md) et [le runbook local](docs/LOCAL_SCANNER_RUNBOOK_FR.md).

## Reprise du 11 décembre 2026 — PR #170

Consulter le dernier checkpoint de [PROJECT_STATUS.md](PROJECT_STATUS.md) pour les preuves actuelles. L'origine OAuth stable atteint le formulaire Google; login/Turnstile/Admin restent à vérifier. Le Preview stable et le Preview PR servent des versions/configurations différentes. Le scanner local trouve désormais ses signatures avec un chemin explicite, mais son essai synthétique réel a expiré sans verdict; aucun fichier vendeur n'est autorisé au scan.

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

# Académie Numérique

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

# État vérifié courant — 10 décembre 2026, 08:14 UTC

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

# État vérifié courant — 10 décembre 2026, 08:12 UTC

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

# État vérifié courant — 10 décembre 2026, 08:07 UTC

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

# Checkpoint opérationnel — 10 décembre 2026, 08:01 UTC

> Ce snapshot prévaut sur les notes historiques plus bas. Voir `PROJECT_STATUS.md`, `CHATGPT_PROJECT_INSTRUCTIONS.md` et `PARALLEL_ORCHESTRATION_RUNBOOK.md` pour les preuves détaillées et l'ordre d'exécution.

- **GitHub main** inchangé : `a9c68a2b68b5a4a496521a391a5f84148ff53881`. Branche scanner dédiée : `feat/github-actions-private-media-scan-20261210`; HEAD au checkpoint : `da937b712e799cfd8f9a6b16ff407e33cf975a67`; 66 commits ahead, 0 behind; PR #142 OPEN/Draft, mergeable, non mergée.
- **GitHub Actions Linux CI #1891 push et #1892 pull_request**, SHA `da937b712e799cfd8f9a6b16ff407e33cf975a67`: **336/336 tests PASS**, 0 fail pour les deux; SQLite/ledger, JS syntax checks et build success.
- **Cloudflare Preview** deployment `55b56bc9-f19b-48fe-b3dc-6e2af33c08ce`, `https://55b56bc9.academie-numerique-preview.pages.dev`, commit `da937b7...`, all five stages `success`. Pas de Production change; authenticated E2E et scanner B2 réel non testés.
- **Scanner:** GitHub Actions hosted ephemeral runner + D1 queue + authenticated one-time claim + ClamAV/FFprobe + SHA-256/bytes + existing HMAC callback. B2 v4 `apiInfo.storageApi.allowed/downloadUrl` parsing is fixed; dedicated read-only key scope is enforced. **Aucun scanner host/service Binding/PAT ilaina**. Schedule hourly + manual dispatch, gated par `PRIVATE_MEDIA_SCAN_ENABLED=true` sur `main`; variable non activée.
- **Owner setup pas encore confirmé:** Preview runner secret, Actions secrets (runner secret, callback secret existant, B2 dedicated read-only key ID/application key/bucket), repository variable. Ne jamais coller les valeurs dans chat.
- **Quota:** hourly = environ 720 déclenchements schedule/mois; les minutes dépendent de chaque exécution. Aucun paid runner, auto-recharge ou dépense additionnelle.
- **Privacy/legal gate:** aucun média vendeur privé envoyé à GitHub Actions; GitHub est un processeur tiers. Notice/terms, consentement vendeur, processor review et approval explicite requis avant tout transfert réel.
- **Déjà résolu et non répétable:** PR #37 EICAR test (remplacée par #50), PR #50 scan-job/callback HMAC/nonce/lease + migration 0013, PR #117 2 GiB scan alignment, PR #121 expired lease recovery, PR #134 universal upload/MIME/video metadata/callback contract.
- D1 Preview reste inchangée par cette branche; 0 scan jobs/inspections au dernier audit SELECT-only. Aucun B2 object read, D1 write, secret access, paiement réel, wallet move, payout, merge ou Production deploy.
- PR #142 reste Draft/open et non mergée; PR #140/#141 sy PR #5 tsy novaina.

---

# Checkpoint opérationnel — 9 décembre 2026, 20:06 UTC

> Les preuves détaillées et les gates restent dans PROJECT_STATUS.md.

- Main au début du checkpoint : 1c275fd7f32dec9d916045aa6fe8aa5262363d09; PR #137 et #138 fusionnées.
- CI main #1758 / 48393264536 : 322/322 PASS, 0 fail; migrations/ledger, JS syntax, build OK.
- Preview applicatif réellement smoke-testé avec Cloudflare Browser Run : https://be565a61.academie-numerique-preview.pages.dev. Home 200; /api/health 200 (D1/B2 configured, scanner/dispatch not-configured, payments disabled); /api/products 200 mais items=[]; /api/me 401; /api/admin/moderation 401; /api/config 200 (Papi Sandbox false, BSC false).
- Main commit n'a pas de Preview success confirmé; main deployment entry b163e7ff marquée environment=production reste queued/idle avec production_deployments_enabled=false. L'ancien da1f1528 est toujours non-configuré et intouché.
- D1 Preview migrations 0001–0019; users=2 KYC not_started; product/media 1 rejected chacun; aucune inspection/scan/purchase/Papi attempt/wallet transaction/withdrawal. SELECT-only, changed_db=false, rows_written=0.
- BLOCKED : Auth E2E (Google consent/Turnstile non terminé), Papi Sandbox E2E (credentials absentes + aucun produit approved), KYC/payout (dossier/provider/limites absents), scanner privé (binding/service ClamAV+FFprobe/B2 readonly key absents).
- Live View Browser Run éphémère créé avec allowlist de domaines Académie Numérique + Google Identity + Turnstile, 5 min; token non stocké. Human sign-in/challenge non effectué.
- PR #5 seller storage billing reste Draft/non-mergeable et non approuvée; pas de merge/cron/auto-debit.
- Aucun secret lu, fichier privé transféré à un runner, paiement réel, mouvement wallet, payout, plan payant ou Production config changé.

---
# Checkpoint opérationnel — 9 décembre 2026, 20:00 UTC

> Ce checkpoint remplace le résumé précédent. Les détails E2E, les preuves et les blocages se trouvent dans PROJECT_STATUS.md.

- GitHub main : c82d110924c512ec94c212c1358bdfe2f62acc10; PR #137 fusionnée.
- GitHub Actions #1750 / 48391687303 sur ce SHA : 322/322 tests PASS, 0 fail; migration/ledger, JS syntax et build SUCCESS.
- Dernier Preview véritablement déployé avec succès : https://be565a61.academie-numerique-preview.pages.dev (ancienne branche documentaire, commit 0ed9208...). Aucun Preview réussi confirmé pour main c82d110.
- Cloudflare a créé l'entrée main b163e7ff... comme environment=production, mais stage queued/idle; production_deployments_enabled=false. Ce n'est pas un déploiement exécuté. L'ancien da1f1528 reste non configuré et intouché.
- D1 Preview migrations 0001–0019; users=2 KYC not_started, product=1 rejected, media=1 rejected; 0 inspections, scan jobs, purchases, Papi attempts, wallet transactions et withdrawals. Audit SELECT-only, changed_db=false, rows_written=0.
- Gates BLOCKED : Auth E2E (human Google consent/Turnstile non effectué), Papi Sandbox E2E (credentials Sandbox absentes et aucun produit approved), KYC/compliance/payout (KYC/provider/risk limits non définis), scanner privé (Service Binding, ClamAV/FFprobe privé et clé B2 read-only absents).
- PR #5 seller storage fee reste Draft/non mergeable; misy auto-debit MGA wallet sy diversion de commission tsy mbola nekena. Tsy atao deploy/cron/activation.
- Tsy misy secrets novakiana, media privé nafindra tamin'ny runner, real payment, wallet movement, payout, paid plan, na Production config novaina.
- Custom Cloudflare Agent tsy noforonina: tsy manala Google consent/Papi app prerequisites/KYC legal decisions na scanner host; raha hatsangana any aoriana, secrets Worker bindings ihany, tool allowlist sy audit.
- Mada Commander personal plugin exists but not installed in ChatGPT; Desktop Commander Pascal online device is Android/Termux and not used; Opera content/screenshot timed out.

---
# Checkpoint opérationnel — 9 décembre 2026, 19:35 UTC

> Ce checkpoint remplace les résumés plus anciens de ce README. Le détail des blocages, des ressources et des preuves figure dans `PROJECT_STATUS.md`.

- GitHub `main` reste au HEAD `93c8f2c8b270af7a9725f396244026976278fa26`; la documentation mise à jour est dans PR #137 (Draft, non fusionnée), branche `docs/chatgpt-project-instructions-refresh-20261209`, HEAD `6b5a7d143a66424355a74aeb9b9e49aefcfbd475`.
- GitHub Actions #1745 sur le HEAD PR : **322/322 tests PASS, 0 fail**; migrations/ledger, JS syntax et build SUCCESS.
- Cloudflare Pages Preview pour ce HEAD : `https://452dee4f.academie-numerique-preview.pages.dev`, deployment `452dee4f-610a-403b-878a-b2d924c374df`, toutes les étapes SUCCESS à 19:37:01 UTC. Le smoke HTTP/browser de ce deployment n'est pas encore confirmé. Smoke HTTP/browser du nouveau deployment non confirmé.
- D1 Preview migrations 0001–0019; users=2 KYC `not_started`, product=1 rejected, media=1 rejected; zéro achat/Papi attempt/scan job/wallet transaction/withdrawal. Contrôles D1 SELECT-only, `changed_db=false`, `rows_written=0`.
- Gates encore BLOCKED : Auth E2E (consentement + challenge humain), Papi Sandbox E2E (credentials Sandbox absents et aucun produit approved), KYC/compliance/payout (provider/règles/limites absents), scanner privé (Service Binding, service ClamAV/FFprobe et clé B2 read-only absents).
- Pas de téléphone/Termux, données privées transférées, secrets lus, paiements réels, mouvements wallet, plan payant ou modification Production.
- Le déploiement historique étiqueté Production `da1f1528` demeure non configuré et inchangé; `production_deployments_enabled=false`.

---

# Académie Numérique — état opérationnel le plus récent (9 décembre 2026, 18:30 UTC)

> **Correction Production (9 décembre, 18:36 UTC) :** Cloudflare a un ancien déploiement ad_hoc marqué `production`, créé le 8 décembre depuis le commit `3dba2b9...`: `https://da1f1528.academie-numerique-preview.pages.dev`. GET vérifié : homepage 200, health 200 mais D1/B2 `not-configured`, products 503 (DB binding absent), routes auth 503. `production_deployments_enabled=false` bloque les nouveaux déploiements automatiques; cela ne supprime pas ce déploiement historique. Il n'est pas prêt à la production et n'a pas été modifié. Voir `PROJECT_STATUS.md`.

> Ce checkpoint prévaut sur les anciens snapshots conservés plus bas. Source de vérité : dépôt GitHub privé, code/migrations, CI, configuration Cloudflare Preview et vérifications D1/HTTP datées.

- Dépôt : `pascalnanousympathie-alt/digital-learning-marketplace`; branche `main`; HEAD contrôlé `b868bcf65c4a38444868903cd7c9652dcf7b56ab`.
- PR #121 (lease recovery), #122 (UI premium), #125 (PWA/responsive) et #134 (upload média universel/callback scanner) fusionnées. PR #134 : merge `b16f8e5...`, 27 fichiers, 75 commits.
- CI main #1720 / run `48371189320` sur le HEAD exact : **322/322 tests PASS, 0 fail**; migrations/ledger, syntaxe JS et build PASS; `Build OK`.
- Pages Preview : `https://62e5b883.academie-numerique-preview.pages.dev`, cinq étapes Cloudflare SUCCESS. Smoke HTTP Termux le 9 décembre à 18:30 UTC : home 200, health 200, products 200 (`items=[]`), routes privées sans identité 401. Ce n'est pas un E2E authentifié.
- Cloudflare project `academie-numerique-preview` : source GitHub correcte, Preview activé, `production_deployments_enabled=false`. Aucun déploiement Production autorisé.
- D1 Preview `digital-learning-marketplace-preview`, migrations 0001–0019. 2 users (KYC not_started), 1 product rejected, 1 media rejected; 0 inspections, scan jobs, multipart uploads, purchases, Papi attempts, wallet transactions et withdrawals. Foreign-key check vide; SELECT-only, 0 écritures.
- Scanner réel **BLOCKED** : pas de binding `MEDIA_SCAN_DISPATCH`, service privé ClamAV/FFprobe ni clé B2 scanner dédiée read-only. Le callback HMAC n'est pas un moteur antivirus; pending/rejected restent privés.
- Auth E2E **BLOCKED** : code OIDC/Turnstile testé, mais login/consentement/challenge humain non exécuté.
- Paiement E2E **BLOCKED** : intégration Papi Sandbox et tests synthétiques présents, mais compte/credentials sandbox manquants; BNB désactivé, paiements réels désactivés.
- Retraits **BLOCKED** : KYC non commencé, limites/compliance/payout sandbox absents; aucun payout automatique ou réel.
- Seule PR ouverte : #5 seller-storage billing, Draft/non activée. Ne pas activer cette facturation.
- Checkout Termux local toujours sur `work/commission-ledger-bsc`, HEAD `1863d565...`, clean; checkout distinct de GitHub `main`, laissé intact.
- Aucun secret lu, aucun média privé envoyé à un tiers, aucun mouvement financier, aucune offre payante ni changement Production durant cette session. Un ancien déploiement ad_hoc marqué Production existe, mais son D1/B2/auth sont non configurés; il n'est pas prêt et reste inchangé.

## Exécution restante
1. Utiliser `docs/CLOUDFLARE_AGENT_PROMPT.md` pour le diagnostic Preview et l'étude scanner privé réellement gratuit.
2. Effectuer OAuth/Turnstile manuellement via le propriétaire, puis finir le smoke authentifié.
3. Configurer Papi Sandbox et terminer les tests de checkout sans argent réel.
4. Fermer les gates KYC/compliance/risk/limits avant toute phase de retrait.
5. Garder les médias non inspectés privés et toute action financière/Production désactivée jusqu'à revue/autorisation distincte.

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

# Plateforme de formation numérique

## État vérifié — 9 décembre 2026

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; `main` = `f041d24d8fc5e63b72a64a48e503b40c4936422e` au checkpoint. PR #117, #121 et #119 sont merged; PR #118 (UI premium) reste ouverte; PR #120 (logo/manifest PWA) reste ouverte et empilée sur #118.
- PR #121 : CI préalable **301/301 tests PASS**; check-run post-merge #48330405862 `completed/success` avec suite, invariants SQLite/ledger, syntaxe JS et build terminés avec succès.
- D1 Preview migrations 0001–0017; lecture seule : users=2, product=1 rejeté, media=1 rejeté, purchases=0, wallet transactions=0, withdrawals=0, Papi attempts=0, scan jobs=0. Les deux utilisateurs ont KYC `not_started`.
- Preview : Google Client ID et Turnstile sitekey configurés par métadonnées; aucun `PAPI_*` ni limite de retrait configurés. Aucun service binding `MEDIA_SCANNER`/`MEDIA_SCAN_DISPATCH`; le secret callback est présent par nom/type, valeur non lue; clé B2 scanner read-only dédiée absente.
- Opera Browser Connector : list_tabs, navigation et history ont expiré après 30 s. Les outils disponibles ne permettent pas click/type/upload. Les tests d'authentification interactive et d'upload B2 restent donc non vérifiés.

> Ce résumé vérifié du 9 décembre prévaut sur les snapshots historiques conservés plus bas.

---

Prototype autonome, sans Replit Agent ni dépendance de build externe.

## État vérifié — 8 décembre 2026, après CI #1446

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`.
- Main `f8ed9b95124e18bce8079fa5137863c9389cc9f8`; PR #114 Papi Hosted Checkout fusionnée le 8 décembre à 15:27:44 UTC.
- CI main #1427 SUCCESS. PR #114 #1425/#1426 : 296/296 tests PASS. PR #115 (sync Preview) et PR #116 (docs) restent open/mergeable, CI #1428/#1438 SUCCESS. PR #117 (alignement upload/scan) reste open/mergeable; CI #1446 : **298/298 tests PASS**, invariants migration/ledger, syntaxe JS et build SUCCESS. Aucun PR n'est fusionné pour l'instant.
- Branche preview : `01e4219a843567716b5fb0c50e15200d7ff77bd4`, encore en retard sur les changements Papi. Le dernier PR Preview Papi vérifié `fe72ac66-80ab-497a-b3bf-66e4ccc3b100` a toutes ses étapes de déploiement SUCCESS, mais le test HTTP direct n'a pas été confirmé.
- Production deployments désactivés. Aucun déploiement ou configuration Production.
- Smoke navigateur PR Preview : homepage chargée; `/api/health` = `ok:true`, D1/B2 configured, scanner/dispatch not-configured, payments disabled; `/api/config` confirme Papi/BSC désactivés; `/api/products` renvoie `items:[]`; `/api/me`, `/api/admin/moderation`, `/api/me/wallet` sans token demandent l'authentification. Google Sign-In et Turnstile sont visibles mais aucun login/CAPTCHA réel n'a été effectué. 0 produit approuvé dans le catalogue.
- D1 Preview : migrations `0001`–`0014` appliquées; `0015`–`0017` testées en SQLite CI seulement, pas encore appliquées à D1. Comptes read-only : 2 users, 1 product, 1 media asset, 0 inspections/jobs/uploads/achats/wallet transactions/retraits, 1 referral code, 0 seller-storage invoices.
- Papi Hosted Checkout est fusionné dans main pour MVola, Orange Money, Airtel Money et BRED. Il reste désactivé : aucune application Papi Sandbox dédiée ni secrets Preview requis (`PAPI_SANDBOX_ONLY`, `PAPI_SANDBOX_API_KEY`, `PAPI_SANDBOX_SIGNING_SECRET`). Aucun achat sandbox E2E ou paiement réel. Le code impose signature HMAC/replay, read-back provider, idempotence, commissions sur net payé et frais provider séparés.
- Refund/chargeback Papi : réconciliation admin sur preuves externes; pas de remboursement API ou de transfert automatique.
- BNB désactivé (`BSC_CHECKOUT_ENABLED=false`); retrait/KYC/risk/payout non configurés; seller billing PR #5 Draft/non approuvée.
- Bucket Preview `academie-numerique-private` précédemment listé `allPrivate`; secrets non lus. Aucune opération B2 sur objets pendant cette vérification.
- Scanner média non opérationnel : le scan-job/callback HMAC et migration 0013 existent déjà (PR #50 fusionnée); PR #117 a aligné upload/scan à 2 GiB; PR #121 corrige les leases expirés (301/301 CI PASS, PR ouverte). Le secret `MEDIA_SCAN_CALLBACK_SECRET` est présent dans Preview (type `secret_text`, valeur non lue). Manque encore le Service Binding `MEDIA_SCAN_DISPATCH`, le service scanner privé et la clé B2 read-only dédiée. Le test GitHub Actions EICAR de PR #37 a déjà réussi mais ne scanne pas un objet B2; ne pas le répéter comme solution ni transférer des médias privés à un runner/tiers sans consentement explicite.
- Google OIDC/RBAC/Turnstile sont codés mais login réel, Siteverify et tests navigateur authentifiés ne sont pas prouvés.
- Desktop Commander Pascal est Online. Le worktree Termux `~/learning-marketplace` est sur `work/commission-ledger-bsc`, HEAD `1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8`, propre et synchronisé avec son upstream local; il est toutefois distinct du `main` GitHub. La consommation mensuelle Desktop Commander est à 82 %. `PARALLEL_ORCHESTRATION_RUNBOOK.md` reste absent du dépôt (404).
- Aucun mouvement financier, paiement réel, retrait, payout, seller billing, migration distante 0015–0017, changement Production ou secret affiché.

## Prochaines phases

1. Scanner privé fiable : clamd EICAR/exit code, limites 2 GiB, service persistent, B2 read-only key, dispatcher et callback HMAC.
2. E2E Google Sign-In, Turnstile, `/api/me` et matrice RBAC.
3. E2E multipart B2, scan complet, modération et accès acheteur.
4. Application Papi Sandbox dédiée, secrets saisis directement dans Cloudflare Preview, merge/sync PR #115 puis migrations 0015–0017 et E2E sandbox.
5. Vérification ledger/commissions/reversal avec transactions synthétiques.
6. Définir gates KYC/compliance/risk/limits et payout sandbox.
7. Définir seller-storage pricing/quota/disputes avant PR #5.
8. Revue sécurité finale; Production uniquement après accord explicite et fermeture des gates.

## Fonctionnalités implémentées


- Catalogue connecté à GET /api/products pour afficher les produits approuvés et leurs statistiques agrégées côté serveur (pagination par pages de 50, avec recherche et filtres côté serveur); mode de démonstration local explicitement signalé si Pages Functions/D1 ne répond pas.
- Fiches produit avec statistiques calculees depuis les objets media.
- Soumission vendeur via API D1 et profil membre, après au moins un achat payé d'un produit approuvé comprenant une vidéo approuvée (nécessite Pages Functions + D1 configurés); un e-book/document seul ne suffit pas.
- Modération via API protégée, rôles attribués depuis D1. Formulaire vendeur relié à la création de proposition et à l’upload privé multipart de tous formats (blocs adaptatifs 8–64 MiB, jusqu’à 10 000 blocs, plafond de 2 Gio); le serveur déduit le MIME des signatures binaires, et les formats inconnus sont stockés comme `application/octet-stream`. Les nouveaux objets utilisent des clés UUID sans extension fournie par le client; nécessite D1 Preview et les migrations 0003/0018/0019. Le Preview courant utilise l’adaptateur S3 privé Backblaze B2; le binding R2 reste une compatibilité de code, mais R2 n'est pas activé sur le compte Cloudflare. Voir BACKBLAZE_B2_SETUP.md.
- Un code de parrainage unique créé côté serveur par membre; les codes valides sont associés à une commande crypto au moment du checkout, avec rejet du code inconnu ou de l'auto-parrainage.
- Calcul des commissions sur le net apres remise; frais du prestataire separes.
- Wallet MGA consultable en lecture seule via le ledger D1. Les commissions 50/50 et 50/25/25 sont calculées sur le net payé, les frais prestataire restent séparés et les reversals BSC/Papi sont audités. Le support Papi sandbox est en Draft PR #114; il reste désactivé sans credentials d'une application sandbox et sans migrations 0015–0017 appliquées à Preview. La dernière CI du PR valide 296/296 tests, mais ne prouve pas une transaction sandbox réelle, un scan privé B2, Google Sign-In ou la readiness Production.
- Paiements reels, retraits, KYC et custody desactives.
- Schéma D1 et Pages Functions pour Google OIDC, catalogue public, soumissions vendeur et modération.

**Validation technique du PR #114 (2026-12-08)** — CI #1422/#1423 SUCCESS, 296/296 tests. Ces tests/SQLite migrations sont isolés et ne signifient pas que les migrations 0015–0017 sont appliquées à D1, ni qu’un paiement sandbox réel, un scan privé B2, Google Sign-In/Turnstile ou la readiness Production sont validés.

## Lancer localement

- `npm run test`
- `npm run build`
- `npm run dev`

Ouvrir ensuite `http://127.0.0.1:4173`.

## Hébergement actuel et limites de coût

Le déploiement de Preview utilise Cloudflare Pages + Pages Functions + D1 + un bucket privé Backblaze B2. L'adaptateur Cloudflare R2 existe, mais R2 n'est pas activé sur le compte; ne pas l'activer uniquement pour suivre une ancienne cible documentaire. Les offres gratuites ont des quotas/limites susceptibles d'évoluer. Aucun plan payant ni auto-recharge n'est configuré; vérifier les limites officielles avant d'ajouter un service.

## Sécurité

Ce projet n’est pas prêt pour la production. Le checkout BNB reste désactivé par défaut. Sa confirmation RPC exige HTTPS, timeout 10 s, réponses JSON bornées à 256 KiB et validation JSON-RPC stricte; les gates `BSC_CHECKOUT_ENABLED` et `BSC_LIVE_PAYMENTS_APPROVED` restent obligatoires. Aucun paiement réel, retrait, wallet movement, migration Production, billing activation ou publication Production n'est autorisé.

Le cycle média comprend un nettoyage multipart admin borné avec leases/retry/orphan review, une purge admin explicitement confirmée des médias rejetés avec contrôle des achats et audit/retry, et une inspection asynchrone fail-closed. Les migrations 0010–0013 sont appliquées uniquement au D1 Preview. La migration 0012 exige une attestation de scan complet (bytes_scanned égal à la taille exacte, scan_complete=true, limits_exceeded=false); la migration 0013 ajoute les jobs asynchrones immuables et le callback HMAC à usage unique. Les bindings `MEDIA_SCANNER` et `MEDIA_SCAN_DISPATCH`, le service scanner et une clé B2 dédiée read-only pour le scanner ne sont pas configurés. Le secret callback `MEDIA_SCAN_CALLBACK_SECRET` est présent dans Preview (type `secret_text`, valeur non lue). L'inspection échoue donc fermée et les médias restent privés/pending; la migration 0013 n'est pas un moteur antivirus. Aucun fichier réel n'a été soumis au scanner et aucune purge B2 réelle n'a été exécutée.

Voir [MEDIA_SECURITY_OPERATIONS.md](MEDIA_SECURITY_OPERATIONS.md) et [PRIVATE_MEDIA_LIFECYCLE_PLAN.md](PRIVATE_MEDIA_LIFECYCLE_PLAN.md) avant toute ouverture des uploads vendeurs. Ne jamais stocker les mots de passe en clair, les seed phrases, les clés privées, les OTP ou les secrets.

## Authentification et RBAC côté serveur — socle technique

Un premier socle Google OpenID Connect est présent dans les Pages Functions. Il ne transforme pas encore l'interface statique en application prête pour la production.

- `GET /api/me` accepte un jeton Google ID signé dans `Authorization: Bearer ...`. Après validation cryptographique, un compte D1 est créé au premier accès avec le rôle `member`. Un rôle déjà stocké dans D1 n'est jamais remplacé par une valeur venant du navigateur.
- `POST /api/products` exige une identité Google vérifiée. Un membre doit avoir au moins un achat `paid` d'un produit `approved` contenant une vidéo `approved` dans D1; seul le rôle `admin` attribué dans D1 peut soumettre un contenu sans achat. Toute proposition, y compris le bootstrap admin, reste `pending` et reçoit une entrée d'audit distincte (`admin_bootstrap_product_created`); le navigateur ne peut pas déclarer lui-même un achat payé.
- `GET /api/admin/moderation` est réservé aux rôles `moderator` et `admin` définis dans `users.role`. Il renvoie les métadonnées des propositions en attente, jamais les clés des objets privés.
- `POST /api/admin/moderation` enregistre une approbation ou un refus dans un lot D1, synchronise le statut des médias et ajoute un événement de modération. Un motif est obligatoire pour un refus.

Les nouveaux comptes commencent avec le rôle `member`. Les promotions `moderator`/`admin` doivent être faites uniquement par un opérateur autorisé directement dans D1, jamais depuis une requête web. Le rôle admin provient de D1 après validation du jeton Google; les claims du navigateur ne peuvent pas accorder ce rôle. Le Client ID OAuth est public, tandis que l'ID token reste en mémoire et doit être renouvelé après un rechargement. `npm run dev` sert uniquement les fichiers statiques et ne démarre pas les Pages Functions.

La consultation privée est implémentée côté API et interface. Le Preview dispose du binding D1 `DB` et de secrets B2 chiffrés; leur authentification réelle et le cycle upload→lecture→modération→téléchargement restent à valider. Le Client ID OAuth Web public et la configuration Turnstile sont présents en Preview. Le login Google réel, le challenge Turnstile réellement validé et la session authentifiée restent toutefois non testés; leur présence en configuration ne prouve pas leur fonctionnement. Ne jamais présenter ce socle comme une authentification de production, et ne jamais stocker de jeton, mot de passe, seed phrase ou clé privée dans `localStorage`.
- `GET /api/admin/media/:id` permet uniquement aux rôles `moderator` et `admin` de lire en flux un média encore `pending` depuis le stockage privé B2 S3-compatible du Preview. Le serveur ne renvoie jamais la clé de l’objet privé; PDF/MP4/WebM peuvent être prévisualisés, les autres formats sont servis comme pièces jointes `application/octet-stream` avec `nosniff` et une politique CSP restrictive.
- L’interface de modération affiche chaque média en attente avec une prévisualisation réservée aux PDF/vidéos sûrs et un téléchargement protégé pour les autres formats. Le navigateur utilise `fetch` avec le jeton Google en mémoire, affiche le Blob dans une boîte de dialogue et révoque l’URL locale à la fermeture. Le bouton n’est disponible que pour les médias `pending` dont le MIME est autorisé.
- Le formulaire vendeur crée d’abord la proposition puis transfère les fichiers un par un vers `POST /api/products/:id/media`. Tous les formats sont acceptés jusqu’à 2 Gio; le MIME déclaré par le navigateur n’est jamais considéré comme fiable. Les échecs conservent l’identifiant du dépôt et la progression en mémoire pour reprendre sans créer de proposition doublon; le navigateur n’enregistre ni jeton ni fichier dans le stockage persistant.

### Bibliothèque des achats

- `GET /api/me/wallet` fournit au membre connecté le solde MGA calculé depuis le ledger double-écriture `posted`, les commissions encore `pending`, les retraits réservés et les 20 derniers mouvements comptabilisés. Les chiffres simulés du tableau de bord ont été supprimés. Cette API est en lecture seule hors création d’identité par le middleware d’authentification; elle ne crédite aucun fonds et n’active ni dépôt, ni transfert, ni retrait.
- `GET /api/me/purchases` renvoie uniquement les achats `paid` du membre connecté, pour les produits approuvés et leurs médias approuvés.
- `GET /api/purchases/:purchaseId/media/:mediaId` vérifie côté serveur le propriétaire, l'état payé de l'achat, l'approbation du produit et du média avant de lire le fichier dans le bucket privé B2 S3-compatible du Preview. `?download=1` demande une réponse en pièce jointe.
- L’espace membre affiche les contenus débloqués avec consultation PDF/vidéo et téléchargement en pièce jointe des autres formats approuvés. Les fichiers restent privés; aucune clé d'objet privé ou URL publique n'est exposée.
- Le déblocage dépend de `purchases.status = 'paid'`. Le endpoint BNB `POST /api/crypto/confirm` vérifie le reçu on-chain et utilise les migrations `0005`/`0006` pour la comptabilisation atomique des commissions dans le ledger MGA. Ces migrations sont appliquées au D1 Preview uniquement; elles ne sont pas appliquées à Production. Les routes restent bloquées tant que `BSC_CHECKOUT_ENABLED` n'est pas exactement `true`; aucun paiement live ni migration Production n'a été effectué. Un client ne peut pas marquer son achat payé depuis le navigateur.


### Checkout crypto BNB Chain — préparation, non activée
- `POST /api/checkout` crée une commande en attente et une cotation MGA vers Binance-Peg BSC-USD sur BNB Smart Chain (chain ID 56, contrat `0x55d398326f99059fF775485246999027B3197955`, 18 décimales). Taux `MGA_PER_USDT`, adresse de réception `BSC_PAYMENT_WALLET`; cotation valide 15 minutes.
- La migration `0005_bsc_crypto_payments.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Les routes webhook mobile money sont désactivées.
- `POST /api/crypto/confirm` vérifie le reçu BSC, le contrat, l’expéditeur, le destinataire, le montant BEP-20 exact et 12 confirmations avant de marquer l’achat payé. Le frontend inclut Connect Wallet EIP-1193 et le changement vers BNB Chain.
- Le catalogue est relié au devis BNB, à l'envoi BEP-20 après clic explicite et approbation dans le wallet, puis à la confirmation on-chain manuelle. Les tests backend, la syntaxe du navigateur et le build sont CI-verified; le feature flag reste désactivé et aucune transaction réelle ni déploiement n'a eu lieu.


### Public product detail
- `GET /api/products/:id` returns only approved products and approved media metadata; private B2 object keys are never exposed.
- The catalogue's **Découvrir** action opens a product detail dialog. The dialog can request a BNB quote, prepare an explicit wallet transfer and submit the transaction hash for server confirmation. The API still rejects checkout unless `BSC_CHECKOUT_ENABLED` is exactly `true`; no transfer is initiated automatically.

### Commissions et wallet — code validé CI, activation bloquée
- La répartition serveur reprend les règles testées du domaine: vendeur/affilié/admin 50/25/25, 50/50 sans affilié, 50/50 si le vendeur est son propre affilié, et 50/50 affilié/admin pour un contenu appartenant à un admin.
- La confirmation BNB ajoute les écritures de commission et les écritures wallet débit/crédit équilibrées dans le même batch D1 que le passage de l'achat à `paid`. Chaque écriture est idempotente et conditionnée à la transition effective de l'achat.
- La migration `0006_commission_wallet_posting.sql` crée le compte de compensation système gelé et est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. La CI `main` la plus récente est le run #512 (157/157 tests). Les remboursements/chargebacks sont implémentés comme inversions comptables uniquement, sans remboursement crypto externe.

- `GET /api/me` provisionne et renvoie le code de parrainage personnel; `POST /api/checkout` peut enregistrer une attribution validée sur la commande en attente. La commission correspondante n'est comptabilisée qu'après confirmation BNB vérifiée et reste bloquée par défaut.

### Remboursement et chargeback — inversion comptable uniquement
- `POST /api/admin/purchases/:id/reverse` est réservé à l'admin, exige une décision `refund` ou `chargeback` et un motif documenté. Il révoque l'accès au contenu et inverse les commissions disponibles par écritures MGA équilibrées; l'index `reversal_of` et les clés d'idempotence empêchent les doublons.
- Les débits sont refusés si le solde disponible (après réservations) est insuffisant; un trigger D1 empêche aussi les soldes membres négatifs en cas de concurrence. Cette opération ne rembourse pas les tokens sur la blockchain et n'exécute aucun transfert externe.


### Reprise des paiements BNB
- `GET /api/me/checkouts` renvoie uniquement les commandes en attente du membre authentifié; les données sensibles de commande et les clés internes ne sont pas exposées.
- Après confirmation explicite de l'envoi dans le wallet, le navigateur soumet immédiatement le hash et l'adresse publique à `POST /api/crypto/confirm`; le serveur les enregistre dans D1 avant le polling RPC. Une reconnexion Google permet ensuite de récupérer les suivis dans **Mon espace**.
- La migration `0007_checkout_resume.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Aucun token Google, seed phrase ou clé privée n'est conservé dans le navigateur ou dans cette migration.


### Validation historique de la reprise checkout — 2026-12-03
- Le commit de reprise `2ab50db7855e83e76d7f403084e5d26d22d0efd8` a passé le CI GitHub Actions PR run #145: 101/101 tests, syntaxe navigateur et build PASS.
- Les tests couvrent la persistance du hash/adresse wallet expéditeur, la protection contre le remplacement de transaction/wallet et la récupération des commandes pending après ré-authentification.
- État actuel des migrations: `0007_checkout_resume.sql` est appliquée au D1 Preview uniquement; elle n'est pas appliquée à Production. Aucune activation BNB, transaction réelle ou publication n'a eu lieu.

### Google Sign-In — état actuel (2026-12-07)
- Le Client ID précédemment configuré a été retiré de Wrangler et des variables Cloudflare Preview, car son appartenance à un projet Académie Numérique n'était pas vérifiée. Les identifiants historiques disponibles appartenaient à d'autres projets; ne pas les réutiliser.
- `GET /api/config` renvoie désormais `googleClientId` vide et l'interface affiche `OAuth à configurer`; aucun bouton Google Sign-In n'est initialisé.
- Le vérificateur Google OIDC côté serveur reste présent, mais le login ne peut pas fonctionner avant la création d'un OAuth 2.0 Client ID de type **Web application** dédié à Académie Numérique. L'origine JavaScript Preview stable vérifiée est `https://preview.academie-numerique-preview.pages.dev` (sans slash final); ajouter cette origine dans le client dédié. Le flux Google Identity Services actuel n'utilise ni Google API Key ni Client Secret; les redirect URIs ne sont pas nécessaires au callback JavaScript utilisé.

### CI verification — Google config endpoint
- PR run #166 and push run #165 on HEAD `717f1e03de161fea3289e28f1736bb16c29429b7`: 103/103 tests PASS, browser JavaScript syntax PASS, production build PASS.
- The public `GET /api/config` response exposes only the Google OAuth Web Client ID; tests verify no Client Secret or wallet environment data is returned.


### Note historique — 2026-12-04
Les observations d'infrastructure de cette date sont conservées dans `PROJECT_STATUS.md` pour la traçabilité, mais elles ont été remplacées par le checkpoint opérationnel du 2026-12-06 ci-dessous. Ne pas utiliser ces anciennes valeurs comme état actuel.


## Note historique — Infrastructure checkpoint du 2026-12-06 après PR #9 (superseded)

- Repository: PRIVATE. `main` HEAD `35ae91e5148dc4f3b7837d3598ceb9f04fd3b7c4`; PR #2, #3, #4, #7, #8, #9, #10, #11, #12, #13 et #14 sont MERGED. PR #5 et #6 restent OPEN/Draft et non fusionnées car la politique de frais de stockage et le débit automatique MGA vendeur ne sont pas approuvés.
- GitHub Actions `main` run #480: SUCCESS, 157/157 tests; vérifications SQLite/ledger, syntaxe JavaScript navigateur et build PASS.
- Cloudflare Pages project `academie-numerique-preview` reste connecté au dépôt GitHub. Preview deployments sont activés; `production_deployments_enabled=false`. Les enregistrements d'environnement `production` sur `main` sont `is_skipped=true` avec `production_deployments_disabled`; aucun déploiement Production n'a eu lieu.
- Preview du contrat scanner PR #9: `https://feat-scanner-completeness-at.academie-numerique-preview.pages.dev/` (deployment `528d9c4e-e98c-4529-b399-6032adb0d718`, commit `7f7225514b7c834980dcd9e390ab02ace540d5f2`, tous les stages SUCCESS). Smoke HTTP: `/`, `/api/health`, `/api/products`, `/api/config` = 200; `/api/me` et `/api/admin/moderation` sans authentification = 401.
- `/api/health` renvoie `database=configured`, `storage=configured`, `storageProvider=b2`, `mediaScanner=not-configured`, `payments=disabled`. Le Preview conserve le binding D1 `DB` et les secrets B2 chiffrés; leur présence ne prouve pas qu'ils s'authentifient auprès de B2. Les entrées B2 `B2_KEY_ID` et `B2_APPLICATION_KEY` ont été retirées de l'environnement Production; aucun test B2 réel upload→GET→review→buyer download n'est revendiqué.
- Audit D1 Preview en lecture seule: 24 tables; migrations `0001` à `0011` enregistrées. Attention: `0009_seller_storage_billing.sql` est présent dans Preview à cause de l'ancienne branche PR #5, mais absent de `main` et non approuvé; ne pas appliquer/coller cette migration en Production. Comptages vérifiés: 2 users, 1 produit rejeté, 1 média rejeté, 0 inspection, 0 achat, 0 wallet transaction. Toutes les requêtes SELECT ont retourné `changed_db=false`, `rows_written=0`.
- La PR #9 exige une attestation complète du scanner (`scanComplete=true`, `limitsExceeded=false`, `bytesScanned` exact, SHA-256 et versions). Le binding `MEDIA_SCANNER` est absent; l'inspection échoue fermée et les médias restent privés/pending. Aucun média privé n'a été envoyé à un scanner tiers.
- `BSC_CHECKOUT_ENABLED=false`; aucun achat réel, transfert wallet, retrait, remboursement externe, activation de facturation vendeur, migration Production ou paiement live n'a été effectué. Le login Google est désactivé en attente d'un Client ID dédié; le téléchargement après un achat réellement payé reste à valider.
- La politique de frais vendeur de PR #5 (débit automatique MGA et diversion de commission) n'est pas approuvée; ne pas fusionner #5/#6 ni activer la facturation. Voir `PROJECT_STATUS.md` et `MEDIA_SECURITY_OPERATIONS.md` pour l'historique et les preuves détaillées.


## Dernier checkpoint — 10 décembre 2026, PR #170

Ce checkpoint prévaut sur les snapshots historiques ci-dessus. Le commit `main` vérifié comme base de PR #170 est `fbc4f4c636b1e325186c299e53b2c95fbe7c4567`. La branche de travail est `fix/ops-agent-current-preview-origin-20261210`, HEAD `41d6e9cad3f450bf30e6e324d505a7f21954e346`; PR #170 reste Open/Draft/Unmerged.

- Linux CI run `48610913070`: **387/387 tests PASS**, 0 failure; invariants SQLite/ledger, syntax JS et build PASS.
- Preview Pages deployment `4db6037c-20cc-4bc3-a84e-011570af2f8e` pour ce HEAD: dernier stage SUCCESS; URL `https://4db6037c.academie-numerique-preview.pages.dev`. C'est un déploiement Preview Pages, pas un déploiement du Worker ni Production.
- Le CLI Operations Agent retourne maintenant exit code 1 si son rapport est `blocked` ou `degraded`; le test d'intégration confirme le comportement sans réseau.
- Le Worker Operations Agent n'a pas été redéployé par PR #170. `MEDIA_SCAN_STATUS_SECRET` reste absent de Pages Preview et GitHub Actions; les secrets B2 read-only dédiés ne sont pas configurés. Les approvals privacy/consent/processor/owner ne sont pas établis. Le scanner reste désactivé.
- Aucun accès B2, scan privé, écriture D1, merge, Production, paiement, wallet ou retrait n'a eu lieu pendant ce checkpoint.
- Product scope: le Notification System est prévu dans une phase distincte; Social Network Service est différé. Aucun des deux n'est ajouté à PR #170.
