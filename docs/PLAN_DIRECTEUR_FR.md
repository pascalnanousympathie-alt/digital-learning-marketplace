# Plan directeur — Académie Numérique, 12 décembre 2026

Source de vérité : code et PR #170; consulter PROJECT_STATUS et PARALLEL_ORCHESTRATION_RUNBOOK. Desktop Commander (connexion choisie par le propriétaire) sert au contrôle léger. Codespaces sert au développement Linux interactif, GitHub Actions aux tests/CI. Ni l'un ni l'autre ne remplace l'autorisation de traitement de médias vendeurs opérationnels. Cloudflare Pages/Functions + D1 et B2 privé restent le runtime.

| ID | Travail | Critère de sortie / dépendance |
|---|---|---|
| CS-01 | Compte, quota et garde-fou coût | Solde et plafond bloquant attestés |
| CS-02 | Devcontainer | Configuration relue, build et runtime CI validés |
| CS-03 | Un Codespace 2 CPU | Après CS-01 et CS-02; branch/HEAD/ports privés confirmés |
| CS-04 | Tests Codespaces | Preflight, npm test, invariants SQLite, build, arrêt |
| DOC-01 | Continuité | Etat actuel, preuves privées hors dépôt public; Instructions ChatGPT vérifiées séparément |
| UI-01 | Smoke launcher | Hash WebP, HTTP, rotation, contraste, navigateur |
| UI-02 | Preview stable | Diff ref/artefact stable, auth/config préservés; pas de force push |
| SEC-01 | Consentement/processor review | Notice/droits/rétention/transfert, preuves et approbations réelles |
| SEC-02 | Scanner intégration synthétique | Erreurs, tailles, hashes, leases, HMAC, refus consentement obsolète |
| SEC-03 | Scan privé pilote | Après SEC-01, moteur autorisé; revue Admin distincte |
| MKT-01 | Multi-vendeur, catalogue, bibliothèque | E2E synthétique, backend persistant, éligibilité après achat, entitlement |
| FIN-01 | Papi sandbox | Moyens supportés, webhooks signés/idempotents, accès test |
| FIN-02 | Attribution/commissions | Net payé après remise, frais séparés, reversal/chargeback |
| FIN-03 | Wallet hybride multidevises | Ledger équilibré, pending/available/reserved, signature externe sans custody |
| FIN-04 | KYC, risque, retraits sandbox | Limites, holds, revue humaine, aucun payout live |
| OPS-01 | Operations Agent | Diagnostic, alertes, recovery; pas de faux succès |
| LAUNCH-01 | Pré-lancement | Sécurité, copyright, backup/restore, performance, validation humaine |

Les tests marketplace/finance avec fixtures avancent indépendamment des gates de scanner réel. Production, paiements, retraits et crypto live restent désactivés. Réseau social, analytics vendeurs, facturation stockage PR #5 restent conditionnés aux décisions métier.

- Préserver le stack HTML/CSS/JS, Functions, migrations D1. Tests ciblés, suite complète, invariants, syntaxe, build, Browser QA; sauvegarder et relire SHA exact.
- Aucun reset, clean, stash, rebase, pull, force push, overwrite dirty work, merge ou changement Production non autorisé. Protéger secrets et données privées.
- ClamAV clean/EICAR GitHub Actions déjà réussi (run 48780839319 attempt 2); pas de retour à un scanner lourd sur Android. Les anciens échecs billing et RAM téléphone ne sont plus des blockers CI.
- Le média pilote est déjà uploadé. Ne pas répéter. La readiness 25 contrôles / 13 blockers du dernier audit authentifié concerne la gouvernance. Pas de scan réel avant autorisation contractuelle de l'usage opérationnel ou processeur compatible, revue conformité et consentement actualisé.
- Commission : Admin avec affilié 50/50; vendeur et affilié distinct 50/25/25; vendeur auto-affilié 50/50. Remboursements et réversions dans le ledger.
- Identifier le premier step en échec, diagnostiquer, corriger; pas de relance identique. Trois tentatives maximum avec diagnostics distincts. Continuer les chantiers indépendants.
- Les détails du média pilote restent dans le registre privé; modifier les snapshots publics courants ne supprime pas les commits historiques.

[Runbook Codespaces](CODESPACES_RUNBOOK_FR.md) · [Etat](../PROJECT_STATUS.md) · [Runbook](../PARALLEL_ORCHESTRATION_RUNBOOK.md) · [Gouvernance scan](PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md).

## Avancement vérifié — 12 décembre 2026, intégration locale

| ID | Résultat / limite restante |
|---|---|
| CS-01/02/03 | Budget bloquant attesté historiquement, instance unique, devcontainer CI success |
| CS-04 | SSH réel non validé; instance Shutdown; diagnostic logs dépendant SSH |
| UI-01/02 | Stable launcher validée, 6 fonds; smoke stable revalidé 9/9 |
| SEC-01/03 | Gouvernance et autorisation de traitement réel requises; inchangées |
| SEC-02 | Pipeline claim/callback et triggers PASS sur fixtures; ClamAV synthétique déjà validé |
| MKT-01 | Lifecycle authentifié SQLite PASS, publication, accès/refund; upload réel complet distinct |
| FIN-01 | Trois providers simulés et callbacks HMAC PASS; compte/API Papi sandbox réel non vérifiés dans cette session |
| FIN-02 | Trois splits, attribution et réversions équilibrées PASS; frais distincts; scénario remise réelle reste à valider |
| FIN-03 | Wallet MGA, réservations, solde et rollback PASS; multi-devises/external signing à poursuivre |
| FIN-04 | Gates limites/KYC/hold/rejet et audit atomique PASS sur fixtures; aucun payout et aucune validation réglementaire réelle |
| OPS-01 | Operations Agent CI success; diagnostic SSH isolé, aucun faux succès |
| LAUNCH-01 | Pas prêt pour lancement réel; ne pas publier en production |

Source applicative 6e0fb9b192d328e02d35dda8774142bb7408d16e. Linux CI 48947142578 : 483/483. [Preuves et limites](MARKETPLACE_LIFECYCLE_QA_FR.md). Ne pas répéter les tests lourds déjà passés ni contourner les gates.
