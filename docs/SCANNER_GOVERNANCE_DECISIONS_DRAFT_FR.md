# Dossier de décisions à valider — scanner privé

**BROUILLON — ni approbation juridique, ni consentement, ni activation.** L'architecture et les flags actuellement déployés restent inchangés. Les tests ClamAV clean/EICAR sur GitHub Actions ont déjà réussi, run 48780839319 attempt 2. Ne pas reprendre les essais lourds sur téléphone. Le média pilote reste privé, pending, sans scan réel.

## A. Question contractuelle à adresser au fournisseur

Demander à GitHub une confirmation écrite applicable au compte et plan réels : l'usage ponctuel de GitHub Actions hosted runners pour analyser automatiquement les fichiers privés des vendeurs d'une marketplace est-il autorisé comme traitement opérationnel? Le cas d'usage est distinct du développement et des tests. Le DPA couvre-t-il les contenus binaires, métadonnées et journaux? Quels lieux de traitement, sous-traitants, garanties de transfert, rétention, suppression et incidents sont couverts? Aucun fichier, identifiant vendeur, secret ou exemple réel n'est joint à cette demande. Conserver la réponse et la référence de revue dans le registre privé. En l'absence de confirmation satisfaisante, choisir un processeur compatible distinct après revue; Codespaces ne constitue pas une échappatoire.

## B. Propositions de rétention à soumettre au responsable et au conseil compétent

| Catégorie | Proposition non adoptée |
|---|---|
| Fichier de travail scanner | Aucun artifact/cache; suppression à la fin du traitement et en cas d'échec; vérifier garanties réelles du processeur |
| Logs techniques | Métadonnées minimales sans contenu, nom privé, token ni URL signée; rétention cible 7 jours pour les logs spécifiques au scanner si le fournisseur la permet |
| Soumissions abandonnées/rejetées | Délai de recours proposé 30 jours puis examen de purge, sous réserve des obligations légales et des entitlements; aucune purge automatique activée |
| Produits approuvés | Conservation liée à la disponibilité et aux droits d'accès acheteurs, revue au retrait du catalogue |
| Attestations/consentements/audit | Durée à fixer et justifier après analyse obligations légales, litiges et minimisation; conservation séparée et accès limité |

Ces valeurs sont des propositions de travail, pas des délais légaux établis ni des réglages appliqués. Vérifier les sauvegardes, les copies du processeur et les exceptions légales avant adoption.

## C. Exercice des droits et retrait du consentement

Proposition : réception via le contact vie privée déjà fourni, numéro de dossier privé, vérification proportionnée de l'identité et de l'ownership, recherche des enregistrements concernés, réponse documentée et validation humaine. Ne jamais exiger ni conserver mot de passe/OTP. En cas de retrait du consentement, bloquer les traitements futurs et révoquer les jobs non démarrés conformément aux gates existants; examiner les jobs déjà commencés et les obligations de conservation. La nouvelle version de la notice et du consentement doit identifier le processeur choisi, les finalités, durées, droits et transferts. Enregistrer une nouvelle preuve par fichier, sans réécrire l'historique ni réutiliser le consentement d'une ancienne version incompatible.

## D. Preuves de sortie obligatoires

1. Revue contractuelle du processeur, DPA applicable et transfert international/CMIL selon la loi malagasy 2014-038 validés par les personnes compétentes.
2. Base juridique, finalités, rétention, droits et procédure de retrait approuvés; traiter séparément les données de tiers.
3. Notice et consentement finalisés/versionnés, preuve d'approbation propriétaire et preuve par fichier actualisée.
4. Vérifier la clé dédiée B2 readFiles/scope, queue, lease, HMAC, couverture complète et SHA-256, logs sans données privées. Ne pas activer automatiquement les flags.
5. Après autorisation explicite, un seul pilote privé, vérifier identité, intégrité, résultat et attestation; décision de modération humaine distincte.

Aucune référence de validation n'est inventée. Aucun contrat, consentement, transfert, purge ou activation n'est effectué par ce dossier. Références existantes : [gouvernance](PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md), [plan directeur](PLAN_DIRECTEUR_FR.md), [runbook GitHub](GITHUB_SCANNER_RUNBOOK_FR.md).
