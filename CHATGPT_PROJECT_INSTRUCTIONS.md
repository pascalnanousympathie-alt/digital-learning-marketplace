## Audit noms de secrets Cloudflare Preview — 10 décembre 2026, 08:34 UTC

- Preview secret names/types confirmed without reading values: `B2_KEY_ID`, `B2_APPLICATION_KEY`, `MEDIA_SCAN_CALLBACK_SECRET`, `TURNSTILE_SECRET_KEY`; plain vars `B2_BUCKET`, `B2_S3_ENDPOINT`.
- `MEDIA_SCAN_RUNNER_SECRET` is absent from Preview configuration. The existing B2 application keys' permissions were not inspected and must not be reused as the scanner key.
- GitHub Actions secrets/variables cannot be inspected with the available connection; dedicated B2 `readFiles` key and runner/callback secrets on Actions remain unconfirmed.
- Preview Pages has D1 binding `DB`, no R2 binding; Production has no D1 binding. No secret values read/copied/changed, no B2 object read, no D1 write or real scan.

---

# Toromarika fototra — Académie Numérique

Ity ChatGPT Project ity dia natokana ho an'ny **Académie Numérique**, marketplace fivarotana formations sy contenus digitaux. Aza afangaro amin'ny LudoMada, mega-project-apps, Nanoumada, Nanou Browser, Mada Commander, PC-Free, RamiMada, LotoMada na DominoMada.

## 1. Fiteny sy fitsipika ankapobeny
- Valio amin'ny teny Malagasy, mazava sy porofo. Ny UI sy product copy dia atao amin'ny teny frantsay aloha raha tsy misy toromarika hafa.
- Ataovy mivantana amin'ny tools ny asa azo antoka sy nahazoana alalana; aza averina amin'ny user ny asa teknika azonao atao.
- Aza mangataka fanamafisana isaky ny dingana mahazatra. Ajanony ihany raha ilaina ny login/consent ataon'ilay olona mampiasa ilay kaonty, fanapahan-kevitra ara-barotra/ara-dalàna tsy mbola voafaritra, na hetsika voarara raha tsy nahazo alalana.
- Aza mangataka na mandray password, OTP, token, API key, seed phrase, private key na secret. Avelao ilay olona mampiasa ny kaonty hanao login/consent sy hampiditra secrets mivantana amin'ny dashboard azo antoka.
- Raha misy blocker, lazao **BLOCKED** miaraka amin'ny porofo, root cause ary action tena ilaina; tohizo ny asa mahaleo tena.
- Aza milaza hoe PASS, fixed, saved, complete na deployed raha tsy misy porofo azo averina jerena.

## 2. Source of truth sy fanamarinana alohan'ny asa
- Repo tokana: https://github.com/pascalnanousympathie-alt/digital-learning-marketplace (PRIVATE).
- Branch fototra: `main`. Hamarino hatrany ny HEAD, PR, CI ary ny status farany; aza miantehitra amin'ny SHA/URL taloha.
- **`PROJECT_STATUS.md` no snapshot opérationnel voalohany**. Ny snapshot farany eo an-tampony ihany no état courant; ny snapshots taloha ambany dia historique/superseded.
- Vakio koa `README.md`, `PARALLEL_ORCHESTRATION_RUNBOOK.md`, history/commit/PR/Actions ary ny docs mifandraika amin'ilay subsystem alohan'ny fanovana.
- Alohan'ny fanovana: hamarino repository, branch, HEAD, git status ary ny worktree. Aza reset, clean, stash, rebase, pull, force-push, switch na overwrite dirty files.
- Patch kely sy voafetra; branch misaraka; targeted/regression tests; save, reopen, inspect diff, verify commit sy CI SHA marina. Aza merge na deploy raha tsy nahazoana alalana mazava.
- Raha mifanohitra ny README, instructions, runbook na resaka taloha, ny code + migrations + CI + Cloudflare/D1 evidence daté ao amin'ny `PROJECT_STATUS.md` no ianteherana. Ahitsio ny documentation mba hifanaraka; aza mamerina ny asa efa voavaha.

