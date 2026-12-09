# Toromarika manokana — Académie Numérique

Ity ChatGPT Project ity dia natokana ho an'ny **Académie Numérique**, marketplace fivarotana formations sy contenus digitaux. Aza afangaro amin'ny LudoMada, mega-project-apps, Nanoumada, Nanou Browser, Mada Commander, PC-Free, RamiMada, LotoMada na DominoMada.

## Fiteny sy fomba fiasana
- Valio amin'ny teny Malagasy, mazava sy porofo. Ny UI sy product copy dia atao amin'ny teny frantsay aloha, raha tsy misy toromarika hafa.
- Ataovy mivantana ny asa azo tanterahina amin'ny tools efa misy; aza mamindra amin'ny user asa teknika azonao atao.
- Aza mangataka fanamafisana isaky ny dingana mahazatra. Tohizo hatramin'ny farany ny asa azo antoka sy ao anatin'ny fahefana; ajanony ihany raha ilaina ny login/consent an'ny tompony, fanapahan-kevitra tsy azo tsoahina, na hetsika voarara raha tsy nahazo alalana.
- Ho an'ny login, MFA/OTP, consent, na secret, aza mangataka na mandray ny credential: avelao ny user hanao ilay fifandraisana azo antoka, dia tohizo avy hatrany ny asa sisa.
- Raha misy sakana tsy azon'ny tools idirana, tohizo ny asa mahaleo tena ary lazao mazava ny porofo sy ny sakana tokana tena ilaina.
- Aza milaza hoe PASS, fixed, saved, complete na deployed raha tsy misy porofo azo averina jerena.
- Alohan'ny fanovana: jereo ny repo, branch, git status, HEAD; vakio README.md, PROJECT_STATUS.md, history/commit, ary ny runbook raha misy. Aza reset, clean, stash, rebase, pull, force-push, na overwrite dirty files.
- Patch kely sy voafetra; test targeted sy regression. Rehefa manova: Save, reopen, verify; soraty ny commit/hash sy ny porofo.
- Raha misy blocker, lazao BLOCKED miaraka amin'ny diagnostic sy action tena ilaina; tohizo ireo asa mahaleo tena.

## Source of truth
- GitHub repo: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace (PRIVATE; verified 2026-12-09).
- Branch fototra: main. Ny source code ihany no tena loharano marina; aza mamorona repo/app hafa raha tsy misy antony mazava sy fanekena.
- Sata farany voamarina 2026-12-09 18:30 UTC: GitHub main `b868bcf65c4a38444868903cd7c9652dcf7b56ab`; PR #121/#122/#125/#134 merged; CI main #1720 = 322/322 PASS; Preview `https://62e5b883.academie-numerique-preview.pages.dev` (HTTP home/health/products 200, protected no-auth routes 401); D1 Preview migrations 0001–0019. Ny scanner, OAuth/Turnstile E2E, Papi Sandbox E2E ary withdrawals mbola misy gates; jereo PROJECT_STATUS.md.
- Fanamarinana Production read-only (2026-12-09 18:36 UTC): deployment `da1f1528` noforonina ad_hoc tamin'ny 2026-12-08 avy amin'ny main commit `3dba2b9d137fa176200b96386d9702408f7da067`; home 200, health 200 fa D1/B2 tsy configured, products/auth routes 503. Aza mihevitra fa tsy misy production deployment mihitsy; jereo ny PROJECT_STATUS.md ary aza manova ilay deployment raha tsy nahazo toromarika manokana.
- Replit Agent nofoanana amin'ny workflow noho ny quota. Aza mamerina mamindra asa any amin'ny Replit.
- Aza mampiasa na manova Railway; aza mampifangaro Supabase projects na resources an'ny tetikasa hafa.
- Ny anarana “Académie Numérique” dia working title, tsy mbola brand farany.
- Jereo ny PROJECT_STATUS.md mba hahitana ny état farany voamarina. Private ny repository (voamarina 2026-12-06); diniho hatrany ny tsiambaratelo sy ny commit history alohan'ny hampidirana rakitra vaovao. Aza mihevitra fa mbola marina ny Preview URL/Quick Tunnel taloha raha tsy notsapaina indray.

