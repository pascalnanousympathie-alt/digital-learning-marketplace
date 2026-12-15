## 15 décembre 2026 — Exclusion de la piste précédente et décision de coût

Le titulaire exclut définitivement la piste d'hébergement précédemment proposée; ne pas la rechercher, la reproposer ni tenter de créer un compte. Les entrées historiques ci-dessous sont conservées pour traçabilité uniquement. Vérification documentaire des alternatives: Hugging Face CPU Basic affiche 16 GB/50 GB mais la création d'un Space Docker/Gradio compute nécessite désormais un plan payant (https://huggingface.co/docs/hub/en/spaces-overview). Blaxel annonce des crédits gratuits mais facture le compute et le stockage (https://blaxel.ai/pricing); aucun plafond zéro frais du compte n'a été confirmé. Modal Starter annonce 30 USD de compute inclus par mois et facture le dépassement (https://modal.com/pricing); aucun compte ou plafond effectif vérifié. Aucune de ces offres n'est certifiée disponible et gratuite pour ce projet. Aucun hébergement créé. Exiger une ressource privée Linux réellement accessible, 4 Gio disponibles, 6 Gio temporaires, coût nul confirmé et gouvernance approuvée avant provisionnement. Le scanner reste BLOCKED; ne pas transférer de média vendeur.

## 15 décembre 2026 — Candidat hôte privé à qualifier, sans création

Les inventaires Render et Railway connectés n'ont pas montré de service scanner Académie dédié. Ne pas réutiliser un service d'un autre projet. Render Free annonce 512 MB RAM, arrêt après inactivité, disque éphémère et pas d'entrée réseau privée; insuffisant pour notre préflight 4 Gio disponibles / 6 Gio temporaires. Sources: https://render.com/pricing et https://render.com/docs/free .

Option à instruire: OCI Always Free VM.Standard.A1.Flex, allocation maximale actuelle 2 OCPU / 12 GB RAM par tenancy, stockage bloc 200 GB partagé avec boot volumes dans home region. Proposer un seul hôte Ubuntu ARM64 dédié, budget cible 50 GB boot, aucun service applicatif exposé au public, accès admin strict, egress limité aux mises à jour et endpoints autorisés, aucun cron scanner ni credential B2 pendant le préflight. Vérifier disponibilité réelle de la shape, limites cumulées, compte et coût; les instances inactives peuvent être reprises et la création de compte demande généralement une carte. Sources officielles: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm et https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm .

Ne pas souscrire ni créer d'instance sur cette base. Aucun compte OCI ou capacité réel vérifié. Avant qualification: approbation de l'hôte/processeur, région/transfert/rétention, identifiants administratifs protégés, quotas Free et absence de paiement; exécuter le préflight existant sans secret puis essais synthétiques isolés, y compris mémoire/disque, ClamAV signatures fraîches, FFprobe, limites, nettoyage et callback. Le plan est un candidat technique, pas une garantie de disponibilité, de coût nul ni un scanner opérationnel. Le plafond d'inspection intégrale et les gates de consentement restent inchangés.

# Faisabilité du scanner privé sur les offres gratuites

**Évaluation datée du 9 décembre 2026 — Académie Numérique uniquement.**

## Décision

Ne pas tenter d'exécuter ClamAV + FFprobe pour des médias pouvant atteindre 2 Gio directement dans Cloudflare Workers Free. Ne pas créer de service payant et ne pas transférer les fichiers vendeurs à GitHub Actions, à un scanner public ou à un prestataire tiers.

Le flux applicatif reste **fail-closed** : un média non inspecté demeure privé et pending; le statut clean ne peut provenir que d'une attestation du scanner de confiance, puis l'approbation reste une décision de modération séparée.

## Preuves de contraintes Cloudflare

- Les Pages Functions peuvent appeler un autre Worker via un Service Binding. Le binding n'est qu'un canal d'appel interne; il ne fournit pas lui-même ClamAV, FFmpeg, un disque temporaire ni un hôte de processus natif.
- Le plan Workers Free indique 10 ms de CPU par invocation et 128 MB de mémoire. Ces limites ne permettent pas de garantir un scan antivirus complet et FFprobe d'un objet jusqu'à 2 Gio dans le Worker.
- Cloudflare Containers n'a pas de quota Free : la grille de prix indique « N/A » en Free et inclut des ressources Containers uniquement avec Workers Paid (abonnement de 5 USD/mois, puis éventuels dépassements).
- Sources Cloudflare consultées le 9 décembre 2026 :
  - https://developers.cloudflare.com/pages/functions/bindings/
  - https://developers.cloudflare.com/workers/platform/limits/
  - https://developers.cloudflare.com/containers/platform/pricing/

## Ce qui est déjà implémenté et testé

- Admission multipart privée jusqu'à la limite applicative de 2 Gio.
- MIME déduit depuis les signatures binaires; formats inconnus traités comme octets opaques.
- Job asynchrone avec nonce, lease, identité exacte du média/objet/taille et TTL.
- Callback HMAC à usage unique, hash SHA-256 et nombre exact d'octets exigés.
- Métadonnées de type et durée vidéo exigées; migration 0019 empêche l'approbation d'une vidéo sans durée positive.
- Tests synthétiques CI, dont EICAR dans le workflow historique; ces tests ne lisent aucun objet B2 vendeur.

## Prérequis avant raccordement d'un scanner réel

1. Hôte privé contrôlé et durable, avec ressources mémoire/disque suffisantes pour le fichier complet et ClamAV + FFprobe maintenus à jour.
2. Accès réseau privé/authentifié entre le dispatch Cloudflare et cet hôte; le endpoint ne doit pas devenir un scanner public ouvert.
3. Application Key Backblaze dédiée, limitée au bucket/préfixe nécessaire et en lecture seule. Ne jamais réutiliser la Master Application Key ni les credentials B2 d'upload.
4. Secret de callback HMAC injecté uniquement comme secret chiffré; aucune valeur secrète dans Git, logs ou le chat.
5. Téléchargement en flux vers stockage temporaire contrôlé, calcul SHA-256 et compteur d'octets sur le même flux, analyse complète, extraction FFprobe, effacement du temporaire garanti.
6. Tests synthétiques d'intégration et de panne (timeout, fichier tronqué, taille différente, signatures périmées, malware détecté, callback rejoué) avant d'activer le binding Preview.
7. Aucun passage en Production avant une revue distincte de confidentialité, sécurité, capacité et coûts.

## Options exclues pour l'instant

- **Workers Free seul** : limites CPU/mémoire incompatibles avec la garantie de scan complet 2 Gio.
- **Workers Containers** : nécessite Workers Paid; incompatible avec la contrainte actuelle « aucune nouvelle souscription ».
- **GitHub-hosted Actions** : ne doit jamais recevoir de fichier vendeur privé; convient uniquement aux fixtures synthétiques.
- **Scanner public ou API antivirus tierce** : transfert de contenus privés non autorisé.
- **Téléphone Android/Termux comme scanner de production** : disponibilité réseau, alimentation, mémoire, stockage temporaire et maintien des signatures ne sont pas garantis. Peut seulement servir à des essais locaux contrôlés, pas à une attestation de production.

## État courant

Aucun binding `MEDIA_SCAN_DISPATCH` n'est raccordé dans Pages Preview; aucun service ClamAV/FFprobe privé ni clé B2 scanner dédiée read-only n'est configuré. Le callback HMAC existant ne suffit pas à produire une attestation. Le scanner reste donc explicitement **BLOCKED** par l'absence d'un hôte privé gratuit et durable répondant aux exigences ci-dessus. Aucun service payant n'a été activé.
