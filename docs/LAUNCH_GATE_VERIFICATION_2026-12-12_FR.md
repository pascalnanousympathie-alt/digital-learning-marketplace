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


## Contrôle complémentaire après autorisation de renouvellement des clés — 12 décembre 2026

Nouvelle inspection **non destructive**, effectuée sur les comptes connectés et l'appareil Vanessa, sans copie de secret.

1. **Google Candidate** : navigateur isolé ouvert sur l'alias exact et snapshot `NON CONNECTÉ`; D1 Candidate : zéro utilisateur réel (une seule ligne système), zéro produit, zéro achat, zéro tentative Papi, zéro scan job. Aucune session Google ni Turnstile réelle certifiée. Le connecteur Opera a expiré sans résultat, ce qui ne constitue pas un succès d'authentification. Une intervention sur le compte Google/Turnstile avec consentement du propriétaire demeure indispensable ; aucun credential JWT ni rôle inventé.
2. **B2** : outil local `b2` version 5.0.4. Clé d'administration historique trouvée sous permission locale 0600 : `b2 account authorize` avec session éphémère en cache isolé a répondu `AUTH_REJECTED`, code retour 1. Clé uploader historique : nouvelle tentative d'autorisation sans fuite de secrets, code retour 1, classe d'échec non encore caractérisée. Le simple `b2 key list` effectué avant l'autorisation ne prouvait pas que zéro clé existait ; aucune conclusion de cet ordre n'est retenue. **Aucune capacité `writeKeys` vérifiée**, donc aucune clé Candidate créée : il faut un accès B2 capable de `writeKeys` dans un canal de confiance, créer la clé limitée au bucket Candidate et au préfixe `products/`, vérifier `deleteFiles/readFiles/writeFiles` par Native v4, stocker dans le secret store Pages Candidate, puis et seulement puis qualifier le profil v3. Ne pas élargir l'ancien bucket ou réutiliser une clé historique sans preuve.
3. **Papi** : browser isolé sur `https://dashboard.papi.mg/authentication/login`, page affichant la connexion marchand ; **aucune session marchand ouverte** et aucune clé API sandbox vérifiée. Aucun compte ou clé Papi créés. Même après authentification du marchand, vérifier que l'application est un vrai sandbox, que le webhook signé fonctionne et que les frais et statuts sont réconciliés sans mouvement réel ; `isTestMode` seul ne suffit pas.
4. **Scanner** : revue contractuelle/opérationnelle GitHub Actions et transfert international non approuvés. ClamAV clean/EICAR sur fixtures déjà PASS; **aucun scan réel de Trading Malagasy ni transfert vers GitHub**. Qualifier un processeur autorisé, établir la notice, la rétention, les droits et le consentement à jour par fichier, puis approbation documentée avant toute lecture du média privé.

**Code & CI :** sur HEAD précédent `f2a947b163bc16a0fe5737be3d7444f276a621da`, les quatre workflows Linux, Browser QA, Operations Agent et Devcontainer `completed/success`. Les tests ciblés Papi/Google/B2 ont déjà donné 63/63 PASS sur checkout local ancien `d6d03b2`, sans prétention à un test réel fournisseur.

**Données sensibles et mutations :** aucune valeur de clé, mot de passe ou jeton diffusée. Pas de clé créée, pas de paiement, de scan privé, de mutation D1, de déploiement Production ni de merge. La permission générale de poursuivre les travaux ne remplace pas une authentification fournisseur valide, un accord juridique ou un consentement OAuth réel.

**Actions indispensables avant le lancement :** (a) validation login utilisateur sur Candidate, (b) accès B2 administratif valide `writeKeys` et installation sécurisée d'une clé Candidate à portée minimale, (c) approbation processeur/notice/consentement scan, (d) accès marchand Papi sandbox officiel et clés API de test installées directement dans le secret store.