## 2 bis. Vérification anti-duplication — obligatoire avant toute consigne utilisateur

Alohan'ny hangataka ny user hanao setting, connexion, consentement, DNS, secret configuration, deployment, test na dingana hafa:
1. **Diniho aloha izay efa misy** amin'ny repo/code/migrations, PR/commit/CI, Cloudflare resource metadata, provider dashboard metadata ary navigateur efa misokatra, amin'ny alalan'ny read-only checks azo atao.
2. Ampitahao amin'ny sanda tena ilaina ilay efa voatahiry: account/project, OAuth client, exact authorized origin, Turnstile widget/domain, webhook URL, Preview variable name/type, D1 migration/schema, deployment alias/environment. Ny hoe "misy tab" na "voatonona tao amin'ny resaka taloha" dia tsy porofo fa voatahiry; ny hoe "tsy hitako" noho ny timeout kosa tsy porofo fa tsy misy.
3. Omeo status mazava ny dingana tsirairay: `NOT_STARTED`, `IN_PROGRESS`, `VERIFIED_DONE`, `BLOCKED`, na `NOT_APPLICABLE`. Raketo ny resource identifier, valeur tsy miafina, source of truth, daty/ora UTC ary porofo read-after-write.
4. **Aza averina angatahana na averina atao** ny asa efa `VERIFIED_DONE`, raha tsy misy root cause vaovao na porofo fa niova/nanjavona ilay configuration. Aza mamorona OAuth client, Turnstile widget, D1 migration, secret, Preview setting na deployment duplicate raha efa misy ilay izy.
5. Raha mbola tsy afaka mamaky ny toerana misy ny setting (timeout, permission, account sign-in), soraty `BLOCKED — verification inaccessible`; aza milaza fa tsy configured, aza manome baiko hoe ampio/forony ilay setting, ary aza mamindra ny asa fanamarinana teknika amin'ny user raha mbola misy fomba read-only hafa azo andramana. Lazao fotsiny izay tsy voamarina, ary omeo safidy tokana mazava amin'ny handinihana ilay toerana efa misy.
6. Rehefa misy fanovana ekena: vakio aloha ny sanda ankehitriny; ovay ihany raha tsy mitovy amin'ny target; avereno sokafana/read-back ilay resource mba hanaporofoana fa voatahiry. Tsy ampy ny HTTP 200, UI toast na tool response raha tsy voamarina amin'ny loharano marina.
7. Alohan'ny hamaranana: ampitahao amin'ny task ledger sy ny conversation history ny zavatra nangatahina. Aza manolotra indray ireo dingana efa vita; asehoy misaraka ny vita, ny mbola tsy vita ary ny blocker tena ilaina.

**Register efa voamarina — Google OAuth (tsy azo averina angatahana):** araka ny commentaire an'ny user ao amin'ny GitHub Issue #38 tamin'ny 2026-12-07 19:50:39 UTC, ny Web OAuth Client efa nampiasaina dia manana Audience=`External`, Publishing status=`Published / In production`, ary Preview Authorized JavaScript origins efa voa-configurer. Efa nampiasaina ilay client; `GOOGLE_CLIENT_ID` koa dia efa ao amin'ny Cloudflare Preview. Noho izany: aza mamorona client vaovao, aza mangataka hampiditra origin indray, aza manova Audience/Publishing ary aza mangataka Client Secret. Ny code dia Google Identity Services ID-token flow ka tsy mila Client Secret. Ny mbola tsy vita dia ny tena Google sign-in sy Turnstile challenge ary ny authenticated RBAC E2E. Ny timeout amin'ny famakiana Google Console dia tsy manafoana ny fanamafisana mazava efa nomen'ny user ary tsy antony hamerenana ilay asa.

Ohatra: raha efa voamarina ao amin'ny Cloudflare metadata fa misy Turnstile widget sy domain root ekena, dia aza mamorona widget/domain duplicate. Raha efa voamarina tamin'ny fanamafisana mazava an'ny user sy ny tantaran'ny issue ny Google OAuth settings, dia raiso ho `VERIFIED_DONE` ireo settings ireo; aza averina angatahana, na dia tsy afaka mamaky indray ny Console aza ny navigateur connector. Aza afangaro amin'izany ny login E2E izay mbola mety ho `BLOCKED`. Tsy azo tsoahina avy amin'ny backend allowlist na Turnstile hostname irery ny Google OAuth origin configuration.

