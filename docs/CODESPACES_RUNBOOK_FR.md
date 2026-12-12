# Codespaces — environnement de développement Académie Numérique

## Préparation et limites vérifiées le 12 décembre 2026

Repository : pascalnanousympathie-alt/digital-learning-marketplace. PR #170 draft; branche `fix/ops-agent-current-preview-origin-20261210`. GitHub CLI authentifié a listé zéro Codespace. La machine `basicLinux32gb` (2 CPU, 8 Gio RAM, 32 Gio stockage) est disponible. Le GET du rapport de facturation de décembre a retourné HTTP 404 avec diagnostic de scope OAuth `user` manquant. Le quota restant et le plafond de dépense effectif ne sont donc pas attestés. Ne pas élargir les permissions automatiquement.

- GitHub Free personnel : 120 core-hours et 15 GB-month de stockage inclus par mois, selon la documentation; ce n'est pas une preuve du solde du compte.
- Une machine 2 CPU consomme deux core-hours par heure active. Un Codespace arrêté continue de consommer du stockage.
- Avant création : vérifier dans [Billing](https://github.com/settings/billing) le solde inclus, le compte facturé, et l'absence de facturation excédentaire (absence de moyen de paiement valide ou plafond bloquant à zéro pour Codespaces). Aucun abonnement, auto-recharge ou augmentation de budget sans autorisation.
- Un seul Codespace, machine basicLinux32gb, timeout de 10 minutes. Ne jamais supprimer un Codespace avec du travail non sauvegardé. Connaître la rétention automatique.
- Node 24, Python, SQLite; image officielle Node/Debian 12, tag évolutif dans cette famille, non un digest immuable. Aucun secret d'application ni scanner lourd au démarrage. Les ports de développement sont privés par défaut dans Codespaces : vérifier leur visibilité réelle après création.
- Le workflow de QA construit l'image et teste le runtime sans réseau ni secrets applicatifs; il ne prouve pas la création d'un Codespace réel ni son quota.

## Démarrage après validation de la facturation

Vérifier le compte, la liste existante et le HEAD distant avant création. Ne pas utiliser main ou le ref stable comme espace de travail.

```sh
gh codespace list
gh codespace create --repo pascalnanousympathie-alt/digital-learning-marketplace \
  --branch fix/ops-agent-current-preview-origin-20261210 \
  --machine basicLinux32gb --devcontainer-path .devcontainer/devcontainer.json \
  --display-name academie-numerique-dev --idle-timeout 10m --default-permissions
```

Cette commande crée une ressource et n'a pas été exécutée. En l'absence de preuve du quota et du garde-fou de coût, rester en CI et poursuivre les travaux indépendants. Ne pas répéter une création incertaine : relister d'abord les Codespaces.

## Validation dans le terminal cloud

```sh
git remote get-url origin
git branch --show-current
git status --short
git rev-parse HEAD
bash .devcontainer/preflight.sh
npm test
python3 scripts/verify-purchase-reversal-schema.py
npm run build
```

Préserver tout worktree dirty. Pour les API, utiliser fixtures/SQLite et Pages local explicitement isolé, sans `--remote`, sans secrets réels et sans déploiement. Installer Playwright uniquement à la demande en reprenant les versions et commandes de `.github/workflows/ui-responsive.yml`. Le moteur ClamAV est déjà validé sur des fixtures GitHub Actions : ne pas relancer le test lourd sans modification pertinente.

Après chaque session : vérifier le diff, sauvegarder et relire le commit, arrêter uniquement le Codespace identifié. Aucun port public, transfert de contenu vendeur privé ou traitement opérationnel 24/7 dans Codespaces.

## Références

- https://docs.github.com/en/billing/concepts/product-billing/github-codespaces
- https://docs.github.com/en/codespaces/troubleshooting/troubleshooting-included-usage
- https://cli.github.com/manual/gh_codespace_create
- https://github.com/devcontainers/images/tree/main/src/javascript-node
