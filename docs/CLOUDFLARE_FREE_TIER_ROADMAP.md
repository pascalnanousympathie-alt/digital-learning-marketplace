# Cloudflare — feuille de route gratuite (Académie Numérique)

Audit du compte et de la configuration Preview : 8 décembre 2026. Les quotas ci-dessous sont ceux publiés par Cloudflare au moment de l'audit ; ils peuvent évoluer. Ils ne constituent pas une garantie de service illimité.

## Ressources déjà utilisées

- **Pages + Pages Functions** : hébergement GitHub connecté. Les déploiements Preview sont actifs ; les déploiements Production restent désactivés.
- **D1** : base Preview digital-learning-marketplace-preview, binding DB, migrations 0001 à 0012. La migration 0009_seller_storage_billing.sql provient de la PR non approuvée #5 : ne pas l'appliquer à Production.
- **Backblaze B2** : les noms de variables Preview sont présents, mais la chaîne multipart upload → lecture/checksum → inspection → accès acheteur n'est pas encore prouvée.
- **Workers AI / AI Gateway / Queues / Workflows** : aucun binding ou ressource n'a été détecté dans l'audit.

## Optimisation appliquée

Le fichier public/_routes.json limite l'exécution des Pages Functions à /api/*. Les ressources statiques (HTML, CSS, JS, images) ne consomment ainsi pas le quota de requêtes Functions. Le script de build copie public/ vers dist/, donc le manifeste est inclus dans la sortie Pages.

## Produits utiles et limites Free

| Produit | Quota Free publié | Utilisation dans la marketplace | Décision |
|---|---:|---|---|
| Pages / Workers Functions | 500 builds Pages/mois, 1 build simultané ; 100 000 requêtes Workers/jour, 10 ms CPU par invocation | Hébergement et API | Déjà utilisé ; conserver les routes statiques hors Functions |
| D1 | 5 M lignes lues/jour, 100 000 écrites/jour, 5 GB de stockage total Free | Catalogue, comptes, commandes, ledger, audit | Source de vérité principale |
| Turnstile | 20 widgets, challenges/validations illimités, 10 hostnames/widget | Anti-bot pour login, upload et formulaires | À ajouter après confirmation du hostname Preview et configuration de Siteverify côté serveur |
| Queues | 10 000 opérations/jour, rétention 24 h | Traitement asynchrone des scans, notifications et nettoyage | À ajouter quand un scanner fiable et son consumer existent |
| Workflows | 3 000 étapes/jour, 1 GB de stockage Free ; CPU/requêtes partagés avec Workers | Orchestration upload → scan → revue humaine → publication | Option utile après disponibilité du scanner ; surveiller étapes et stockage |
| Workers AI | 10 000 Neurons/jour | Fallback IA interne et tâches non sensibles | Utiliser avec plafond applicatif et arrêt à la limite Free |
| AI Gateway | Fonctionnalités de base annoncées gratuites : analytics, cache, rate limiting | Observabilité et contrôle des appels IA | Facultatif ; désactiver la collecte de prompts et éviter toute conservation de données privées |
| R2 Standard | 10 GB-month, 1 M opérations Class A, 10 M Class B/mois ; egress direct gratuit | Stockage privé des vidéos/PDF | Non activé dans le compte ; n'activer qu'après décision explicite et vérification des coûts hors quota |
| KV | Quotas Free distincts | Cache/configuration non critique | Pas nécessaire tant que D1 suffit |
| Durable Objects | Quotas/usage distincts | Coordination fortement cohérente et sessions temps réel | Pas nécessaire pour le ledger actuel |
| Vectorize / AI Search | Quotas séparés | Recherche sémantique et recommandations | Phase ultérieure, après catalogue réel |
| Stream / Images / Browser Rendering | Tarification/quotas distincts | Vidéo gérée, transformation d'images, navigateur headless | Ne pas activer sans estimation et accord sur les coûts |

## Ordre d'implémentation recommandé

1. **Terminer l'authentification Preview** : créer un OAuth Web Client dédié à Académie Numérique et configurer uniquement son identifiant public dans Preview. Ne pas réutiliser un client d'un autre projet.
2. **Sécuriser les formulaires** : intégrer Turnstile avec vérification serveur Siteverify et tests anti-rejeu, sans remplacer Google OIDC ni RBAC.
3. **Prouver B2** : test privé temporaire multipart → GET/checksum → delete ; ne jamais exposer les object keys.
4. **Résoudre le scanner privé** : exiger couverture complète, SHA-256, nombre d'octets exact, version du scanner/signatures, scanComplete=true, limitsExceeded=false. Aucun média ne peut être approuvé sans cette preuve.
5. **Ajouter Queues** pour le scan/cleanup uniquement quand le scanner et le consumer sont disponibles.
6. **Ajouter Workflows** seulement si le parcours asynchrone nécessite des attentes/reprises durables ; garder les étapes et la rétention dans les quotas Free.
7. **Achever commandes, accès acheteur, remboursements et ledger** en environnement Preview/sandbox avant tout règlement réel.

## Garde-fous

- Ne pas activer Workers Paid, R2 au-delà du Free tier, auto-top-up, Stream, Images payantes ou autres add-ons.
- Ne pas activer les paiements, retraits, custody, Production ou seller billing dans ce chantier.
- Les secrets ne sont jamais lus, journalisés, committés ni affichés dans les réponses.
- Les quotas gratuits sont des plafonds ; une fois atteints, les opérations peuvent échouer jusqu'à la remise à zéro ou nécessiter un plan payant. Ne pas promettre « unlimited free ».
- Les clés Coarena doivent rester en Preview. Toute variable COARENA_API_KEY présente en Production doit être considérée comme une configuration erronée tant que l'utilisateur ne l'a pas explicitement approuvée.