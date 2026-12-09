# Académie Numérique — état opérationnel le plus récent (9 décembre 2026)

> Ce checkpoint prévaut sur les anciens instantanés historiques conservés plus bas dans ce README.

- Dépôt privé : `pascalnanousympathie-alt/digital-learning-marketplace`; PR #134 fusionnée dans `main` le 9 décembre 2026 à 18:11:59 UTC. Commit de merge : `b16f8e53b587ac3baedb13f07fdc96681d6e61c3`; HEAD `main` relu et confirmé.
- PR #134 a livré 27 fichiers modifiés : upload média universel privé, validation MIME par signature, callback scanner HMAC, métadonnées vidéo, migrations D1 0018/0019 et protections de modération.
- CI sur le HEAD de PR avant merge : #1714 (push) et #1715 (pull_request), **322/322 tests PASS, 0 échec**; invariants SQLite/ledger, syntaxe JavaScript et build PASS. Le merge commit conserve le même arbre de fichiers; aucun nouveau run post-merge n'était encore visible lors de la vérification.
- Cloudflare Pages Preview : `https://62e5b883.academie-numerique-preview.pages.dev`, déploiement du HEAD pré-merge `42d5c5d42c61fe125d10f0b360fc7e70bdb99141`, cinq étapes SUCCESS. Pas de smoke HTTP/UX direct : l'outil web ne peut pas ouvrir cette URL et Opera Browser Connector expire après 30 s. Ne pas présenter le contenu du site comme vérifié.
- Projet Cloudflare `academie-numerique-preview` : branche de production `main`, previews activés, **production deployments désactivés**. D1 Preview `digital-learning-marketplace-preview`, 19 migrations appliquées jusqu'à 0019.
- D1 Preview, lecture seule : 2 utilisateurs, 1 produit, 1 média; 0 inspection, 0 job de scan, 0 achat, 0 tentative Papi, 0 transaction wallet et 0 retrait. Aucun fichier vendeur réel n'a été scanné.
- **Scanner réel BLOCKED** : aucun binding `MEDIA_SCAN_DISPATCH` ni service privé ClamAV/FFprobe raccordé. L'étude `docs/SCANNER_FREE_TIER_FEASIBILITY.md` confirme que Workers Free ne garantit pas le scan complet jusqu'à 2 Gio; Containers nécessite un plan payant. Les médias non inspectés restent privés et non approuvables.
- **Auth E2E BLOCKED** : tests OIDC/Turnstile synthétiques PASS, mais aucun login Google/consentement ni challenge humain E2E vérifié; le navigateur connecté expire.
- **Paiement E2E BLOCKED** : logique Papi Sandbox/read-back/webhook/idempotence/ledger couverte par tests; aucun compte/credential Sandbox ni checkout externe E2E vérifié. BNB checkout reste désactivé.
- **Retraits** : intake idempotent, contrôles de solde/limites et gates KYC/risk; admin hold/reject uniquement, aucun approve/paid/payout automatique. Aucun retrait réel.
- Aucun secret lu/affiché, aucun fichier privé transmis à un tiers, aucun paiement ou mouvement de wallet réel, aucun service payant ni déploiement Production effectué.

## Travaux nécessitant un agent ou une intervention externe

1. Audit et smoke HTTP/UX de Preview avec navigateur fonctionnel.
2. Trouver un hôte privé réellement gratuit et durable pour ClamAV + FFprobe; si impossible, garder le scanner fail-closed. Aucun transfert de médias privés vers un scanner public.
3. Raccorder le scanner privé, le binding et une clé B2 limitée en lecture seule après vérification de l'hôte et des permissions.
4. OAuth/Turnstile E2E avec interaction humaine si le fournisseur l'exige.
5. Configurer un compte Papi Sandbox et exécuter les tests E2E uniquement en mode sandbox.
6. Définir KYC/compliance et limites opérationnelles avant tout déblocage de retrait.


