# Préparation du scanner local — Académie Numérique

## Orientation actuelle — 11 décembre 2026

Le propriétaire a demandé que la charge antivirus soit exécutée dans GitHub Actions et ne pèse plus sur Android/Termux. Suivre le [runbook GitHub du scanner de test](GITHUB_SCANNER_RUNBOOK_FR.md) pour la prochaine vérification du moteur. Les diagnostics locaux ci-dessous sont conservés comme preuves et outils facultatifs; ne pas relancer de scan lourd, installer de daemon ou attendre une augmentation des ressources du téléphone pour poursuivre la CI GitHub.

## Périmètre

Ce préflight prépare un hôte local Linux/Termux pour une évaluation ultérieure. Il n'exécute aucun antivirus sur un fichier, ne prend aucun job, ne contacte ni B2 ni Preview et ne signe aucun callback. Il ne lit pas les fichiers de credentials et ne les charge pas dans les processus de diagnostic.

Il ne remplace pas le scanner existant dans `scripts/run-private-media-scan.mjs`. Le futur raccordement local devra réutiliser ce scanner, son contrôle de taille/hash, FFprobe, les signatures HMAC, les leases et le consentement actif par fichier. Aucun adaptateur run-once, daemon, cron, endpoint public ou activation n'est ajouté par cette préparation.

Le rapport distingue les contrôles préparatoires du résultat antivirus réel. `engineVerdict` reste `unverified` et `scannerReady` reste `false`, même si les versions, ressources et déclarations sont correctes. Un exit `1` avec rapport JSON est le résultat attendu tant que des prérequis restent bloqués; exit `2` signale des arguments non pris en charge ou un échec global du diagnostic.

## Utilisation locale

Node.js 24 ou plus récent est requis. Les valeurs de plateforme Node `linux` et `android` sont admises : Termux peut annoncer `android` alors que les métriques `/proc` sont disponibles. Le contrôle de plateforme ne dispense jamais des vérifications réelles de mémoire, disque, fichiers et permissions. Toute autre plateforme reste bloquée. Depuis une copie vérifiée du dépôt, indiquer explicitement le dossier des signatures. Exemple pour l'installation Termux actuellement documentée :

```sh
CLAMAV_DATABASE_DIRECTORY=/data/data/com.termux/files/usr/var/lib/clamav \
  node scripts/private-media-scan-local-preflight.mjs
```

L'option unique `--preflight` est équivalente au comportement par défaut. Aucun argument `--run-once`, chemin de média ou option d'activation n'est accepté. Il n'est pas nécessaire de fournir un secret, un fichier `.env`, `GITHUB_OUTPUT` ou `RUNNER_TEMP`. Ne pas faire `source` d'un fichier de secrets pour ce diagnostic.

`SCANNER_LOCAL_TEMP_ROOT` peut désigner un dossier temporaire local existant. Par défaut, le script utilise le dossier temporaire du système. Il refuse un chemin relatif, un lien symbolique final, un propriétaire non fiable ou un dossier accessible en écriture à d'autres utilisateurs sans sticky bit. Un dossier parent partagé avec sticky bit, tel que `/tmp`, est admissible car le script crée son propre sous-dossier privé.

Pour conserver le rapport, l'opérateur peut capturer la sortie JSON dans un nouveau fichier privé et la relire. Le script n'imprime ni les valeurs d'environnement, ni les erreurs brutes, ni les chemins privés. Il retourne uniquement la plateforme reconnue, les versions numériques et les métriques de ressources issues des outils système.

## Contrôles réellement effectués

- Lecture de `/proc/meminfo`, en distinguant `MemAvailable`, `MemTotal`, `SwapFree` et `SwapTotal`. Une métrique absente ou incohérente reste bloquante; la mémoire totale et le swap ne remplacent pas la mémoire disponible.
- Lecture de l'espace disponible pour l'utilisateur sur le système de fichiers temporaire avec `statfs`.
- Vérification des permissions du dossier temporaire. Un sous-dossier `0700` et un petit fichier fixe `0600` sont créés pour vérifier les droits réels, puis retirés. Aucun fichier existant n'est modifié. Le nettoyage vérifie l'identité des fichiers et ne fait jamais de suppression récursive d'un dossier partagé ou inconnu.
- Vérification des métadonnées et droits de lecture des seuls fichiers connus `main.cvd`/`.cld`, `daily.cvd`/`.cld`, `bytecode.cvd`/`.cld`. Cela ne vérifie pas leur intégrité cryptographique et ne charge pas le moteur antivirus complet.
- Au maximum deux commandes sans shell : `clamscan --database=<dossier explicite> --version` et `ffprobe -version`. Chaque commande est limitée à 10 secondes et 16 Kio de sortie. En cas de dépassement, seul le processus de diagnostic lancé par ce script est arrêté. Aucun scan, EICAR, `freshclam`, changement de signatures ou arrêt d'une autre application n'est exécuté.
- Réutilisation de `clamAvDatabaseArgs` et `parseClamAvVersion` du scanner existant. Les signatures doivent dater de moins de 24 heures; une date située plus de cinq minutes dans le futur est également rejetée.
- Lecture des métadonnées du manifeste et des déclarations publiques déjà présentes dans l'environnement du processus. Les versions sont comparées au manifeste courant; aucune valeur `draft-1` ou `draft-2` n'est codée en dur. Aucune variable n'est modifiée.

