# Codespaces — environnement de développement Académie Numérique

## Préparation et limites vérifiées le 12 décembre 2026

Repository : pascalnanousympathie-alt/digital-learning-marketplace. PR #170 draft; branche `fix/ops-agent-current-preview-origin-20261210`. GitHub CLI authentifié a listé zéro Codespace. La machine `basicLinux32gb` (2 CPU, 8 Gio RAM, 32 Gio stockage) est disponible. Le GET du rapport de facturation de décembre a retourné HTTP 404 avec diagnostic de scope OAuth `user` manquant. Le solde inclus exact n'a pas été obtenu par l'API. Le contrôle navigateur authentifié de Billing → Budgets and alerts a ensuite confirmé un budget Codespaces de 0 USD avec Usage blocked. Aucun changement de budget, moyen de paiement ou permission OAuth.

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

Cette commande a créé une seule instance après confirmation du garde-fou de coût et de la liste vide. Les metadata confirment la bonne branche, le devcontainer, la machine 2 CPU/8 Gio/32 Gio et le timeout de 10 minutes. L'état Available a été observé. **Ne pas relancer create** : conserver l'instance existante, sans publier son identifiant dans le dépôt.

## Diagnostic SSH réel et correction

Le premier `gh codespace ssh` a échoué avec `failed to start SSH server`. Le conteneur CI validait le runtime mais ne testait pas la présence du serveur SSH nécessaire au CLI. Le Dockerfile ajoute désormais `openssh-server`; le preflight vérifie `/usr/sbin/sshd` sans démarrer de service. Le CLI Codespaces gère le serveur à la demande. Ne jamais exposer le port SSH, injecter une clé manuellement ou désactiver les vérifications d'identité. Le correctif doit être validé par CI, puis l'instance existante doit être mise à jour vers la configuration exacte et reconstruite. Vérifier son état et la propreté de son worktree, préserver toute modification; ne pas lancer un rebuild aveugle de l'ancien Dockerfile. Un accès au terminal web peut être nécessaire si SSH reste inaccessible. Ne pas confondre Available et validation effective par SSH. Après validation ou en cas de blocage, arrêter l'instance pour conserver le compute inclus; son stockage subsiste.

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

## Rebuild réel et suite SSH — 12 décembre 2026

L'instance unique précédemment créée a été reconstruite une fois (commande `gh codespace rebuild -c <instance>`, sans --full, metadata clean). La requête est revenue avec succès, état Rebuilding puis Available. Nouvelle tentative SSH : `failed to start SSH server`, même erreur de démarrage; les logs de création n'ont pas pu être obtenus. Le correctif openssh-server dans GitHub est validé en CI, mais le HEAD et le Dockerfile réellement utilisés par l'instance ne sont pas attestés. Ne pas déduire que le paquet est installé dans cette instance, ne pas répéter rebuild/SSH à l'aveugle. Stop ciblé effectué et état Shutdown relu. Aucun coût ou permission modifié.

L'accès VS Code Web à l'instance existante est nécessaire pour inspecter le worktree, sans dépendre du SSH. Le connecteur Opera disponible permet navigation/lecture mais pas saisie terminal. Ouvrir [Codespaces](https://github.com/codespaces), instance academie-numerique-dev, puis terminal. Vérifier repo, branche, HEAD et état avant toute action. Si et seulement si clean, fetch de la branche officielle puis inspection du commit vérifié en checkout détaché (préserve le ref local, pas de reset/merge/pull). Exemple source validée au checkpoint :

```sh
cd /workspaces/digital-learning-marketplace
git branch --show-current
git rev-parse HEAD
git status --short
test -z "$(git status --porcelain)" && git fetch origin fix/ops-agent-current-preview-origin-20261210 && git switch --detach 0aaad13d622370d520158bbfcec53625a5c44743
grep -n openssh-server .devcontainer/Dockerfile
````

Si dirty, arrêter et préserver. Vérifier que la ligne openssh-server existe, puis palette VS Code → Codespaces: Rebuild Container (pas Full Rebuild). Confirmer dans le terminal `test -x /usr/sbin/sshd`; ensuite seulement tester SSH par le CLI et exécuter le preflight/tests. Un detached checkout n'est pas une branche de développement à pousser; garder le ref existant intact. Arrêter l'instance après usage. Aucun nouveau Codespace ni changement de budget.
