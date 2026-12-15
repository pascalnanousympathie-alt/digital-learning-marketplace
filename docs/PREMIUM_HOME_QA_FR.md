# Refonte premium — lot Accueil P0 (15 décembre 2026)

Branche isolée qa/premium-accueil-20261215, base dfb3e831. Le correctif Turnstile local 4495f3a est distinct et non incorporé. Aucun changement de backend, DB, paiement, authentification ou permissions.

## Implémentation
- Hero directement dans la vue d'accueil existante, première image WebP présente dans HTML, deux couches et transition d'opacité, six assets existants.
- Rotation 8 s, précédent/suivant, pause/reprise, fond fixe mémorisé sur l'appareil. Arrêt hors écran, onglet masqué, vue inactive ou launcher ouvert. Réduction des mouvements et économie de données initialement en pause; une reprise explicite reste possible. Conservation du dernier fond en cas d'erreur.
- Couleurs noir/blanc/orange, tokens de base, raccourcis catégories reliés aux filtres réels, grille/liste locale. Aucun produit fictif ni compteur inventé.
- Les filtres avancés existants restent limités aux pages chargées; les routes de vues et les fonctionnalités métier existantes sont préservées.

## Qualification et limites
Tests de contrôleur et contrat HTML ajoutés. Le script Chromium QA existant (boucle locale, fixtures exclusivement) couvre également les contrôles d'accueil, sélection, lecture d'image, rotation, grille/liste, catégories et viewport 1440. Résultats à vérifier sur le commit exact; l'existence des tests ne signifie pas PASS. Captures réelles à récupérer depuis l'artifact CI. Aucun déploiement Candidate v3/v4 autorisé par ce lot. Le commit utilise CF-Pages-Skip pour préserver les déploiements de référence.

Retour arrière: ne pas modifier le ref opérationnel; conserver le déploiement Candidate actuel, et si nécessaire créer un commit de revert ciblé sur la branche UI. Aucun changement de schéma. Reste: 12–24 illustrations (6 réutilisées), séparation complète des vues/URL, favoris et progression persistants côté compte, enrichissement catalogue/API et dashboards, E2E distant, B2/ANQA/scanner/Trading Malagasy. NO GO production.

## Boucle QA 1 → 2
CI Linux du commit 8ca3d057: 655/655, échec 0, migrations/invariants/syntaxe/build PASS (run 49611635305). Chromium QA (run 49611635260) a validé 320 et 360 px puis expiré à 390 px sur l'attente de la deuxième image après un clic Suivant (ligne 246), artifact de diagnostic 16914756040. Hypothèse précise: la visibilité asynchrone IntersectionObserver pouvait refuser une action manuelle après un déplacement rapide depuis le catalogue. Correctif: dissocier visibilité de la vue et visibilité à l'écran, géométrie synchrone pour l'autoplay, commande manuelle indépendante du retard de l'observateur, empêcher un changement automatique hors écran. Test de régression ajouté sans supprimer le contrôle navigateur défaillant. Nouvelle qualification à relever.

## Lot navigation et espaces internes
Référence lot Accueil 1e16097f: Linux 656/656, Chromium 10 tailles PASS, rotation réelle 8 s, artifact 16913709514 (32 captures, SHA-256 3411d5d0d5aecbbb792e3d8479a2b14636dc71ca7af59f2386be56cafad671ca). Deux captures relues visuellement. Le présent lot distingue Accueil et Catalogue par ancres/routes allowlistées dans la même vue (pas de duplication ni changement API), ajoute retour/avance et refus des routes Admin non autorisées, menus desktop/mobile et navigation latérale des espaces membre/équipe. Les panneaux et leur RBAC serveur restent inchangés. Raccourcis vendeur ajoutés. Capture d'accueil ramenée en haut avant screenshot; arrière-plan mobile plus visible. Nouvelle CI et screenshots à relever au commit exact. Pas de déploiement Candidate.

## Lot catalogue serveur
Le commit navigation f14d77a9 a obtenu 659/659 Linux, 10 viewports Chromium et les contrôles historique/refus Admin 390 et 1366 PASS (runs 49613537343 et 49613537213). Artifact 16915410877. Le lot suivant ajoute format/budget/durée vidéo/ordre côté API avant LIMIT/OFFSET, paramètres validés et ordre SQL allowlisté, agrégats des seuls médias approuvés et exclusion des covers conservée. Aucun changement de schéma ou d'écriture. Le client recharge le serveur; marqueur refinementVersion=1 pour distinguer support serveur et fallback local explicite. Tests SQLite réels et fixtures navigateur ajoutés. Les langues/niveaux, favoris compte, progression et avis ne sont pas inventés; ils restent à implémenter avec leurs données réelles. Qualification de ce commit à relever avant toute mise en Preview.
