# Interface adaptative — phase 1

Cette phase étend l'accueil du 11 décembre sans remplacer l'architecture ni les API. Une seule application adapte sa navigation, ses grilles et ses contrôles à la largeur, au pointeur, au thème système et aux zones sûres du téléphone.

## Changements
- Design tokens et couleurs sémantiques; contrastes, reliefs, contrôles et formulaires harmonisés sur Catalogue, Mon espace, Vendeur, Modération et les dialogues. Le logo/PWA du checkpoint précédent est conservé; pas de nouvelle marque inventée.
- Trois préférences visuelles (automatique, clair, sombre), stockage limité à `an-theme`. Le choix automatique suit les changements système; aucun credential n'est stocké.
- Barre mobile de navigation, rôle équipe/admin visible uniquement après le rôle confirmé par le serveur; les contrôles d'autorisation serveur sont inchangés.
- Navigation interne des sections membre et modération, parcours de dépôt explicite, FAQ, filtre local format/budget/ordre avec mention « contenus chargés », remise à zéro et retry catalogue. Les filtres locaux ne prétendent pas couvrir les pages non chargées.
- Turnstile utilise la taille compacte sur écran étroit, sans changement des tokens, callbacks, clés ni validation serveur.
- Tests unitaires et navigateur isolé à exécuter; les résultats doivent être relus dans les logs avant toute déclaration PASS.

## Limites conservées
Pas de nouveau produit réel, paiement, wallet live, retrait, notification serveur, progression persistante de lecture, publication ou traitement de fichiers privés. Les informations et fonctionnalités sans API vérifiée restent hors de cette phase. Aucun service payant ni dépendance de production ajouté. Ne pas recharger l'onglet Admin authentifié pour la QA. Les captures de test doivent utiliser des fixtures synthétiques.

## Suite
QA multi-navigateurs et téléphone réel, validation visuelle complète des états auth, catalogue, bibliothèque, vendeur, modération et lecteurs; mesurer contrastes/performance; ensuite intégrer séparément les fonctionnalités nécessitant une API (recherche globale avancée, progression, notifications, suivi vendeur). Déploiement Preview seulement après tests et inspection de la configuration; pas de merge/main/Production.
