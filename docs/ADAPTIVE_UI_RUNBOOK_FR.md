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
