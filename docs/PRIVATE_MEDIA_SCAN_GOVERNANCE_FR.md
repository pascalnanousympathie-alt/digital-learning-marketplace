## État de reprise — 12 décembre 2026

Le test ClamAV clean/EICAR sur GitHub Actions a réussi (48780839319, attempt 2). Le refus CI et les limites RAM du téléphone ci-dessous sont historiques; ne pas les réintroduire comme blockers actuels. Codespaces et Actions sont dédiés au développement/tests. L'usage opérationnel de GitHub-hosted runners pour les médias vendeurs reste soumis à une confirmation contractuelle écrite ou un processeur compatible distinct, plus revue de protection des données et consentement. Aucun scan réel ou transfert nouveau autorisé par ce checkpoint.

---

# Gouvernance du scan des fichiers privés — Académie Numérique

## Checkpoint factuel — 11 décembre 2026

Le code applicatif `87365b30...` contient les drafts notice/consentement **draft-2**, avec les coordonnées publiques exactement fournies: Pascal Nanou Sympathi, pascalnanousympathie@gmail.com, Antananarivo. À **15:51:57 Madagascar**, la readiness V6 du déploiement `6836934e...` retourne **200 JSON, 25 checks/13 blockers**: quatre checks B2 vrais, versions draft-2 exactes et contrôle par fichier vrai; scanner false, records draft/pending. L'identité/contact ne sont plus manquants; rétention, base juridique, procédures des droits/retrait et revue du processeur restent à établir.

**Historique:** à **15:37:12 Madagascar**, la readiness V5 `7426502c...` était 200 JSON, 25/13, avec les versions **draft-1**. Cette preuve ne doit pas être réétiquetée draft-2. La clé scanner B2 dédiée a été réellement revalidée à **15:15:18 Madagascar (12:15:18 UTC)**: bucket `academie-numerique-private`, préfixe `products/`, capability unique `readFiles`; métadonnées uniquement, aucun objet listé/lu/téléchargé. Ces contrôles ne sont pas des scans antivirus.

Le workflow ClamAV synthétique GitHub utilise uniquement des fixtures clean/EICAR, sans secrets ni média vendeur. La CI actuelle est refusée avant toute step; aucun verdict ClamAV Linux nouveau. Le préflight local de préparation est implémenté et testé (20/20), avec correction du faux rejet Android. Diagnostic réel final **15:55:33 Madagascar**: Android / Node 26.4.0 reconnu, ClamAV 1.5.5 / signatures 28208 fraîches, FFprobe 8.1.2; ~870 MiB disponibles et ~5,07 GiB temporaires restent sous les budgets conservateurs du projet de 4 GiB / 6 GiB. Neuf blockers locaux, `engineVerdict=unverified`, `scannerReady=false`; aucune clé, requête réseau, lecture B2, claim ou analyse antivirus. L'ancien essai clean/EICAR avait expiré après 180,28 s sans verdict; aucun OOM n'est prouvé.

Les autorisations de préparation et correction technique sont données. Aucun média vendeur réel n'a été transféré. Les points contractuels et de transfert des sections 3 et 4 restent à instruire avant tout traitement réel; le préflight ne valide ni processeur local ni consentement et ne réinterprète aucune preuve historique.

**Statut au 10 décembre 2026 : PRÉPARATION TECHNIQUE EN COURS — AUCUN TRANSFERT VERS GITHUB ACTIONS AUTORISÉ.**

Ce document est un dossier de travail. Il ne constitue ni un avis juridique, ni une décision de conformité, ni une preuve que le DPA GitHub est applicable au compte.

## 1. Traitement envisagé

- Finalité : détection antivirus et vérification de métadonnées techniques avant modération.
- Fichier source : objet privé Backblaze B2, bucket `academie-numerique-private`, préfixe `products/`.
- Destinataire technique envisagé : runner GitHub Actions hébergé par GitHub.
- Données nécessaires : contenu du fichier, nom et type MIME, taille, identifiants techniques média/produit, identifiant vendeur, empreinte SHA-256, statut du scan, versions du moteur et de la base de signatures, horodatages.
- Résultat propre : ne publie jamais un produit. La décision de publication reste une action de modération distincte.
- Le runner ne doit pas imprimer le contenu, les métadonnées privées ou les secrets dans les logs; aucun artifact/cache contenant les fichiers ne doit être créé.