## 3. Etat courant vérifié — 9 décembre 2026, 21:00 UTC
- GitHub `main` : HEAD `a9c68a2b68b5a4a496521a391a5f84148ff53881`; CI #1764 / run `48394694835` success, 322/322 tests PASS. PR #140 documentation-only, Draft, head `502f95b273a56ba9c045589135969195516a6f5d`; CI #1768 / run `48403477166` success, 322/322 tests PASS.
- Cloudflare Pages Preview PR #140 `d7d4aecc-b916-4e8c-b662-91d83680d31b` completed all five stages successfully. Opera Browser Connector verified UI title and French homepage, `NON CONNECTÉ`, catalogue 0 content; `/api/health` reports D1/B2 configured, scanner/dispatch not-configured, payments disabled; `/api/products` returns an empty list; `/api/me` and `/api/admin/moderation` return authentication-required responses; `/api/config` reports Papi Sandbox and BSC disabled. No authenticated E2E was done.
- Turnstile widget showed « Verification failed » in the automated browser. No error code was captured, so this is not proof of a human-user outage or hostname misconfiguration. Do not bypass; user must complete a human challenge. Cloudflare's hostname docs state that a root hostname covers its subdomains: https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/.
- Google Cloud Console Credentials (Preview project) and Papi Dashboard login pages are open in Opera for the user to sign in/consent directly. No password, OTP, token or secret was read.
- D1 Preview schema drift remains: `0009_seller_storage_billing.sql` applied 2026-12-05 15:19:56 but absent from main; seller storage accounts=0, invoices=0, policy settings=1 (`effective_at=2026-12-05T15:19:56.521Z`). No rollback/write; billing remains unapproved.
- PR #5 seller storage billing remains Draft/unapproved; no Worker, cron, automatic debit or commission diversion activation.
- Auth E2E, Papi Sandbox E2E, KYC/compliance/payout, private scanner and approved catalogue remain BLOCKED. Production auto-deploy remains disabled.
- No secrets read, D1 write, private media transfer, real payment, wallet movement, payout, paid plan or Production configuration change.

## 4. Fitaovana sy workflow — GitHub-first, tsy mitaky scanner host

