# Preuves d'intégration marketplace, scanner et finance

12 décembre 2026. Branche PR #170 draft. Source candidate `6e0fb9b192d328e02d35dda8774142bb7408d16e`.

## Preuves CI

| Run | Résultat et diagnostic |
|---|---|
| [48946722238](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48946722238) | Premier test lifecycle : fixture de tiers incorrecte dans le troisième achat; deux scénarios réussis, 200 au lieu de 404 pour le véritable acheteur. Correctif test seul. |
| [48946767888](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48946767888) | 483/483, trois modèles de commission et trois providers simulés; remboursements et entitlement PASS. |
| [48946881208](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48946881208) | Extension retraits reproduit bug audit : requête rejet déjà terminale -> HTTP 409 mais compteur audit 2 au lieu de 1. |
| [48946979018](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48946979018) | Correctif runtime 8fd1e5d9, 483/483, rejeu/rollback et réservations PASS. |
| [48947142578](https://github.com/pascalnanousympathie-alt/digital-learning-marketplace/actions/runs/48947142578) | 483/483, intégration claim/callback/trigger scanner ajoutée, vidéo/PDF clean, consentement révoqué/périmé, infected et failed, modulation Admin distincte. |

Browser QA PR 48947147465 completed/success.

## Reproduction

```sh
node --test tests/marketplace-lifecycle.sqlite.test.mjs
npm test
python3 scripts/verify-purchase-reversal-schema.py
npm run build
```

Node 24 CI. L'adaptateur D1 de test exécute les véritables SQL sur `node:sqlite` avec toutes les migrations, transactions BEGIN/COMMIT/ROLLBACK et foreign_keys. Les réponses réseau sont interceptées par des fixtures; aucune requête fournisseur ne sort. RSA/JWKS et Turnstile simulés, vrais vérificateurs auth, rôle lu en DB. Upload/objet et consentement initiaux sont fixtures locales. Les flags d'approbation scanner ne concernent que l'objet politique cloné en mémoire, la politique réelle draft est testée comme refusée. Les verdicts antivirus signés sont synthétiques et n'exécutent pas le moteur ClamAV. Aucune approbation réelle inventée.

## Périmètre fonctionnel vérifié

- Bootstrap formation admin, refus vendeur non éligible, achat formation et perte éligibilité après refund; achat PDF seul insuffisant.
- Métriques catalogue, visibilité produits/media pending, droits acheteur, intégrité des octets fixture et interdiction d'accès tiers.
- Checkout MVOLA, ORANGE_MONEY, AIRTEL_MONEY simulés; création unique, read-back sandbox exact, signature invalide et read-back live refusés, callback PENDING puis SUCCESS, duplicate sans double ledger.
- Admin+affilié 50/50; tiers 50/25/25; vendeur auto-affilié 50/50 avec arrondis entiers, somme exacte net payé et frais 137 MGA séparés. Le checkout de ce scénario n'applique pas de remise; pas de preuve de parcours remise réel.
- Deux refunds et un chargeback fictifs, réversions atomiques, accès révoqué, soldes revenus à zéro, aucun appel payout.
- Retraits KYC/risque/limites test-only, idempotence, réservation et propriété, aucun approve/paid, refus du remboursement si réserve insuffisante avec rollback complet.
- Audit review retrait : état terminal/ID inconnu sans nouvel audit, erreur UPDATE avec rollback de l'INSERT audit. Le correctif lie la décision à un identifiant d'audit créé conditionnellement dans le même D1 batch. Aucun RBAC ou seuil modifié.
- Scanner : contrat job/lease/nonce, rejet consentements périmés/révoqués avant claim, gate draft refusée, HMAC/incomplétude/limites, exactitude hash/byte count, replay callback, clean/infected/failed, visibilité privée et publication conditionnée à la décision Admin.

## Déploiements observés

Stable e14967a3-055e-4979-b509-a64b4a2c67bf / source 0aaad13d; candidate 37a6aae7-e63d-4c16-9b36-f74ba7ae537f / source 6e0fb9b192d328e02d35dda8774142bb7408d16e. Les deux sont des Preview, deploy success. Contrôle DC public : 9/9 chacune, 3 routes health/config/catalogue 200, 5 routes authentifiées GET 401 et hash/MIME WebP 06 exact. Papi sandbox et BSC désactivés dans config réelle. Ce contrôle ne prouve pas la correction review retrait via une mutation distante. Aucun test de retrait réel. Production da1f1528-f708-46ba-a963-1b88ab4c613f inchangée, auto false.

## Limites et reprise

SQLite et l'adaptateur de test ne sont pas un E2E du Worker compilé sur le D1 distant. Tester le correctif runtime sur D1 local avant promotion stable selon un gate backend explicite. Le moteur ClamAV a déjà passé clean/EICAR GitHub Actions; ne pas relancer lourd sur téléphone. Restent autorisation contractuelle de scan réel, consentement/protection des données, essai upload réel complet, fournisseur sandbox autorisé, wallet externe, contrôle conformité/payout et préparation lancement. Codespace existant Shutdown; erreur SSH persiste, même chemin d'accès aux logs; pas de nouvelle tentative identique. Aucun travail sur production ou paiement live.
