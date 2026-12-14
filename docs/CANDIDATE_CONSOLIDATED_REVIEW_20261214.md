# Revue consolidée Candidate — 14 décembre 2026

Branche isolée de revue, sans merge des branches ni déploiement. Parent exact média `9a83acc0290c8d6d8b7f094d9fa714055ab12afd`; reprise des quatre blobs scanner vérifiés du commit `807f4d70c93014bae65fd03de2e2a54e631d97db`. Les deux branches QA et le HEAD `98f0eba19f2425710aa9ed00f7df39323464a138` de PR #170 restent inchangés. Pas de modification de profil Cloudflare, de base distante ni de permissions.

## Preuves réutilisables (ne pas les attribuer au nouveau SHA avant CI)

- D1: export distant 58 247 octets, restauration privée isolée, hash et intégrité vérifiés. 24 migrations. B2 transport multipart 2 parties, reprise, lecture SHA-256 et suppression de la version synthétique, selon checkpoint du 14/12.
- ClamAV réel sur fixtures clean/EICAR: run 49269193826, version 1.5.5, signatures 28211. Les blobs scanner restent identiques; aucune nouvelle qualification du moteur nécessaire sans changement pertinent. Le scan opérationnel des médias vendeurs est distinct.
- Média v4: durcissement du périmètre de fixture et vérification des blocs avant accès B2; reprise après reçu PUT incertain sans rejeu d'écriture. Linux CI 49280938925: 605/605. Candidate compilé 49280939022 et Browser QA 49280938883: SUCCESS. Ces preuves ne concernent pas un transfert distant réussi.
- Cette consolidation doit passer une nouvelle CI intégrée (Linux, UI, Candidate compilé). Package de revue uniquement; ne pas le traiter comme autorisation de release.

## Gates non franchies

1. Réconciliation opérateur du multipart PDF synthétique précédemment interrompu: annulation non confirmée, commande de réconciliation refusée par le contrôle de sécurité. Ne pas contourner ce refus ni lancer un nouvel upload tant que l'objet exact n'a pas été rapproché. Pas d'élargissement de clé. Un 403 ne prouve pas l'absence.
2. Identité Google actuelle: la session navigateur de test a expiré. L'inscription historique n'est pas annulée. Le titulaire effectue Google/Turnstile dans une session autorisée; aucun mot de passe ni OTP en chat.
3. Isolation des écrivains: D1/B2 distincts de la Preview historique; inventaire des anciens déploiements et des credentials encore nécessaires pour certifier la gate complète. Conserver v3 active; aucune création de fixture distante ni activation v4 avant revue et preuve de rollback.
4. Papi ANQA: session Agent Lea inactive au contrôle local, aucune preuve nouvelle de validité ou de conservation des deux entrées. Ne pas renouveler automatiquement ANQA-02 ni utiliser un secret d'un autre projet. GET de contrôle avant tout POST; preuve de signature séparée; profils Papi et média mutuellement exclusifs.
5. Gouvernance scanner: ne pas assimiler le PASS ClamAV synthétique à une autorisation de traiter le PDF vendeur. Consentement, processeur et validation de conformité requis, modération distincte.
6. Trading Malagasy reste pending. Production NO GO; aucun paiement réel, publication, merge, changement de sécurité, budget ou déploiement production.

Source de vérité des preuves: PR #170 et runs référencés. Les résultats de la CI intégrée seront enregistrés séparément au SHA exact.

## Revue complémentaire — isolation des écrivains QA v4

Branche de revue `qa/v4-writer-isolation-20261214`, créée à partir de `071ab0cf742ce1a01c5db9b6fdd5c451d19e3321`; PR #170, branches QA d'origine et déploiement v3 inchangés. Diagnostic source: le chemin /api/me autorisait encore l'inscription en v4 et les POST de brouillon/notification étaient autorisés comme en v3. Ce sont des écritures hors qualification média/Papi. Le patch interdit l'inscription en v4, exige l'identité de la fixture préexistante pour /api/me et les routes workspace, refuse les écritures metadata, exige des UUID distincts, garde le comportement v2/v3 et les contrôles de propriété propres aux routes média/Papi. Tests SQLite et bundle compilé synthétiques; ajout du seul nom de branche au workflow de compilation QA locale, sans permission ou secret nouveau. Ne pas présenter cette fermeture locale comme isolation complète des anciens déploiements ni autorisation d'activation.

Contrôles complémentaires le 14/12: métadonnées des quatre déploiements Candidate réussis relues via API officielle: un seul profil v3 porte les quatre noms B2, deux profils v2 et un profil v1 ne les portent pas. L'API déploiement ne retourne pas les UUID D1 dans le champ deployment_config; ne pas inventer les bindings historiques. Artefact de drill fixture sur Vanessa en mode 0600, verdict passed=true, remoteWrites=0, providerCalls=0, roleChanges=0, actualFixtureCreated=false, ownerSessionVerified=false. Backup SQL 58247 octets, SHA256 f24fb81ab15f613b30b807bb7c9d2eb3645d155c8396b2e03c38c0c6db4fa8ce relu identique. B2 transport de 5242913 octets avec deux parties, hash/range et nettoyage confirmé, distinct du multipart PDF synthétique interrompu sans rapprochement. Ne pas rejouer le transfert ni contourner le refus précédent. ANQA-02 GET historique acquis, entrée ANQA_API_KEY manquante au dernier contrôle du coffre; préserver la clé existante et le canal opérateur. Aucun secret lu, publié ou copié. Pas de déploiement, de mutation D1/B2, de paiement ou de nouvelle identité.
