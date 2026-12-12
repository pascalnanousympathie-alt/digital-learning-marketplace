# Suivi des dépôts vendeurs — première livraison

Objectif : conserver les propositions côté D1, sans exposer les clés privées de stockage, sans obliger le vendeur à attendre sur la page ni créer un nouveau produit après une interruption.

- GET /api/me/seller-deposits : authentification existante, filtre propriétaire strict y compris pour un administrateur, pagination bornée, statut, agrégats médias/inspections/transferts, motif de refus. Pas de clé objet, upload ID, token ou log scanner dans la réponse.
- Mes dépôts : actualisation manuelle, labels distinguant dépôt incomplet, attente de contrôle, modération et publication. Un produit pending vide et sans transfert enregistré peut être retrouvé après reconnexion/rechargement et complété via les routes existantes. Les champs descriptifs ne sont pas modifiés lors de la reprise. Une seconde lecture serveur vérifie l'état avant ajout de fichiers. Aucune suppression ou publication automatique.
- Validation préalable : 30 fichiers, 2 Gio/fichier, fichiers non vides, doublons de sélection; contrôles serveur inchangés. Après création du produit, garder les objets File en mémoire et verrouiller la sélection pour éviter de reprendre un multipart avec un autre fichier. Ne pas stocker les identifiants de session ou le contenu privé dans localStorage. Le consentement existant reste requis.
- Limite importante : la récupération persistante d'un dépôt contenant déjà des fichiers ou un multipart incomplet n'est PAS une reprise automatique des blocs après fermeture du navigateur. Une identité de fichier vérifiable, idempotence de création/finalisation et réconciliation serveur restent nécessaires. La liste avertit sans mélanger ou supprimer des données. Le contrôle asynchrone réel reste soumis aux gates de gouvernance; aucune garantie de délai de publication.
- Validation attendue : tests domaine, cycle SQLite et Chromium à 390/1366px, régressions Linux/Browser QA. Aucun paiement, déploiement stable, migration ou changement de configuration dans ce patch.

Le dépôt visible dans cette liste n'est jamais une preuve de vente, de scan clean réel ou de publication. Les preuves CI devront être ajoutées après exécution.
