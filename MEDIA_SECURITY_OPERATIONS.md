# Sécurité et cycle de vie des médias privés

## Mise à jour — formats universels (2026-12-09)

- Les uploads vendeur acceptent tous les formats binaires jusqu’au plafond de 2 Gio. Les contrôles d’ownership, le stockage privé, le statut `pending` et la modération restent obligatoires.
- Le MIME est déduit côté serveur depuis les signatures binaires courantes; les formats inconnus sont stockés comme `application/octet-stream`. Le MIME navigateur n’est jamais une preuve de type.
- Les nouveaux objets utilisent `products/{productId}/{mediaId}` sans extension client. Les anciennes clés PDF/MP4/WebM sont tolérées uniquement si l’extension correspond au MIME enregistré.
- La migration `0018_universal_media_mime_types.sql` a été appliquée au D1 Preview le 2026-12-09. La table conserve ses index/leases; vérification : migration 0018 enregistrée, CHECK MIME étendu, 0 ligne multipart active, `PRAGMA foreign_key_check` vide. Production n’a pas été modifiée.
- PDF/MP4/WebM uniquement sont prévisualisables inline. Les archives, images/audio, HTML/SVG, exécutables et formats inconnus sont délivrés en pièce jointe opaque (`application/octet-stream`, `nosniff`).
- Le callback HMAC du scanner doit fournir `detectedMediaType` et `durationSeconds` issus de l’analyse du fichier. Un média vidéo ne peut pas être approuvé sans durée positive; le callback persiste ces valeurs dans `media_assets`, et la requête de modération bloque toute vidéo dont `duration_seconds` vaut 0.
- La migration `0019_video_duration_approval_guard.sql` ajoute un trigger SQLite qui refuse également toute mise à jour `review_status='approved'` pour une vidéo sans durée positive. Cette garde DB doit être appliquée au D1 Preview avant validation de l’approbation; elle n’est pas encore appliquée à Production.
- Le CI a validé les tests de signatures et de disposition sûre. Cela ne constitue pas une analyse antivirus des fichiers réels.
- Le scan de vrais fichiers vendeur est différé au lancement Production. Tant que le scanner privé complet n’est pas relié, les médias non inspectés restent privés/pending et ne peuvent pas être approuvés.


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
2. Déployer un scanner interne réel derrière MEDIA_SCANNER et vérifier les cas EICAR, documents, archives (y compris chiffrées), images/audio/vidéo, fichiers tronqués, signatures inconnues, limites de décompression, timeout et réponses falsifiées.
3. Tester les téléchargements privés de bout en bout, l'autorisation admin et l'isolation des objets.
4. Ajouter une purge séparée, explicitement approuvée, pour les objets rejected après contrôle des achats/entitlements et avec audit/retry durable.
5. Ajouter un ordonnanceur seulement après validation des quotas gratuits, des leases et de l'observabilité.
6. Refaire les tests Preview et la revue de sécurité; garder Production, paiements et retraits désactivés.

## Évaluation des moteurs et chemins de scan — 2026-12-06

Les options suivantes ont été écartées pour ce périmètre; aucune n'a reçu de média privé.

| Option | Limite constatée | Décision |
|---|---|---|
| Cloudflare Gateway AV | Le plan Free ne scanne pas les fichiers de plus de 15 MB; Gateway n'analyse pas les contenus reconnus comme vidéo, audio ou image. Ce service est un proxy de trafic, pas un binding de scan R2/Pages. | Inadapté aux vidéos de formation et aux fichiers volumineux. |
| ClamAV | Limite technique dure de 2 GiB par fichier; les fichiers au-delà peuvent être ignorés. Exigences recommandées : 3 GiB+ RAM et 5 GiB d'espace disque libre. | Candidat interne possible seulement pour les formats/tailles compatibles, sur un hôte isolé suffisamment dimensionné; pas sur le téléphone Android actuel. |
| PRX-SD (OpenPRX) | Le code actuel utilise une limite par défaut de 100 MiB, charge le fichier entier avec fs::read, et retourne un résultat clean lorsqu'un fichier dépasse la limite configurée. | Rejeté comme passerelle antivirus en l'état : le comportement oversized est incompatible avec le fail-closed. |
| ESET Server Security for Linux | Produit commercial; la configuration de taille peut être réglée, mais la documentation système consultée décrit une plateforme Intel/AMD x64. | Pas une solution gratuite/ARM64 vérifiée pour l'environnement présent. |
| GitHub-hosted runner | Machine éphémère, mais le média privé serait transféré à un sous-traitant externe; les minutes et quotas sont limités. | Aucune transmission sans consentement explicite et revue de confidentialité. |

Références techniques :
- Cloudflare Gateway AV : https://developers.cloudflare.com/cloudflare-one/traffic-controls/http-policies/antivirus-scanning/
- Limites ClamAV : https://github.com/Cisco-Talos/clamav/blob/main/docs/man/clamd.conf.5.in
- Ressources recommandées ClamAV : https://docs.clamav.net/
- Code PRX-SD : https://github.com/openprx/prx-sd/blob/main/crates/core/src/scanner.rs et https://github.com/openprx/prx-sd/blob/main/crates/core/src/config.rs
- ESET Linux requirements : https://help.eset.com/essl/12.1/en-US/system_requirements.html