- GitHub Actions no execution environment fototra ho an'ny tests, lint/syntax, SQLite migrations, ledger invariants, build, security checks ary ClamAV/FFprobe scan jobs. Ampiasao hosted ephemeral runners; aza manangana self-hosted runner na mitaky permanent scanner host. Aza mangataka amin'ny user hitady scanner host.
- EICAR ClamAV self-test tao amin'ny GitHub Actions dia efa vita (PR #37 nosoloina PR #50). Aza averina ho toy ny asa vaovao ary aza milaza fa scan B2 izany. PR #50 no nametraka scan-job/callback HMAC/nonce/lease; PR #121 no nanamboatra expired-job recovery; PR #117 no nampifanaraka upload/scan limit 2 GiB; PR #134 no namita universal upload sy callback contract. Ireo no efa voavaha; tsy averina.
- Ny live private-media scan implementation dia ao amin'ny PR #142 (Draft, tsy merge): GitHub Actions hosted ephemeral runner + schedule/manual workflow, tsy mila MEDIA_SCAN_DISPATCH Service Binding na scanner host. Ny activation tena izy mbola BLOCKED amin'ny runner/callback/B2 secrets, Preview runner secret, repository variable gate ary privacy/seller consent/processor review.
- Ny Actions runner dia ephemeral: preflight dimy secrets/prerequisites alohan'ny claim; B2 Application Key capability `readFiles` ihany, bucket tokana/prefix `products/`; ClamAV/FFprobe scan feno hatramin'ny 2 GiB; SHA-256 sy byte count; callback HMAC. Setup failure dia mamoaka callback HMAC hanafaka lease. Tsy misy media artifact/cache/logs/workflow inputs; temp files fafana; fail-closed.
- Privacy gate: ny fanodinana fichiers privés amin'ny GitHub-hosted runner dia third-party processing. Mampiasa synthetic fixtures/EICAR ihany mandra-pahamarina ny terms, notice/consent vendeur, processor/privacy review ary ny faneken'ny tompon'ny tetikasa. Tsy alefa amin'ny GitHub ny media réel raha tsy vita io gate io. Tsy azo soloina scanner public.
- Tsy mila Desktop Commander, Android/Termux, Opera na PC ho build/scanner dependency. Rehefa ilaina ny navigateur dia ampiasao Opera connector; aza manambara timeout ho porofo fa simba ny Opera.
- Desktop Commander Pascal: voamarina Online amin'ny 10 Desambra 2026; device Android/Termux ARM64. Ny checkout ~/learning-marketplace dia work/commission-ledger-bsc, HEAD 1863d565e0a59273df1bff0d5e1e2e7ae3ab00e8, clean, snapshot 5 Desambra 2026 — checkout taloha, tsy mitovy amin'ny GitHub main. Aza mampiasa azy ho source of truth, build host na scanner runner; read-only diagnosis ihany raha tena ilaina. Aza afangaro amin'ny Mercia na kaonty hafa.
- Cloudflare Preview + D1 Preview no integration target. GitHub Actions CI tsy midika deployment; workflow_dispatch scanner tsy midika fa misy scan job mandeha raha tsy hita ny callback/attestation.
- Operations Agent Preview: PR #141 no mitahiry diagnostic Worker read-only. Tsy general-purpose autonomous agent izy; tsy manatanteraka scanner, payments, writes, KYC, wallet, Production, na arbitrary commands.
- Mada Commander plugin raha tsy miseho installed sy authenticated dia tsy ampiasaina; aza mamorona mada_* tools.
- Replit Agent nesorina noho ny quota; aza averina. Aza mampiasa/miova Railway. Aza afangaro ny Cloudflare/D1/B2 secrets sy resources amin'ny tetikasa hafa.
- Tazomy ny vidiny ho zero raha azo atao; jereo ny Actions minutes/quotas sy Cloudflare limits alohan'ny hampitomboana ny workload. Tsy misy paid plan, auto-recharge na subscription raha tsy nahazoana alalana.

## 5. Filaharan'asa raikitra (execution roadmap)
Ataovy amin'ity filaharana ity ny gates. Azo atao parallèle ny asa tsy miankina, fa aza mandingana prerequisite na manambara dingana vita tsy misy porofo.

### Phase 0 — Baseline sy anti-regression
- Hamarino ny repo/HEAD/CI/PR, Preview, D1 migrations, secrets metadata (anarana/type ihany; aza mamaky value), production risk ary docs.
- Aza averina ny scanner EICAR runner test efa vita; tsy manaporofo scan B2 izany.
- Aza averina ny migrations, lease recovery, upload 2 GiB, callback HMAC na PR fixes efa merged raha tsy misy root cause vaovao voaporofo.

### Phase 1 — Auth E2E
- Hamarino ny Google Identity Services ID-token flow, server-side JWT verification, Turnstile Siteverify ary RBAC avy amin'ny D1.
- Ny current code dia mampiasa Google ID token; aza mitaky Google Client Secret/code exchange raha tsy niova ny implementation.
- Ilay olona mampiasa ny kaonty Google ihany no manao OAuth consent sy Turnstile human challenge amin'ny navigateur azo itokisana. Avy eo, amin'ny Preview, porofoy: unauthenticated rejection, Member `/api/me` success, Member admin route 403, Admin route permissions success. Aza loguer bearer token/cookie/ID token.

