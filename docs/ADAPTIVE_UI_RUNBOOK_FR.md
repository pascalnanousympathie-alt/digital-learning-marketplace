# Interface adaptative — livraison du 11 décembre 2026

Code de référence : [f70b267f68fdbb779af1128f2dc0618cf3429225](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/commit/f70b267f68fdbb779af1128f2dc0618cf3429225), branche `fix/ops-agent-current-preview-origin-20261210`, PR #170. L'application conserve son architecture HTML/CSS/JavaScript et ses API existantes. Les 49 fichiers backend du package restent inchangés.

## Comportements livrés

- **Apparence :** palette ivoire/vert pétrole et bleu nuit/menthe, reliefs CSS, formulaires et dialogues harmonisés. Le logo et la composition 3D légère du précédent accueil sont conservés. Trois choix sont disponibles dans le bouton de thème et le panneau Apparence : Automatique, Clair, Sombre. Automatique suit les changements système ; seule la préférence `an-theme` est persistée.
- **Navigation :** launcher de neuf tuiles accessibles aux visiteurs, plus la tuile Équipe pour un rôle serveur `moderator` ou `admin`. Les raccourcis mènent au catalogue, à la bibliothèque, au profil, au portefeuille, au parrainage, à l'activité, à la création, à la FAQ et à l'apparence. Les sections ciblées doivent appartenir à la vue choisie et être visibles. Escape, restitution du focus, indicateur de vue active, reduced-motion et barre de navigation mobile sont pris en charge.
- **Connexion et profil :** Google et Turnstile sont placés dans `#auth-entry`, hors de l'en-tête sticky. Ce bloc disparaît après connexion confirmée. Le profil est en lecture seule : nom et rôle issus de `currentUser`, affichés comme texte, ou aide à la connexion. Aucun nouveau stockage de session, credential, logout ou mécanisme d'authentification n'est introduit.
- **Catalogue :** états de chargement, catalogue vide, absence de résultats et erreur distincts ; action Réessayer ; FAQ. Les filtres format/budget et le tri portent uniquement sur les contenus déjà chargés, comme l'indique l'interface. Ils ne recherchent pas dans les pages non chargées.
- **Fiche produit :** format, description, prix, statistiques sémantiques en `dl` et liste des fichiers proviennent des métadonnées existantes. Aucun avis, produit ou chiffre commercial fictif n'est ajouté.
- **Dépôt vendeur :** étapes explicites et progression fondée sur les octets reconnus par le serveur, y compris les parties déjà transférées lors d'une reprise. La finalisation est distincte du transfert ; seule une réponse avec `media.id` confirme le fichier. Les erreurs conservent la référence de reprise. Consentement, validation, accès privés et modération restent requis.
- **Petits écrans :** Turnstile compact pour la connexion à une largeur CSS ≤ 380 px, pour le vendeur ≤ 980 px. Les défauts visuels observés à 390 px sur « Automatique » et le bouton « Fermer » ont été corrigés dans le commit de référence. Les widgets, clés, callbacks et vérifications serveur sont conservés.

## Preuves de validation

| Contrôle | Résultat vérifié |
| --- | --- |
| Suite Node / Linux CI | **466/466 tests**, zéro échec ; [run 48827547274](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48827547274), success |
| Navigateur Chromium | **9/9 largeurs** : 320, 360, 390, 430, 768, 1024, 1366, 1920 et 2560 px ; [run 48827547385](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48827547385), success |
| Moteur de la QA navigateur | Chromium **159.0.8154.6**, données synthétiques et serveur de test isolé |
| Déploiement Preview stable | `f3668679-f0b0-447a-9f65-5eb14ca54353`, source `f70b267…`, étape deploy success à **16:41:55.58958 UTC / 19:41:55 Madagascar** |
| Health stable relu | **16:43:01.320 UTC / 19:43:01 Madagascar** : `ok:true`, D1/B2/Turnstile configurés, dispatch `github-actions-queue`, paiements désactivés |

Preview : **https://scan-mainline-preview.academie-numerique-preview.pages.dev/**.

Les parcours Admin de la QA navigateur utilisent une identité de fixture. Ils vérifient le rendu et les comportements, sans constituer une nouvelle preuve de connexion Google réelle ni de scan privé. Les captures de CI ne contiennent que des données synthétiques.

## Maintenance et reproduction

1. Vérifier branche, HEAD et travail local avant toute modification. Conserver `PROJECT_STATUS.md` comme état courant ; ne pas relancer un ancien blocker déjà résolu.
2. Exécuter `node --test tests/*.test.mjs`, `node --check public/assets/app.js`, `node --check public/assets/ui-enhancements.js` et `npm run build`.
3. Pour le rendu, exécuter `node scripts/ui-responsive-smoke.mjs` dans l'environnement Playwright défini par `.github/workflows/ui-responsive.yml`. Le workflow installe ses dépendances de test isolées et conserve les captures synthétiques sept jours. Examiner le premier échec avant une relance.
4. Relire les assets enregistrés et les résultats CI sur le commit exact avant toute mise à jour Preview. Préserver l'onglet Admin déjà authentifié ; effectuer la revue publique dans un autre onglet. Une mise à jour documentaire seule ne nécessite pas de déploiement.

## Limites et suite

Cette livraison n'ajoute ni notifications serveur, ni progression de lecture persistante, ni nouveau lecteur de contenus. L'installation PWA sur appareil n'a pas été effectivement testée ; le bouton reste conditionné à la capacité du navigateur. Safari, Firefox et téléphone physique ne sont pas couverts par les neuf largeurs Chromium. Une revue visuelle de ces environnements reste à effectuer.

Le catalogue réel demeure distinct des fixtures. Aucun média privé, paiement réel, retrait, publication Production ou merge n'est autorisé par cette seule QA UI. Les fonctionnalités nécessitant de nouvelles API et les gates du scanner privé doivent être traités séparément.