## 2. Notice de confidentialité — version provisoire

**Responsable du traitement :** Pascal Nanou Sympathi, Antananarivo.  
**Contact vie privée :** pascalnanousympathie@gmail.com, Antananarivo.

Les fichiers déposés restent privés dans le stockage de l'application. Si le dispositif de scan est ultérieurement activé, le contenu du fichier et les métadonnées strictement nécessaires pourront être transférés temporairement au runner GitHub Actions pour un contrôle antivirus et technique. Les services utilisés comprennent Backblaze B2 pour le stockage privé, Cloudflare Pages/D1 pour l'application et ses métadonnées, et GitHub Actions pour l'analyse automatisée.

GitHub indique que ses services peuvent traiter des données dans plusieurs lieux, notamment aux États-Unis et dans d'autres pays où GitHub, ses affiliés et sous-traitants opèrent. Le lieu précis d'exécution de chaque runner n'est pas garanti par ce dossier. Les journaux du workflow sont distincts du disque temporaire du runner : GitHub indique une rétention par défaut des logs/artifacts de 90 jours, configurable pour un dépôt privé dans la limite de 400 jours. Le workflow doit être configuré pour ne jamais écrire le contenu des fichiers dans les logs et pour ne créer aucun artifact contenant le fichier.

Les données personnelles éventuellement présentes dans un document peuvent être traitées pendant le scan. Les données sensibles (santé, biométrie, génétique, opinions politiques, convictions religieuses, appartenance syndicale, vie sexuelle) et les données personnelles de tiers ne doivent pas être soumises au scanner sans analyse et base juridique distinctes. Le consentement du vendeur ne vaut pas automatiquement consentement des personnes tierces mentionnées dans le fichier.

Les durées de conservation des médias, empreintes, résultats et preuves de consentement, la base juridique précise et les modalités d'exercice des droits d'accès/rectification/opposition doivent encore être complétées avant publication.

## 3. Transfert international — point bloquant

La loi malagasy n° 2014-038 du 9 janvier 2015 :
- Art. 13 : le consentement doit être explicite, libre, spécifique et informé.
- Art. 14–17 : finalité déterminée, sécurité, sous-traitance sur instruction, garanties suffisantes et base légale.
- Art. 20 : transfert vers un État étranger soumis à une protection similaire; à défaut, autorisation possible de la CMIL avec garanties suffisantes; des dérogations, dont le consentement indubitablement informé de l'absence d'un niveau similaire, sont prévues dans les conditions de l'article.
- Art. 27 : information sur l'identité du responsable, finalités, catégories de données, destinataires, droits et transferts.

**Décision actuelle :** le niveau de protection applicable à la destination réelle des runners, la portée du DPA GitHub pour ce compte, les garanties contractuelles et les éventuelles formalités CMIL ne sont pas établis. Aucun transfert de média vendeur vers GitHub Actions ne doit commencer tant que ce point n'est pas validé.

## 4. Revue du sous-traitant GitHub — pré-évaluation, non approuvée

Éléments publics observés :
- GitHub documente les runners GitHub-hosted comme des machines virtuelles isolées et éphémères, détruites après le job.
- GitHub indique que les logs/artifacts sont conservés par défaut 90 jours et que les dépôts privés peuvent configurer une durée entre 1 et 400 jours.
- Le GitHub Data Protection Agreement prévoit des traitements/transferts vers les États-Unis et d'autres pays où GitHub et ses sous-traitants opèrent.
- La liste officielle des sous-traitants publiée par GitHub précise qu'elle s'applique aux services couverts par le DPA pour les clients Enterprise.

À vérifier avant approbation :
1. Le DPA est-il effectivement applicable au plan et au compte GitHub qui exécuteront ce dépôt privé ?
2. Les termes contractuels couvrent-ils le rôle de GitHub comme sous-traitant pour le contenu des fichiers, pas seulement les données de compte ?
3. Quelle destination géographique réelle et quels sous-traitants sont concernés par le service Actions ?
4. Quelles garanties de transfert et formalités CMIL sont nécessaires au regard de l'article 20 ?
5. Confirmer la rétention des logs, artifacts et caches; imposer zéro artifact/cache contenant des médias.
6. Vérifier la chaîne d'actions utilisée, les permissions minimales, les secrets, le réseau sortant, les journaux et la suppression du fichier temporaire.
7. Conserver l'évaluation, le contrat applicable, la décision et sa référence dans le registre d'audit.

