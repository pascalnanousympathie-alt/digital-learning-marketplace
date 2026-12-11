# Interface adaptative — noir absolu et orange-or chromé

## État actuel au 11 décembre 2026

Source applicative : [`c93f00b289b223d4d4b8c38d77fca5261e6b0181`](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/commit/c93f00b289b223d4d4b8c38d77fca5261e6b0181), branche `fix/ops-agent-current-preview-origin-20261210`, PR #170 draft/non fusionnée. Cette section remplace les valeurs et observations du checkpoint abe4d8a7 conservé dans l'historique ci-dessous. Aucun nouveau changement de logique runtime pendant la continuation de vérification.

| Usage | Clair | Sombre |
| --- | --- | --- |
| Fond de page | `#FAFAFA` | `#000000`, sans halo sur le body |
| Carte | `#FFFFFF` | `#080808` |
| Surface secondaire | `#F1F1F4` | `#151515` |
| Texte principal | `#18181B` | `#FAFAFA` |
| Texte secondaire | `#62626A` | `#B6B6C0` |
| Accent orange-or | `#FFB323` | `#FFB323` |
| Texte sur action dorée | `#18181B` | `#18181B` |
| Lien / accent textuel | `#875800` | `#FFB323` |
| Bordure | `#DEDEE3` | `#2A2A2A` |

Le chrome est un dégradé CSS partagé : `linear-gradient(180deg,#fff0b5 0%,#ffd05b 24%,#ffb323 48%,#ffa319 54%,#ffc13c 100%)`. Il s'applique aux actions mises en avant, à la navigation active et au curseur du switch. Les fonds décoratifs du hero gardent leur relief ; le fond de page sombre est réellement noir. Les petits liens sur fond clair restent ambre foncé. Les couleurs success/error et les widgets Google/Turnstile conservent leurs rôles.

## Switch et préférences

Le bouton d'en-tête porte `role="switch"` et le nom accessible « Thème sombre ». Sa piste mesure **42 × 22 px**, son bouton **44 × 44 px**, avec deux icônes SVG soleil/lune et un curseur de 18 px. `aria-checked` suit le thème effectivement affiché, y compris en mode automatique. Le clic ou l'activation clavier bascule directement **Clair ↔ Sombre**.

Le choix **Automatique** reste dans **Espaces → Apparence**. Il suit les changements de préférence système ; les choix Clair/Sombre restent explicites. Seule `an-theme` est conservée dans localStorage. Aucun credential ni droit serveur n'est ajouté. La QA vérifie les dimensions, le rôle, les deux SVG, `aria-checked`, le fond noir, le retour au mode Auto et la navigation/focus.

## Preuves sur la source exacte

| Contrôle | Résultat |
| --- | --- |
| [Linux CI 48853202545](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202545), job 150223929113 | completed/success ; 466/466 tests, zéro échec ; SQLite/ledger, syntaxe et build réussis |
| [Browser QA 48853202562](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202562), job 150223929040 | completed/success ; Chromium 159.0.8154.6 ; 320/360/390/430/768/1024/1366/1920/2560 px |
| Contraste ciblé | Assertions ≥ 4,5:1 réussies ; couleurs calculées, transparences et étapes de dégradés prises en compte ; aucun ratio individuel journalisé sur succès |
| Captures | 20 captures synthétiques ; [artifact 16558328054](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48853202562/artifacts/16558328054), rétention de sept jours |
| Intégrité du ZIP | SHA256 `b0f38df74f488c0df748859689705fc75c6350bd808a36cd1017169c8664ac32` |
| Preview stable | Déploiement `07f5d751-7969-4bbf-8e5d-f4b3ffc2080e`, source c93f00b2, étape deploy success à 19:24:08.5029 UTC / 22:24:08 Madagascar ; alias confirmé |

**https://scan-mainline-preview.academie-numerique-preview.pages.dev/**

**Smoke HTTP stable à 19:26:57 UTC / 22:26:57 Madagascar : 9/9 statuts attendus.** Accueil, deux CSS, JS UI, manifest, health et catalogue HTTP 200 ; `/api/me` et `/api/admin/moderation` sans authentification HTTP 401. Health : `ok:true`, D1/B2/Turnstile configured, dispatch `github-actions-queue`, paiements disabled. Le catalogue réel renvoie `items:[]`. Les quatre assets CSS/JS/manifest correspondent exactement aux SHA256 source ; la seule différence HTML est l’injection Cloudflare Pages Analytics de 214 octets, isolée par comparaison ; aucune configuration Analytics n’a été modifiée.