État Android observé lors de l'audit : environ 1,3 GiB de RAM disponible et 6,8 GiB libres sur un volume utilisateur déjà occupé à 94 %. Aucun paquet ClamAV n'a été installé. Avec les exigences recommandées et les applications/services déjà actifs, le téléphone n'est pas une cible fiable pour héberger le scanner.

Conclusion : MEDIA_SCANNER reste non configuré. Les médias restent privés/pending et la modération doit rester fail-closed. Ne pas remplacer un scan complet par hash seul, YARA seul, scan partiel ou segmentation arbitraire d'une vidéo.

## Réévaluation des options gratuites — 2026-12-06 (sources officielles)

Une recherche complémentaire des offres Free confirme qu'aucune ne remplace actuellement un scanner interne privé pour les médias du marketplace :

| Option | Conditions vérifiées | Conclusion |
|---|---|---|
| Threatless Free | 5 scans par heure, upload maximum 10 MB; même plafond sur les plans publics payants. Les fichiers seraient transmis à un service externe. | Inadapté aux vidéos et fichiers volumineux; aucune donnée privée n'a été envoyée. Sources : https://trythreatless.com/pricing et https://trythreatless.com/docs/getting-started/quickstart |
| VirusTotal Public API | 500 requêtes/jour, 4/minute; interdiction explicite d'utilisation dans un produit ou service commercial. | Non utilisable comme scanner de marketplace, indépendamment de la limite de taille. Sources : https://docs.virustotal.com/reference/getting-started et https://docs.virustotal.com/reference/public-vs-premium-api |
| Cloudflare Containers | Non disponible sur Workers Free; exige le plan Workers Paid (minimum 5 USD/mois) avant consommation des ressources Containers. | Exclu par la contrainte zéro abonnement. Sources : https://developers.cloudflare.com/containers/ et https://developers.cloudflare.com/containers/platform/pricing/ |
| ClamAV self-hosted | Moteur open source local, mais limite technique dure de 2 GiB par fichier; `MaxScanSize` concerne le total des données extraites et ne lève pas `MaxFileSize`. | Reste un candidat pour un hôte privé suffisamment dimensionné et pour les fichiers compatibles, mais ne satisfait pas seul le périmètre de tailles sans limite. Sources : https://github.com/Cisco-Talos/clamav/blob/main/docs/man/clamd.conf.5.in et https://blog.clamav.net/2023/08/clamav-120-feature-version-and-111-102.html |

Décision : ne pas connecter Threatless, VirusTotal ou un service tiers public; ne pas activer Cloudflare Containers car il implique un plan payant; ne pas installer ClamAV sur le téléphone. Garder `MEDIA_SCANNER` absent, l'approbation des fichiers bloquée et les objets privés. Pour débloquer réellement ce point, il faut soit un hôte privé gratuit et fiable dont les ressources/limites ont été vérifiées, soit une décision explicite de modifier la contrainte de coût ou le périmètre maximal des fichiers. Aucun résultat antivirus n'est simulé.

## Contrat d'attestation de scan complet — 2026-12-06

Le serveur exige maintenant, en plus de `bytesScanned === byte_size`, deux champs booléens obligatoires dans la réponse du scanner :

- `scanComplete: true` — le moteur a terminé l'analyse de l'objet complet.
- `limitsExceeded: false` — aucune limite de taille, d'extraction, de récursion ou de temps n'a interrompu l'analyse.

Tout champ absent, faux, mal typé ou toute limite dépassée entraîne un résultat `error` et aucune approbation. Les deux attestations sont incluses dans la réponse et dans le journal d'audit. La taille reçue seule ne prouve pas qu'un moteur a réellement analysé tous les octets.

Pour un futur adaptateur ClamAV :

- La documentation Cisco-Talos indique que `MaxFileSize` est limité en interne à 2 GiB; tout fichier ou fichier embarqué supérieur est ignoré. `MaxScanSize` est un budget distinct pour les archives et données extraites.
- Configurer explicitement `AlertExceedsMax yes`; l'adaptateur doit convertir `Heuristics.Limits.Exceeded`, les erreurs, timeouts et résultats incomplets en `scanComplete: false` ou `limitsExceeded: true`, jamais en `clean`.
- Garder les limites de protection contre les archive bombs; ne pas désactiver `MaxScanTime`, `MaxScanSize`, `MaxRecursion` ou `MaxFiles` pour simuler une couverture illimitée.
- Ne retourner `scanComplete: true` et `limitsExceeded: false` qu'après un résultat ClamAV positif de fin de scan, sans indicateur de limite dépassée, avec le nombre exact d'octets de l'objet complet.

Sources officielles :
- https://blog.clamav.net/2023/08/clamav-120-feature-version-and-111-102.html
- https://github.com/Cisco-Talos/clamav/blob/main/docs/man/clamd.conf.5.in
- https://docs.clamav.net/manual/Usage/ClamdProtocol.html
