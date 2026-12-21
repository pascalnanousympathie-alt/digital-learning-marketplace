# Agent Lea — Credential Bridge local (Académie Numérique)

**Date : 12 décembre 2026.** Agent Lea est le **nom opérationnel** du Credential Bridge V1 déjà installé sur le terminal Android/Termux autorisé. Ce n'est ni un nouveau service Cloudflare, ni le Worker Operations Agent, ni un agent navigateur ou un plugin MCP.

## Installation et preuve

- Exécutable existant : `~/.local/bin/cred-bridge`.
- Alias local ajouté sans écraser l'exécutable : `~/.local/bin/agent-lea` → `cred-bridge`.
- Contrôle après création : lien symbolique correct; `agent-lea self-test` **PASS** (AES-256-GCM round-trip, refus d'un mauvais mot de passe, refus d'une modification du chiffré, vecteur TOTP RFC).
- Coffre local chiffré conservé, fichier en mode `0600`, répertoire en mode `0700`. Aucun secret, mot de passe, token ni OTP révélé, copié dans GitHub ou transféré à Cloudflare.

## Contrat d'utilisation

- `agent-lea --help` : commandes disponibles.
- `agent-lea self-test` : test hors ligne ne déverrouillant pas le coffre de production.
- `agent-lea run [--map ENV=ENTRY] [--totp ENV=ENTRY] -- commande` : injection **temporaire** d'une entrée autorisée dans l'environnement du seul processus enfant, **après déverrouillage local interactif**.
- Le coffre ne doit jamais être copié vers le dépôt, un outil de CI, des logs, un ticket ou une conversation. Ne jamais afficher les valeurs, utiliser `set -x`, ni imprimer l'environnement d'un processus contenant des secrets.
- Vérifier les capacités du compte externe et les droits strictement nécessaires avant d'injecter une variable. En cas de doute, échec fermé et diagnostic sans valeur secrète.

## Frontières d'automatisation

- Agent Lea ne se connecte **pas** par lui-même au navigateur, à Google OAuth, à Turnstile ni aux connecteurs ChatGPT. Aucun compte, consentement, session ou rôle ne doit être simulé.
- Le Worker **Operations Agent** est distinct et conserve ses propres règles d'authentification, de diagnostic et de refus des actions non autorisées.
- Les identifiants B2 du bucket historique ne sont pas automatiquement admissibles pour le bucket **Candidate isolé**. La qualification de ce dernier exige le contrôle de portée exact avec `scripts/verify-b2-candidate-scope.mjs` avant toute activation; aucune réutilisation ou export sans preuve de compatibilité.
- Le déverrouillage du coffre et les consentements OAuth sont des interactions sensibles. La présence du coffre et le test cryptographique ne démontrent **ni** une connexion Google réelle **ni** la disponibilité de droits B2 Candidate.

## Ordre de reprise

1. Confirmer le terminal autorisé, l'alias `agent-lea`, les permissions et `self-test` sans accéder au coffre.
2. Auditer les variables **par nom et type uniquement** via les outils officiels Cloudflare; séparer Preview historique et Candidate.
3. Qualifier le scope exact de tout credential destiné à la Candidate avant sa mise en place par un canal de secrets approuvé; ne pas exposer sa valeur.
4. Vérifier les authentifications réelles via les contrôles normaux de l'application, sans contourner Google/Turnstile/RBAC.
5. Continuer QA, migrations et workflows de test indépendants. Ne pas activer scan réel, paiements live, production, merge ou publication sans les validations correspondantes.

**État de cette intervention :** alias local et self-test vérifiés; aucune authentification Google, déchiffrement du coffre, mutation B2/D1, configuration de secret distant ou déploiement déclenchés par Agent Lea.
