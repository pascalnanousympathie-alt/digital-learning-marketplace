# Qualification scanner offline — 14 décembre 2026

Base : PR #170, `98f0eba19f2425710aa9ed00f7df39323464a138`. Patch isolé, sans modification du profil Candidate v3 ni activation d'une route média.

- Un chargement des signatures pour deux fixtures (clean et EICAR), au lieu de deux exécutions de scan. Le contrôle de version reste distinct. Le gain de RAM/temps n'a pas été mesuré.
- Vérification de chaque chemin exact et de chaque verdict. Refus des erreurs, verdicts absents/dupliqués/inversés, signatures non EICAR, limites de scan et contenu chiffré. Nettoyage des fixtures temporaires.
- Linux isolé, Node 22.16.0 : node --check des deux fichiers modifiés et node --test tests/local-scanner-selftest.test.mjs : 15/15, échec 0, skipped 0. Exécutions ClamAV simulées. Bibliothèque inchangée, blob Git 4f17a0fdbafe1fd32b81559b1e138bc444e59462. Aucun binaire ClamAV disponible dans ce runtime.
- Vanessa : lecture de la précédente exécution distante en échec (Timeout - no response from device). Pas de nouveau scan lourd Android.
- Les qualifications D1 (export et restauration isolée, SHA256 revérifié) et B2 transport multipart (deux parties, reprise, lecture, plage, nettoyage de version) restent acquises selon le checkpoint local de qualification du 14 décembre. Elles ne prouvent pas le parcours applicatif v4.
- Ne pas activer le scanner privé, les gates de gouvernance, Papi, ni les paiements live. Préflight suivant : vrai ClamAV sur hôte qualifié, fixtures uniquement; puis identité Google/Turnstile, UUID média v4 dédiés, profil isolé et contrôles E2E. ANQA-02 doit être contrôlée depuis la session sécurisée avant tout checkout de test.

Branche de QA seulement. Aucun merge ni déploiement volontaire. Le préfixe CF-Pages-Skip évite le build Pages de ce commit non-runtime; les workflows GitHub Actions et les gates de livraison restent inchangés.