**Statut : BLOCKED pour le scan de fichiers vendeurs en production.** Les conditions publiques additionnelles de GitHub indiquent que GitHub Actions ne peut être utilisé que pour développer et tester des applications. L'analyse antivirus de fichiers vendeurs réels constitue un traitement opérationnel/production, pas un simple test. Il faut une confirmation contractuelle écrite de GitHub autorisant explicitement cet usage, ou choisir un autre processeur. En outre, l'applicabilité du DPA au compte/plan et la conformité du transfert depuis Madagascar ne sont pas démontrées. Aucune donnée vendeur réelle ne doit être envoyée à GitHub Actions.

## 5. Consentement vendeur par fichier

Le formulaire demande une case explicite pour chaque fichier sélectionné. Le backend :
- refuse la création multipart sans `scanConsentAccepted=true` et les versions exactes de notice/consent;
- calcule et stocke les SHA-256 du texte de notice et de consentement;
- conserve l'identifiant vendeur, le média, les versions et l'horodatage;
- crée la preuve dans D1 dans la même transaction que l'enregistrement du média;
- écrit un événement d'audit dédié;
- exige une preuve active non révoquée lors de la réservation d'un job de scan.

Les textes courants de notice et de consentement sont en version `draft-2`, avec les coordonnées du responsable fournies par l'utilisateur. Les références `draft-1` du checkpoint V5 décrivent l'état historique vérifié; toute preuve antérieure conserve sa version et son empreinte d'origine. Cette version provisoire ne constitue pas une autorisation de transfert tant que les validations ci-dessous ne sont pas terminées. Un fichier sans preuve active correspondant aux versions et hashes exacts ne peut pas être scanné.

## 6. B2 — cible minimale du scanner

- Bucket exact : `academie-numerique-private`.
- Préfixe exact : `products/`.
- Capability unique : `readFiles`.
- Aucun `listFiles`, `writeFiles`, `deleteFiles`, `listBuckets` ou autre capability additionnelle.
- La réponse réelle `b2_authorize_account` doit confirmer `allowed.buckets` avec le seul bucket, `allowed.namePrefix = "products/"`, et `allowed.capabilities = ["readFiles"]`.
- La Master Application Key ne doit jamais être utilisée par le runner.
- Application Key scanner dédiée créée et scope réel vérifié le 11 décembre 2026 à 15:15:18 Madagascar: bucket/préfixe exacts et `readFiles` uniquement; vérification d'autorisation sans accès à un objet.

## 7. Approbations requises

| Contrôle | État |
|---|---|
| Notice finale avec responsable, contact, base juridique, durées et droits | DRAFT |
| Information complète sur transfert international et garanties Art. 20 | BLOCKED |
| Consentement explicite versionné par fichier | Implémenté en D1, version DRAFT |
| Revue contractuelle GitHub/DPA et sécurité du runner | BLOCKED — conditions Actions dev/test uniquement; confirmation écrite requise |
| Clé B2 dédiée et preuve de scope exact | VÉRIFIÉ — autorisation B2 réelle du 11 décembre, bucket/préfixe/readFiles exacts; aucun objet consulté |
| Approbation du propriétaire après revue complète | PENDING |
| Activation du scanner | DISABLED |

## 8. Sources de référence

- Loi malagasy n° 2014-038, texte officiel : https://www.bmoi.mg/wp-content/uploads/2023/12/2015-01-09-Loi-n%C2%B02014-038-Protection-des-donnees-a-caractere-personnel.pdf
- GitHub — Secure use / hardening GitHub-hosted runners: https://docs.github.com/en/actions/reference/security/secure-use
- GitHub — retention of workflow logs and artifacts: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- GitHub — Data Protection Agreement: https://github.com/customer-terms/blob/main/data-protection-agreement.md
- GitHub — Additional Product Terms (Actions: development/testing only): https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features
- GitHub — Subprocessors: https://docs.github.com/en/site-policy/privacy-policies/github-subprocessors
- Backblaze — Application key capabilities: https://www.backblaze.com/docs/cloud-storage-application-key-capabilities
- Backblaze — Create and manage application keys: https://www.backblaze.com/docs/cloud-storage-create-and-manage-app-keys