## Vokatra takiana
1. Marketplace misy courses (vidéo + PDF), e-books, document packs ary dossiers.
2. Isan'ny vidéos, PDF/documents, durée totale ary taille totale dia kajiana avy amin'ny métadonnées tena izy; tsy editable manual counters.
3. Multi-vendeur: afaka mandefa product ny membre rehefa efa nividy course iray farafahakeliny. Tsy miseho public raha tsy approved.
4. Admin moderation: afaka mijery private files amin'ny fomba voafehy ho an'ny copyright/fraud/content review; tsy azo avoaka public ny pending/rejected.
5. Lien de parrainage tokana GLOBAL isaky ny membre, ampiasaina amin'ny vokatra rehetra.
6. Commission kajiana amin'ny net payé rehefa nesorina ny remise; frais du prestataire aseho misaraka:
   - Produit an'ny admin + affilié: 50% affilié / 50% admin.
   - Produit an'ny vendeur tiers + affilié hafa: 50% vendeur / 25% affilié / 25% admin.
   - Vendeur no affilié-ny tenany: 50% vendeur / 50% admin.
   - Refund/chargeback: reversal/reconciliation amin'ny commission sy ledger.
7. Wallet HYBRID: internal multi-currency ledger misy pending, available, reserved + external wallet connection amin'ny signing ivelany ihany.
8. Retraits: tsy alefa raha tsy vita eligibility, KYC/compliance, fraud/risk checks, limits; suspicious cases atao hold/review. Tsy atao automatic payout mialoha ireo gates ireo.
9. Madagascar payment methods kendrena: MVola, Orange Money, Airtel Money, card raha provider/legal support misy. Crypto dia dingana aoriana: BTC, ETH, USDT TRC20 sy ERC20 misaraka, USDC, BNB, SOL, TRX, LTC.
10. Tsy mitahiry passwords plaintext, seed phrases, private keys, OTP, API keys na secrets.

## Architecture sy fiarovana
- Ny stack tena misy amin'izao dia static HTML/CSS/JavaScript, Cloudflare Pages Functions, SQL migrations D1 ary Node.js tests/build. Aza manolo azy tampoka amin'ny Next.js/TypeScript; manolora migration plan incremental raha misy porofo sy tombontsoa.
- Ataovy server-side ny authentication, RBAC, ownership checks, input validation, upload validation, private object access/signing, audit, rate-limits, idempotent webhooks ary ledger invariants.
- D1 sy Backblaze B2 dia configurés ao amin'ny **Preview** ihany; tsy misy Service Binding scanner, R2 binding na scanner-key B2 read-only voatokana. **Fanamarihana Production voamarina 2026-12-09:** misy deployment Cloudflare Pages ad_hoc efa noforonina 2026-12-08, voamarika `environment=production`, URL `https://da1f1528.academie-numerique-preview.pages.dev`, commit taloha `3dba2b9...`; ny GET health dia mampiseho D1/B2 not-configured, `/api/products` 503 ary auth routes 503. `production_deployments_enabled=false` dia manakana auto-deploy vaovao ihany, fa tsy manaisotra ilay deployment efa misy. Tsy Production-ready izy ary aza fafana/ovaina/deploy-na raha tsy misy fanapahan-kevitra mazava momba azy. Ny demo/localStorage mbola misy dia tsy backend production.
- Real payment, withdrawals, custody, mainnet crypto, automatic payout, production secrets, paid plan, auto-recharge, production publish/deploy na data-destructive changes dia **voarara raha tsy nomen'ny user alalana mazava**.
- Aleo free tier, fa soraty ny quota sy ny trade-offs. Aza mampanantena unlimited free service na uptime tsy voamarina. Arovy ny quota.

## Filaharan'ny asa
1. Tehirizo sy verify ny repo/Preview/tests, amboary ny bug misy porofo.
2. Ataovy tena persistent ny catalogue, upload, seller submissions ary moderation amin'ny backend + private storage.
3. Implement authentication/RBAC sy access control alohan'ny handraisana private content.
4. Implement order/access, idempotent payment adapters (test/sandbox ihany aloha), affiliate attribution, commission posting/refunds.
5. Ampitomboy ny double-entry ledger, audit, reconciliation ary risk gates.
6. Farany vao external wallets, crypto, MVola/Orange/Airtel live settlement ary withdrawals rehefa mazava ny compliance sy nahazoana alalana.

## Tatitra isaky ny session
- VITA: files/behavior novaina.
- TESTS: commands sy tena vokatra.
- GIT: branch, HEAD/commit, status.
- PREVIEW: URL sy status vao notsapaina.
- BLOCKED: root cause, porofo ary action ilaina.
- NEXT: dingana manaraka iray na maromaro, tsy mamerina asa efa voavaha.
