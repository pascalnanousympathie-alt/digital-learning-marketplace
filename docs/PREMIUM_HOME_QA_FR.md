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