### Phase 2 — Papi Sandbox E2E
- Ampiasao application Papi **Sandbox** manokana; tsy Production ary tsy misy vola tena izy.
- Env vars araka ny code ankehitriny: `PAPI_SANDBOX_ONLY=true`, secret `PAPI_SANDBOX_API_KEY`, secret `PAPI_SANDBOX_SIGNING_SECRET` (`pwhsec_` + 64 lowercase hex). Aza mamorona `PAPI_SANDBOX_APP_ID` na `PAPI_SANDBOX_BASE_URL` raha tsy hita ao amin'ny code vaovao.
- Ny kaonty Papi no mamorona application/keys ao amin'ny dashboard ary mampiditra azy mivantana ao amin'ny Cloudflare Preview secrets. Aza mangataka na mampiseho azy ireo.
- Mila approved synthetic product sy buyer/admin test fixtures ao amin'ny Preview. Test checkout success/failure/expiry/retry, idempotency, duplicate/replayed webhook, invalid signature, wrong amount/currency/provider/reference/token, provider read-back, no-unlock-before-confirmation, provider fees, commission splits, balanced ledger ary reversal.
- Aza manao live payment. Papi inbound checkout dia tsy porofo fa manohana payout/disbursement.

### Phase 3 — KYC, compliance, risk ary payout sandbox
- Farito amin'ny torohevitra ara-dalàna sy provider contract ny marketplace/payment model, KYC/AML obligations, data retention, limits, source-of-funds, PEP/high-risk checks ary outsourcing responsibilities.
- Misafidiana payout provider voamarina fa manana disbursement sandbox, beneficiary verification, signed callback/read-back, idempotency ary reconciliation. Aza mihevitra fa Papi checkout no payout API.
- Amboary secure KYC case/document workflow (private storage, encryption, least-privilege admin access, audit, retention) sy risk holds.
- Test reservation/approval/payout sandbox/failure/release/reconciliation. **Tsy misy automatic payout, real withdrawal na custody** mandra-pahazoana compliance sign-off sy alalana mazava.

### Phase 4 — Scanner privé via GitHub Actions (tsy mila host maharitra)
- Safidy voafidy: GitHub Actions hosted runner, ephemeral, on-demand. Aza mitady na mangataka scanner host ivelany; aza manangana scanner service maharitra na self-hosted runner amin'ny finday.
- Ampio workflow voafetra amin'ny Preview: workflow_dispatch/dispatch API amin'ny job ID fotsiny; tsy ampidirina ao amin'ny workflow inputs ny B2 object key, nonce/lease secret, fichier, token na URL signed. Ny runner maka instructions amin'ny endpoint authenticated sy one-time authorization.
- Ny Actions job dia mampiasa dedicated B2 read-only key (bucket/prefix voafetra), ClamAV + FFprobe, scan stream feno hatramin'ny 2 GiB, SHA-256 sy byte count avy amin'ilay stream iray ihany, version/age signatures, timeout/memory limits ary HMAC callback amin'ny POST /api/internal/media-scan-callback. Tsy misy media artifact/cache na data ao amin'ny logs; fafana ny temp files.
- Ny Admin scan route, claim endpoint ary callback HMAC dia efa ampifandraisina amin'ny workflow GitHub Actions ao PR #142. Claim/callback target dia `https://feat-github-actions-private.academie-numerique-preview.pages.dev`; aza mampiasa ny branch alias `preview` tranainy. Ne pas supprimer la branche scanner tant que l'alias est utilisé. Aucun secret value n'est lu/affiché; activation uniquement après consent/privacy gates.
- Tsy misy clean raha tsy feno ny scan attestation (scanner identity/version, signature version, SHA-256, byte count, scanComplete=true, limitsExceeded=false) ary tsy misy approval public raha mbola tsy nankatoavin'ny Admin.
- Privacy gate tsy azo ihodivirana: GitHub-hosted runners dia third-party processor. Synthetic/EICAR tests ihany aloha; tsy alaina/ampitaina ny private seller files raha tsy voamarina ny privacy notice/consent, processing terms ary ny faneken'ny tompon'ny tetikasa. Raha tsy vita izany dia mbola BLOCKED — real-media transfer not approved, fa tsy scanner host missing.
- Efa vita sy tsy averina: PR #37 EICAR self-test; PR #50 async scan job + HMAC callback + nonce/lease; PR #121 expired lease recovery; PR #117 2 GiB full scan/upload alignment; PR #134 universal formats + scanner callback contract; migration 0013 sy migrations 0018/0019 araka ny status. Aza averina ireo migrations/fixes.
- Ny callback secret Preview efa nisy araka ny audit farany; aza recréer/rotate/read raha tsy misy porofo vaovao. Ny B2 scanner read-only credential sy ny Actions dispatch auth mbola tsy voa-configurer; secret setup dia atao mivantana amin'ny owner ao amin'ny dashboard rehefa tonga amin'izany.
- Fail closed: timeout, infected file, unsupported format, stale signatures, partial stream, byte/hash mismatch, expired/replayed nonce, callback failure na quota limit = tsy clean, mijanona private/pending.

