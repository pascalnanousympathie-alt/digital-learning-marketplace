# Papi — cohérence des statuts après réversion et remise

12 décembre 2026. PR #170 draft, base de travail 09b0868d9b3d7a391ecd0b521bc8878a68d1d227. Tests exclusivement isolés, aucune donnée distante.

## Régression reproduite

Après une réversion réelle dans la fixture SQLite, la tentative Papi garde son statut historique paid. Les routes GET /api/papi/status et POST /api/papi/checkout considéraient ce statut comme suffisant pour déclarer un achat payé, même lorsque purchases.status était refunded ou chargeback. Le premier test ciblé a échoué sur HTTP 200 au lieu de 409.

## Correctif

- Priorité à l'état actuel de l'achat, y compris la relecture concurrente du checkout. Une réversion renvoie 409 avec refunded/chargeback, sans lecture ou création fournisseur. Une incohérence tentative paid / achat non payé est bloquée.
- L'interface retire le lien et l'expiration d'une commande annulée après une réponse authentifiée portant son identifiant exact; l'état terminal ne réutilise pas la commande et un nouvel achat exige une action distincte. L'affichage historique payé ne promet plus l'accès courant; actualisation du statut disponible. Les droits effectifs restent contrôlés par le serveur.
- La notification fournisseur du paiement historique reste acquittée comme duplicate sans nouvelles écritures ni restauration d'accès; ce n'est pas le statut courant de l'entitlement.
- Aucun changement de RBAC, de migration, de politique de remise, de secret, de configuration fournisseur ou de fonctionnalité live.

## Tests ciblés

Commande Node 26.4.0 (Termux, worktree isolé):
`node --test tests/marketplace-lifecycle.sqlite.test.mjs tests/papi-terminal-ui.test.mjs tests/papi-checkout.test.mjs tests/papi-status.test.mjs`

**22/22 PASS**, 0 fail/skipped/cancelled. Le lifecycle vérifie les trois chemins statut, reprise par purchaseId et clé idempotente après chaque refund/chargeback, puis le replay de notification historique, sans appel fournisseur ni mouvement supplémentaire. Le harness VM vérifie retrait des liens, état exact, refus d'une réponse pour une autre commande et isolation des erreurs d'autres routes.

## Remise — preuve et limite

Commande synthétique préautorisée uniquement par insertion dans la SQLite en mémoire: brut 12 001 MGA, remise 2 002 MGA, net 9 999 MGA, frais prestataire 137 MGA séparés. Notification signée simulée au montant brut rejetée, remise arbitraire envoyée par le navigateur rejetée, notification au net acceptée. Allocations Admin 5 000 / affilié 4 999, ledger équilibré puis réversion avec soldes à zéro. Les trois répartitions sans remise et les protections retraits restent testées.

Cela prouve la comptabilisation et la réversion d'une remise déjà autorisée, pas l'existence d'une règle commerciale de remise, ni un véritable checkout remisé chez Papi. Le choix de la politique, son calcul serveur et la validation sandbox réelle restent ouverts.

## Suite et limites

Suite générale locale (Node 26.4.0): `node --test --test-concurrency=2 tests/*.test.mjs` **494/494 PASS**, zéro échec/skipped/cancelled, exit 0, durée 123525 ms. `python3 scripts/verify-purchase-reversal-schema.py` : 20 migrations, foreign keys et invariants financiers, scan/modération et réversion PASS. Syntaxe des trois fichiers JS modifiés, `npm run build` et `git diff --check` PASS. Ne pas déclarer le nouveau HEAD validé par Linux CI, Browser QA ou Preview avant lecture de leurs preuves exactes. Pas de merge ou de promotion stable. SEC-01/03 (gouvernance, consentement et scan opérationnel), CS-04 SSH, checkout Papi réel sandbox et reprise vendeur inter-appareil restent distincts; ne pas répéter les essais lourds déjà réussis.