**Revue publique réelle :** body sombre `rgb(0,0,0)` sans image de fond, accent `#ffb323`, chrome à cinq étapes, cible 44 × 44 px / piste 42 × 22 px, rôle switch et état correct. Espace bascule en clair `rgb(250,250,250)` ; focus visible avec outline 3 px solide `rgb(135,88,0)` et offset 3 px. Espaces → Apparence → Automatique suit le système clair ; Sombre puis Escape redonne le focus à `launcher-toggle`. Aucun débordement à viewport 1363 px / scrollWidth 1348 px. Aucun nouveau login réel.

Captures publiques de c93 : [accueil sombre](ui-chrome-20261211/accueil-sombre-stable.jpg) · [accueil clair](ui-chrome-20261211/accueil-clair-stable.jpg). **Livraison CSS vérifiée sur la Preview stable ; aucun nouveau blocker identifié.**

Package vérifié : 61 runtime + 2 build inputs, 49 fichiers backend/config identiques au stable abe4d8a7, routes et Worker réutilisés sans changement. Bundle SHA256 `322920fdd8d7b7bf6c66ab29f3afdcc4f978f91cf5a221d787143cefce6c24d7`, 357 911 octets. Les cinq assets modifiés par c93 sont `adaptive-ui.css`, `premium-theme.css`, `ui-enhancements.js`, `index.html` et `site.webmanifest` ; le package conserve 11 assets. Main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` et la Production restent inchangés ; déploiements Production automatiques désactivés.

## Maintenance et limites

Lire le HEAD et le statut avant toute modification. Les commandes restent `npm test`, `python3 scripts/verify-purchase-reversal-schema.py`, `npm run build` et `node scripts/ui-responsive-smoke.mjs` dans l'environnement Playwright de `.github/workflows/ui-responsive.yml`. Les deux runs c93 ont réussi ; aucune relance à l'identique n'est nécessaire. Un checkpoint documentaire ne nécessite pas de nouveau déploiement stable.

Conserver `transition:none!important` en reduced-motion et les deux frames avant mesure du contraste : cela corrige le transitoire observé sur un ancien thème. Le seuil reste 4,5:1. Cette QA n'est pas un audit WCAG complet ; Safari, Firefox, appareil physique et installation PWA ne sont pas vérifiés. Les parcours Admin, produits et médias des captures sont synthétiques ; aucun login réel, transfert privé ou paiement n'en découle.

Aucun nouveau changement auth/RBAC, secret, paiement, retrait, merge ou déploiement Production pendant cette continuation. Les gates de contenu privé restent distincts de la livraison CSS. Les anciennes captures publiques ci-dessous décrivent abe4d8a7, pas c93.

[Rapport technique et mesures](ui-chrome-20261211/verification.json).

---

## Historique conservé — thème abe4d8a7, avant noir absolu et mini-switch

# Interface adaptative — palette noir, blanc et orange-or

## Direction retenue le 11 décembre 2026

Le propriétaire demande explicitement de mettre en avant **le noir, le blanc et l'orange doré**, avec un équilibre visuel proche de Binance. Cette préférence remplace la précédente palette vert pétrole / menthe / ivoire / cuivre. Le logo A/livre et l'identité propre à l'Académie sont conservés.

La direction concerne l'accueil, les fonds, cartes, boutons en relief, menus, launcher, dialogues, espaces membre/vendeur/Admin, logo SVG, icônes PNG 192/512 et manifest. Les trois modes Automatique, Clair et Sombre restent disponibles ; la seule préférence persistée est `an-theme`.

| Usage | Clair | Sombre |
| --- | --- | --- |
| Page | `#FAFAFA` | `#101014` |
| Carte | `#FFFFFF` | `#1B1B20` |
| Texte principal | `#18181B` | `#FAFAFA` |
| Texte secondaire | `#62626A` | `#B6B6C0` |
| Action mise en avant | `#F5B723`, pointe orange `#FFAB2B` | Identique |
| Texte sur action dorée | `#18181B` | `#18181B` |
| Lien / accent textuel | `#875800` | `#F5B723` |

Le noir sur or atteint **9,85:1** de contraste. L'ambre foncé est employé pour les petits textes sur fond clair ; ne pas utiliser le jaune clair comme couleur de texte sur une carte blanche. Les états de succès/erreur gardent leurs couleurs sémantiques vert/rouge. Les widgets Google et Turnstile restent sous le contrôle de leur fournisseur.

## Comportements conservés

- **Navigation :** neuf tuiles visiteurs dans Espaces, plus Équipe pour les rôles serveur autorisés. Raccourcis bibliothèque, profil, portefeuille, parrainage, activité, création, FAQ et apparence. Focus, Escape, navigation basse mobile et reduced-motion pris en charge.
- **Connexion :** bloc Google/Turnstile hors du header sticky, masqué après connexion confirmée. Profil en lecture seule issu de `currentUser`, rendu comme texte ; aucun nouveau stockage de session ou credential. Les callbacks et validations serveur restent identiques.
- **Catalogue :** états chargement/vide/aucun résultat/erreur distincts, Réessayer, FAQ, filtres format/budget et tri sur les contenus déjà chargés, avec portée explicitement indiquée.
- **Fiche et dépôt vendeur :** métadonnées réelles, statistiques sémantiques, progression fondée sur les octets reconnus, reprise, finalisation distincte et confirmation après `media.id`. Aucun fichier réel utilisé par la QA.
- **Responsive :** neuf largeurs Chromium, champs et boutons tactiles, espaces de texte corrigées quand les retours à la ligne sont masqués sur mobile. Labels Apparence : « Blanc & or » et « Noir & or ».

