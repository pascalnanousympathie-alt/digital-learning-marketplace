# Pré-lancement — vérification des quatre gates, 12 décembre 2026

**Périmètre** : Académie Numérique, PR #170 (`fix/ops-agent-current-preview-origin-20261210`). Vérification non destructive effectuée via GitHub, Cloudflare, Opera Browser Connector et Desktop Commander Vanessa. Ce dossier est une preuve de diagnostic et de tests sur fixtures, **pas** une approbation de lancement.

## Vérifications réalisées

- GitHub : PR #170 ouverte, draft, non fusionnée; HEAD contrôlé avant ce document : `c6d99508c9d71fb5615167468bd2227c541a8629`.
- CI sur ce SHA : Linux CI, Browser QA, Devcontainer et Operations Agent `completed/success`.
- Desktop Commander Vanessa : appareil Android/Termux disponible; copie du PR ancienne `d6d03b2` et checkout de commissions séparé `1863d56`. Aucun checkout réinitialisé, aucun fichier non commité remplacé.
- Tests locaux ciblés **63/63 PASS**, exit 0 (suite du checkout `d6d03b2`, **et non** une preuve locale sur le HEAD distant actuel) : `node --test tests/papi-shared.test.mjs tests/papi-checkout.test.mjs tests/papi-status.test.mjs tests/papi-webhook.test.mjs tests/google-auth.test.mjs tests/verify-b2-scanner-scope.test.mjs`. Callback Papi rejette l'identité ou le statut non sandbox, demeure idempotent et évite le double mouvement de commissions; scope scanner B2 échoue fermé avant requête si credentials manquants et refuse bucket/préfixe/permissions non conformes. Tests synthétiques, aucun fournisseur réel sollicité.
- D1 Candidate (SELECT uniquement) : 1 utilisateur système connu, 0 produit, 0 achat, 0 tentative Papi, 0 job scan. D1 historique : 2 produits, 2 médias, 0 job scan.
- Opera : onglet Candidate déjà visible, mais la lecture de l'état authentifié a échoué sur délai du connecteur. Le connecteur ne démontre donc ni login réussi, ni erreur OAuth précise.
- Agent Lea : alias local du Credential Bridge avec coffre chiffré; aucune récupération de mot de passe/OTP/secret, aucune injection de credentials.

## Gates réels, non franchis

| Gate | État | Preuve manquante / action autorisée après validation |
| --- | --- | --- |
| Google OAuth/Turnstile | **NON PROUVÉ** | Compléter l'interaction utilisateur/consentement sur l'origine exacte; confirmer session CONNECTÉ et inscription D1 côté application. Aucun JWT, compte ou rôle simulé. |
| B2 Candidate | **BLOQUÉ** | Credentials scope exact bucket `academie-numerique-candidate-20261212`, ID `48122637d0a36b9ead230917`, préfixe `products/`, capabilities `deleteFiles/readFiles/writeFiles`, endpoint HTTPS us-east-005; autorisation Native v4 vérifiée, installation directe dans le secret store approprié, puis validation du mode v3. Ne pas réutiliser les credentials du bucket historique sans preuve d'autorisation du bucket Candidate. |
| Scanner réel et conformité | **BLOQUÉ** | Revue du processeur, droit d'usage opérationnel, transferts internationaux et législation malagasy, notice/rétention/droits approuvés, consentement vendeur valide au niveau fichier, owner approval. Le ClamAV GitHub Actions sur fixtures est déjà PASS, mais ce n'est pas le scan du PDF vendeur. Aucun upload de fichier privé vers Actions. |
| Papi sandbox réel | **BLOQUÉ** | Aucun `PAPI_SANDBOX_API_KEY` ni `PAPI_SANDBOX_SIGNING_SECRET` disponible dans l'environnement du terminal; pas de bindings Papi sandbox dans la configuration Candidate. Requiert une vraie boutique dédiée et un secret de signature installés via canal sécurisé, puis un scénario fournisseur sandbox signé et concilié. Le flag `isTestMode` seul n'autorise pas un essai sans risque. |

## Actions déjà prêtes et à préserver

- `scripts/verify-b2-candidate-scope.mjs` : contrôle de portée sans lecture d'objet, sortie non secrète et refus des autorisations excessives.
- `functions/_shared/papi.js` : refus du mode fournisseur non vérifié; checkout et webhook requièrent statut sandbox prouvé et signature valide.
- `docs/PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md` et `docs/SCANNER_GOVERNANCE_DECISIONS_DRAFT_FR.md` : décisions non approuvées à instruire, sans attestation fictive.
- Aucune mutation Cloudflare D1/B2, configuration distante, paiement fournisseur, scanner de média réel, merge ni déploiement Production dans cette vérification.

## Critère de sortie

Les quatre gates ne passent à **PASS** qu'après preuve du flux réel correspondant. L'état technique des tests synthétiques n'efface pas les exigences d'autorisation, de confidentialité ou de signature du fournisseur. Poursuivre les tests et corrections indépendants sans desserrer les protections.
