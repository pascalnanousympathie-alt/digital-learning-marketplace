# Sécurité et cycle de vie des médias privés

## État de cette livraison

- La migration 0010_private_media_lifecycle.sql ajoute l'activité multipart, les leases de nettoyage et l'état durable d'inspection.
- Le nettoyage multipart est exposé à POST /api/admin/media/cleanup, réservé au rôle admin défini dans D1.
- L'inspection est exposée à POST /api/admin/media/:id/inspect, réservée à admin et exécutée uniquement via le binding Cloudflare privé MEDIA_SCANNER.
- Chaque média finalisé crée un enregistrement media_inspections.status='pending'. La modération exige un état clean avec identité/version du scanner, version de signatures, SHA-256 et date de scan.
- Aucun endpoint navigateur/public ne peut créer un résultat clean. Les résultats proviennent exclusivement du service lié côté serveur.
- Le corps de réponse du scanner est lu en streaming et limité à 4 096 octets réels (pas seulement après allocation); une réponse chunked qui dépasse la limite est annulée et l'inspection échoue fermée.
- `GET /api/health` expose `mediaScanner: configured|not-configured` selon la seule présence de `MEDIA_SCANNER.fetch`. Cette information est une vérification de forme de binding, pas un health check du fournisseur et pas une preuve qu'un fichier a été scanné; aucun nom de service, URL interne ou credential n'est exposé.
- Régression locale du 2026-12-06 : réponses chunked valides acceptées; réponses chunked surdimensionnées annulées, état `error`, aucune attestation `clean` ni audit de succès.
- Les migrations 0010 et 0011 ont été appliquées et relues dans D1 Preview le 2026-12-06; aucune migration Production, aucun nettoyage réel, aucune purge réelle ni scan réel n'a été exécuté.

## Nettoyage multipart

POST /api/admin/media/cleanup accepte un objet JSON facultatif :
- limit : 1–20, défaut 10;
- inactivityHours : 1–720, défaut 24.

Le serveur réserve chaque upload par un lease D1, retente les lignes dont le lease a expiré, puis abandonne le multipart. Il vérifie ensuite l'objet final et sa référence D1 :
- multipart absent + aucun objet + aucune référence média : suppression de la seule ligne multipart et audit;
- objet final référencé : conservation de l'objet; seule la ligne multipart redondante peut être retirée;
- objet final sans référence, ou référence média avec objet manquant : état orphan_review conservé pour inspection manuelle;
- erreur B2/D1 : état retry et référence conservée;
- les clés privées d'objet ne sont jamais renvoyées ni écrites dans les audits.

Le endpoint n'efface jamais un objet final. Il n'est pas planifié automatiquement; l'appel doit être déclenché par un administrateur jusqu'à la mise en place d'un ordonnanceur contrôlé.


## Purge contrôlée des médias rejetés

La demande explicite est `POST /api/admin/media/:id/purge` :
- rôle `admin` D1 uniquement;
- `confirm: true` obligatoire et motif de 5–1000 caractères;
- le média et le produit doivent être `rejected`, le média non déjà purgé, la clé d'objet doit correspondre au format serveur attendu;
- tout achat `paid` du produit bloque la demande;
- une tâche immuable `media_purge_jobs` et un audit sont enregistrés avant toute suppression; la réponse indique `deletionPerformed: false`.

Le traitement borné est `POST /api/admin/media/purge/process` (1–10 tâches, défaut 5). Il reprend les leases expirés, revérifie l'éligibilité et l'absence d'achat payé, puis supprime l'objet privé. La suppression B2 est idempotente uniquement pour `NoSuchKey`/`NotFound`; `NoSuchBucket` et les autres erreurs restent des erreurs. Après confirmation du fournisseur, une transaction D1 marque `media_assets.purged_at`, la tâche `deleted` et ajoute l'audit. Si B2 réussit mais que D1 échoue, le lease expire et le retry peut répéter sans danger le DELETE idempotent. Les tâches sont conservées comme traces immuables.

Aucune tâche de purge n'a été créée et aucun objet B2 n'a été supprimé. Le PDF QA rejeté reste privé. Ne pas exécuter le traitement réel avant revue manuelle du média et de l'absence d'entitlement.

## Inspection antivirus

Le binding MEDIA_SCANNER doit être un Cloudflare Service Binding vers un service interne de confiance. Le contrat attendu est :
- requête POST https://media-scanner.internal/scan avec le flux binaire du média;
- en-têtes serveur Content-Type, X-Media-Id, X-Media-Size et X-Media-Product-Id;
- réponse JSON de taille maximale 4 KiB contenant status (clean ou infected), scannerName, scannerVersion, signatureDatabaseVersion, sha256 (64 caractères hexadécimaux) et bytesScanned (entier égal à la taille exacte de l'objet);
- le scanner doit consommer le flux entier, calculer lui-même SHA-256 et renvoyer bytesScanned comme entier exactement égal à X-Media-Size; l'API refuse désormais tout résultat dont le nombre d'octets manque, n'est pas un entier sûr ou diffère de la taille privée D1. Le scanner doit utiliser une base de signatures active et renvoyer clean uniquement après inspection complète;
- timeout, erreur, réponse incomplète ou scanner absent : état error/pending, jamais clean; le média reste privé;
- les fichiers ne doivent pas être envoyés à un service public tiers sans revue de confidentialité, de quota et de coût.

Blocage actuel : aucun service ClamAV/antivirus interne n'est déployé ou lié à Preview. Le endpoint renvoie donc HTTP 503 avant de lire le média. Aucun résultat propre n'est simulé. Il faut provisionner et tester un scanner interne adapté aux limites de taille/temps Cloudflare avant de prétendre que l'antivirus est opérationnel.

## Avant toute ouverture des uploads vendeurs

1. FAIT : migrations 0010 et 0011 appliquées à D1 Preview après confirmation des migrations précédentes; vérifier à nouveau le schéma après chaque évolution.
2. Déployer un scanner interne réel derrière MEDIA_SCANNER et vérifier les cas EICAR, PDF/MP4/WebM valides, fichier tronqué, signature inconnue, timeout et réponse falsifiée.
3. Tester les téléchargements privés de bout en bout, l'autorisation admin et l'isolation des objets.
4. Ajouter une purge séparée, explicitement approuvée, pour les objets rejected après contrôle des achats/entitlements et avec audit/retry durable.
5. Ajouter un ordonnanceur seulement après validation des quotas gratuits, des leases et de l'observabilité.
6. Refaire les tests Preview et la revue de sécurité; garder Production, paiements et retraits désactivés.