## Source, tests et déploiement vérifiés

Code final : [abe4d8a77d9fc4444c01570993eafe8136870563](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/commit/abe4d8a77d9fc4444c01570993eafe8136870563), après le commit de palette `6d79e143`. Branche `fix/ops-agent-current-preview-origin-20261210`, PR #170 draft/non fusionnée. Main `fbc4f4c636b1e325186c299e53b2c95fbe7c4567` inchangée.

| Contrôle | Résultat |
| --- | --- |
| [Linux push 48840433388](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48840433388) | 466/466 tests, 0 fail/skip ; SQLite/ledger, syntaxe et build réussis |
| [Browser push 48840433405](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48840433405) | 9/9 largeurs : 320, 360, 390, 430, 768, 1024, 1366, 1920, 2560 px ; Chromium 159.0.8154.6 |
| Contrastes navigateur ciblés | Au moins 4,5:1 sur CTA, nav active, catégories, descriptions, métadonnées, covers, launcher, préférences, profil et Réessayer ; styles calculés, transparences et gradients pris en compte |
| CI PR | Browser 48840461380, Linux 48840461546, Operations Agent 48840462341 : success |
| Preview stable | Déploiement `06840f66-be65-4ca6-be8f-3b1fb846cbfa`, source abe4d8a7, étape deploy success à 17:50:44 UTC / 20:50:44 Madagascar |
| Health stable | Relu à 17:53:08 UTC / 20:53:08 Madagascar : ok:true, D1/B2/Turnstile configurés, dispatch github-actions-queue, paiements disabled |

**https://scan-mainline-preview.academie-numerique-preview.pages.dev/**

Le package réutilise les assets du déploiement automatique exact `e42e975a-344a-4738-b4a8-39a9e2c311ee`. 61 runtime + 2 build inputs vérifiés aux SHAs Git, 49 backend/config et bundle Worker strictement identiques au stable précédent. Aucun secret ni configuration de ressource modifié.

Captures publiques réelles : [accueil sombre](ui-gold-20261211/accueil-sombre-stable.jpg), [accueil clair](ui-gold-20261211/accueil-clair-stable.jpg), [launcher sombre](ui-gold-20261211/launcher-sombre-stable.jpg). Le catalogue public y est réellement vide. Les 20 captures CI utilisent exclusivement des fixtures synthétiques ; artifact 16554126026, rétention de sept jours.

## Diagnostic résolu

Trois règles de la base avaient une spécificité supérieure aux tokens adaptatifs : Réessayer/Charger plus, message fiche sans fichier et confirmation checkout. Elles sont maintenant correctement thémées.

Le premier run navigateur de 6d79 a signalé un contraste transitoire à 768 px. La règle reduced-motion `transition-duration:.01ms` créait implicitement des transitions via `transition-property:all`, même sur des éléments qui n'en avaient pas. `transition:none!important` respecte désormais réellement ce mode. La QA attend deux frames avant de mesurer, conserve le seuil 4,5:1 et passe sur toutes les largeurs au commit final. Aucun run ancien relancé sans diagnostic.

## Maintenance et limites

Vérifier branche/HEAD et travail existant, puis conserver cette palette. `node --test tests/*.test.mjs`, vérifications syntaxe et `npm run build` restent les commandes courantes. La QA navigateur est `node scripts/ui-responsive-smoke.mjs`, dans l'environnement Playwright de `.github/workflows/ui-responsive.yml`. Examiner le premier échec et les captures avant une relance. Un commit documentaire seul ne nécessite pas de déploiement stable.

Ce n'est pas un audit WCAG complet. Safari, Firefox, appareil physique et installation PWA ne sont pas vérifiés. Le glyphe décoratif de création dépend des polices : un rectangle apparaît dans une capture Linux, mais le signe + est correctement visible sur la Preview cloud ; préférer un SVG ou ASCII dans une prochaine revue de compatibilité. Le libellé et la navigation restent disponibles.

Les parcours Admin de CI sont synthétiques, sans nouvelle preuve de connexion Google réelle. Aucun transfert privé, paiement, retrait, merge ou déploiement Production. Les gates notice/consentement/processor/autorisation restent requis avant tout fichier réel. Cette livraison n'ajoute ni notifications serveur, ni progression de lecture persistante, ni nouveau lecteur.