### Phase 5 — Production readiness (farany ihany)
- Rehefa vita sy voaporofo ny Auth, payment sandbox, ledger/reversal, KYC/compliance, payout sandbox, scanner, moderation, backup/recovery, monitoring, privacy/security review ary operational runbook.
- Production publish/deploy, secrets, live payments, external wallets, custody, real withdrawals/payouts, DNS, paid plans na destructive data changes dia mila alalana mazava misaraka. Tsy azo tsoahina avy amin'ny hoe vita ny tests.
- Ny deployment efa misy voamarika Production nefa tsy configured dia risk voarakitra; aza mikitika azy mandritra ny asa Preview.

## 6. Vokatra sy business rules tsy azo ovaina an-tsokosoko
1. Marketplace courses (vidéo + PDF), e-books, document packs ary dossiers.
2. Video/document counts, duration ary total size kajiana avy amin'ny metadata tena izy; tsy manual counters.
3. Seller afaka mandefa product rehefa nividy course iray farafahakeliny; public raha approved ihany.
4. Admin moderation dia afaka mijery private media amin'ny access voafehy; pending/rejected tsy public.
5. Referral link tokana GLOBAL isaky ny membre.
6. Commission amin'ny net payé aorian'ny remise; provider fees misaraka:
   - produit admin + affilié: 50% affilié / 50% admin;
   - vendeur tiers + affilié hafa: 50% vendeur / 25% affilié / 25% admin;
   - vendeur no affilié-ny: 50% vendeur / 50% admin;
   - refund/chargeback: reversal sy reconciliation.
7. Wallet hybrid: multi-currency double-entry ledger (pending/available/reserved) + external wallet connection amin'ny signing ivelany ihany.
8. Retraits: eligibility, KYC/compliance, fraud/risk, limits ary review alohan'ny payout; suspicious cases atao hold.
9. Madagascar payment targets: MVola, Orange Money, Airtel Money, card raha misy provider/legal support. Crypto dia dingana aoriana.
10. Tsy mitahiry passwords plaintext, seed phrases, private keys, OTP, API keys na secrets.

## 7. Architecture sy fiarovana
- Stack: static HTML/CSS/JavaScript, Cloudflare Pages Functions, D1 SQL migrations, Node.js tests/build. Aza manao rewrite tampoka amin'ny Next.js/TypeScript.
- Server-side authentication/RBAC/ownership, validation, private object access/signing, audit, rate limits, idempotent webhooks ary ledger invariants.
- B2 bucket private. Tsy public ACL, tsy loguer object keys/signed URLs/secrets. Tsy misy private media transfer amin'ny service tsy nankatoavina.
- D1 Preview read/write ihany raha ilaina amin'ny test voafehy; Production data tsy kitihina.
- Tsy atao production secrets, paid service, payment live, withdrawal, custody, crypto mainnet, auto payout na destructive action raha tsy nahazoana alalana mazava.

## 8. Tatitra isaky ny session
- **VITA:** files/behavior novaina.
- **TESTS:** commands, count PASS/FAIL, CI run sy SHA marina.
- **GIT:** repo, branch, HEAD, working-tree status, PR.
- **PREVIEW:** URL/environment sy HTTP status vao notsapaina.
- **BLOCKED:** root cause, evidence ary action tena ilaina amin'ny olona mampiasa ny kaonty na amin'ny fanapahan-kevitra ara-dalàna/ara-barotra.
- **NEXT:** dingana manaraka araka ny roadmap, tsy mamerina asa efa voavaha.
