# Reprise multipart vérifiée — protocole verified-v1

12 décembre 2026. Base de travail 9257389fe4736860ef83255dfed8249558046998, PR #170 draft. Tests locaux sur données et stockage synthétiques uniquement.

## Parcours vendeur

Une nouvelle proposition peut utiliser le protocole vérifié lorsque la configuration serveur l'annonce. Le navigateur calcule, dans l'ordre, un SHA-256 pour chaque tranche de 8 Mio, y compris la dernière tranche courte. Il lit une seule tranche à la fois et affiche la progression de cette vérification avant les octets transférés. Le manifeste engage le contenu et la longueur du fichier; il n'est pas une attestation antivirus ni le SHA-256 du fichier concaténé. Aucune copie du fichier, identité d'upload ou donnée d'authentification n'est conservée dans le stockage navigateur.

Après interruption, le vendeur se reconnecte au même compte, ouvre Mes dépôts, puis Retrouver les transferts vérifiables. La liste privée de ce produit indique le nom, la taille et les blocs reconnus. Il resélectionne le fichier original et clique Vérifier et reprendre. Le serveur exige l'intégralité du manifeste identique avant de retourner le transfert existant. Un fichier renommé mais identique peut correspondre; un nom et une taille identiques ne suffisent jamais. Les blocs déjà reconnus ne sont pas renvoyés. Aucun nouveau produit ou allocation multipart n'est créé par la reprise inter-session. Une confirmation finale reste requise; le média reste pending et privé pour le scanner et la modération.

## Contrat et invariants

- POST /api/products/:id/media?protocol=verified-v1 action create: UUID v4 de tentative, taille autorisée, consentement exact, manifeste SHA-256 ordonné (256 tranches maximum à 2 Gio), JSON borné à 24 Kio; les clients historiques restent à 4 Kio.
- GET /api/products/:id/media?transfers=1: propriétaire du produit draft/pending uniquement; liste bornée à 30, métadonnées de sélection et progression, sans identifiant fournisseur, clé d'objet, empreintes ni autre vendeur.
- POST même route avec protocol=verified-v1 action resume: identifiant média et manifeste complet; contrôle propriétaire, état, consentement courant et manifeste immuable. Refus des anciens transferts sans manifeste. Aucun appel au stockage dans la découverte/reprise.
- PUT des blocs: le serveur calcule le SHA-256 sur les octets réellement reçus avant le PUT fournisseur. Bloc différent rejeté; bloc déjà confirmé réutilisé. Les reçus incluent SHA-256 et ETag opaque (ETag n'est pas assimilé au hash). Compare-and-swap sur l'état D1, relecture bornée à trois tentatives et conservation de tous les reçus; refus en cas de concurrence ou réconciliation non confirmée.
- Finalisation: contrôle manifeste complet, état/consentement et claim sur le snapshot des reçus; le fournisseur reçoit uniquement numéros/ETag. Les contrôles de référence, inspection, consentement, statut pending et traitement des réponses perdues existants sont conservés.
- Migration additive 0021: colonne nullable pour l'historique, manifeste de création immuable, format et nombre bornés, refus de reçus sans hash attendu, doublons ou suppression d'un reçu confirmé. Pas de mise à jour ou réinterprétation de l'historique. Une migration sur une SQLite neuve n'est pas une preuve d'application à D1 Preview.

## Activation contrôlée — non effectuée

VERIFIED_MULTIPART_RESUME_ENABLED est désactivé par défaut. L'API config annonce la fonction uniquement avec la valeur exacte true et la colonne attendue accessible. Le probe de colonne ne certifie pas toute la migration. Avant activation, contrôler et appliquer la migration 0021 sur l'environnement autorisé, vérifier toutes ses contraintes et aligner **tous** les Workers/aliases partageant le même D1 et le même bucket, y compris les anciens Preview; une ancienne version pourrait écrire au stockage avant de rencontrer le nouveau trigger. Ne jamais activer si un écrivain historique peut traiter les mêmes transferts. Les routes historiques restent compatibles lorsque le flag est désactivé, et le code nouveau refuse le downgrade d'un transfert vérifié. La migration et le flag ne sont pas appliqués/configurés par ce patch. Ne pas promouvoir le stable avec la procédure UI-only. Aucune opération D1/B2 distante, aucun login réel, paiement ou traitement scanner réel.

## Limites restantes

La reprise est celle d'un fichier dont le transfert vérifié a été créé et conservé dans D1. Un transfert legacy n'a pas d'identité rétroactive; il faut une réconciliation dédiée. Un identifiant fournisseur jamais reçu et non enregistré reste un cas d'orphelin distinct. Les blocs expirés/nettoyés ou les consentements périmés ne sont pas récupérés automatiquement. Le plan multi-fichiers non encore soumis au serveur, la possibilité d'ajouter des fichiers non commencés à un dépôt partiellement rempli après rechargement et les brouillons avant soumission restent ouverts. Il faut sélectionner de nouveau les fichiers locaux sur le nouvel appareil. Le coût/temps de lecture complète et le comportement mobile sur fichiers de 2 Gio restent à mesurer. Aucun scan réel ni validation B2 en réseau n'est revendiqué.

## Validation ciblée

- Backend et migration SQLite: 4/4. Deux tranches synthétiques, identité complète, refus même taille/bytes différents, isolation entre propriétaires (y compris un autre admin), reprise sans nouvel upload, hash serveur, reçus concurrents, stale consent, flag désactivé/migration absente, triggers, media/inspection/consent pending.
- Régression upload/lifecycle/bounded JSON historique: 32/32 avant finalisation UI.
- UI historique et config/auth: 23/23.
- UI vérifiée VM + backend + config: 14/14 (5 tests config, 5 tests UI vérifiée, 4 tests backend), notamment relecture en tranches, reprise de la seule tranche manquante, rejet avant envoi, changement de compte et état incohérent.
- Browser QA loopback étendue: scénario lecture seule (choix de fichier de taille incorrecte, nom rendu comme texte, pas de mutation, contrôle responsive à 390/1366). Syntaxe vérifiée; résultats Chromium exacts à relire.

- Suite générale locale Node 26.4.0: 504/504, 0 échec/skipped/cancelled, exit 0; 119372 ms. Les 21 migrations et invariants financiers/scan/modération, syntaxe JS, build et git diff --check PASS.