## Budget conservateur

Le préflight exige **4 Gio de `MemAvailable`** et **6 Gio d'espace temporaire disponible**. Ces seuils ne sont pas abaissables par argument ou variable d'environnement.

ClamAV recommande au moins 3 Gio de RAM avec sa base standard et indique 4 Gio comme valeur préférée dans sa documentation de conteneur. Le choix de 4 Gio **disponibles**, plutôt que simplement installés, est une réserve prudente de ce projet pour cohabiter avec le système et FFprobe. Il ne garantit pas à lui seul le traitement de tous les fichiers de 2 Gio.

La réserve temporaire de 6 Gio est un budget de préparation du projet : fichier maximal de 2 Gio et marge de travail de 4 Gio. Ce n'est pas une mesure de consommation réelle de ClamAV. Une future validation complète devra mesurer le pic mémoire, le disque, les durées, la suppression et les cas limites sur l'hôte retenu. Le préflight ne réserve pas ces ressources; elles peuvent changer après sa mesure.

Sources primaires consultées le 11 décembre 2026 :

- [ClamAV — Recommended System Requirements](https://docs.clamav.net/#recommended-system-requirements).
- [ClamAV — Memory requirements](https://docs.clamav.net/manual/Installing/Docker.html#memory-ram-requirements).

Le snapshot Termux de cette session était `MemAvailable=857748 KiB` et `SwapFree=9068 KiB`, soit environ 838 Mio et 8,9 Mio. Il ne satisfait pas le budget mémoire. L'ancien essai synthétique s'est terminé par un timeout de 180,28 s sans verdict; ces métriques ne constituent pas une mesure de son pic RSS et ne prouvent pas un OOM. Ne pas relancer le même essai lourd sans nouvelle preuve de ressources suffisantes et instrumentation adaptée.

## Politique locale et autorisations

Les déclarations B2 exactes, les six flags de gouvernance, les références et les versions restent contrôlés. Leur présence locale n'est pas une nouvelle vérification B2 : le rapport indique toujours `b2Authorization=not-checked-offline`. Aucune clé n'est lue, autorisée, copiée ou créée.

Le manifeste courant décrit un processeur GitHub Actions; une approbation de ce processeur ne vaut pas approbation d'un hôte local. Le préflight réserve le champ de métadonnées `records.processorReview.executionBackend` avec la valeur `local-controlled-host` pour une future revue locale. L'absence de ce champ ou toute autre valeur produit le blocker `localProcessorPolicy`. Aucun champ, texte, approbation ou profil local n'est ajouté au manifeste par ce script. Modifier un champ ne constitue pas une approbation : les records, versions, références et flags restent aussi requis.

Avant un raccordement réel, la notice et le consentement devront décrire l'hôte local, son opérateur, la présence temporaire des fichiers, la sécurité et les durées. B2 et Cloudflare restent impliqués; le mot « local » n'efface pas leurs traitements. Les anciennes preuves de consentement ne doivent pas être réinterprétées comme une acceptation d'un autre processeur. Les gates serveur de consentement, version/hash, ownership et lease restent obligatoires.

Les règles de [gouvernance du scan](PRIVATE_MEDIA_SCAN_GOVERNANCE_FR.md) et de [faisabilité](SCANNER_FREE_TIER_FEASIBILITY.md) restent applicables. GitHub-hosted Actions reste réservé aux fixtures synthétiques dans ce projet. Résoudre la facturation Actions ne permet pas d'y transférer des fichiers vendeurs. Un téléphone Termux utilisé pour un essai local ne devient pas un hôte de production validé.

## Validation du code sans scan réel

```sh
node --test tests/private-media-scan-local-preflight.test.mjs
node --check scripts/private-media-scan-local-preflight.mjs
```

Les tests utilisent des versions et ressources simulées, ainsi que de petits fichiers temporaires de métadonnées. Ils vérifient la compatibilité Linux/Android sans contourner les seuils de ressources, le refus d'une plateforme non prise en charge, le refus d'un processeur GitHub pour le local, les versions dynamiques, la fraîcheur, l'absence de requêtes et de commandes de scan, l'absence de secrets dans la sortie et le nettoyage limité aux fichiers du préflight. Ils ne constituent pas un verdict clean/infected réel.
