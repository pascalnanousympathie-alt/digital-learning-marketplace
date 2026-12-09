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

## 3. Etat courant vérifié — 9 décembre 2026, 20:06 UTC
- GitHub main au début de ce checkpoint : HEAD 1c275fd7f32dec9d916045aa6fe8aa5262363d09. PR #137 et #138 sont fusionnées; PR #138 a consolidé les instructions/status/README post-merge.
- GitHub Actions #1758 / run 48393264536 sur main SHA 1c275... : 322/322 tests PASS, 0 fail; migrations/ledger invariants, browser JS syntax et build OK.
- Dernier Preview applicatif vérifié : https://be565a61.academie-numerique-preview.pages.dev, branche docs/chatgpt-project-instructions-refresh-20261209, SHA 0ed9208... . Le commit main 1c275... est documentation-only; son nouveau deployment Preview est en cours de build et n'est pas encore validé.
- Cloudflare projet academie-numerique-preview : production_deployments_enabled=false. Les entrées main précédentes marquées environment=production sont queued/idle, dont b163e7ff; aucun déploiement Production exécuté par cette session. L'ancien da1f1528 non-configuré reste intouché.
- Browser Run Free smoke, 9 décembre 2026 vers 20:05–20:06 UTC, sur Preview be565a61 : homepage HTTP 200/title Académie Numérique; /api/health HTTP 200 avec database= configured, storage= configured (B2), mediaScanner=not-configured, mediaScanDispatch=not-configured, payments=disabled; /api/products HTTP 200 avec items=[]; /api/me HTTP 401; /api/admin/moderation HTTP 401; /api/config HTTP 200 avec papiSandboxPaymentsEnabled=false et bscCheckoutEnabled=false. Tsy authenticated E2E ireo valiny 401.
- D1 Preview migrations 0001–0019; users 2, KYC not_started; product 1 rejected; media 1 rejected; inspections/scan jobs/purchases/Papi attempts/wallet transactions/withdrawals = 0. Latest audit was SELECT-only, changed_db=false, rows_written=0.
- Papi Sandbox variables PAPI_SANDBOX_ONLY, PAPI_SANDBOX_API_KEY ary PAPI_SANDBOX_SIGNING_SECRET absent; tsy misy product approved fixture. Auth E2E, Papi Sandbox E2E, KYC/compliance/payout ary private scanner mbola BLOCKED.
- PR #5 seller storage billing mbola Draft/non-mergeable ary misy automatic wallet MGA debit sy commission diversion tsy mbola nekena; aza merge/deploy/activate.
- Nisy Browser Run session ephemeral, domain allowlist fotsiny ho an'ny Preview Académie Numérique, accounts.google.com, google.com, gstatic.com, googleusercontent.com ary challenges.cloudflare.com; Live View link 5 minitra. Tsy voatahiry ao amin'ny Git/docs ny token URL. Human sign-in/consent sy Turnstile mbola mila ataon'ilay olona mampiasa ny kaonty.
- Mada Commander personal plugin mbola not_installed tao ChatGPT; tsy misy mada_* tools. Desktop Commander Pascal online device dia Android/Termux ka tsy nampiasaina. Opera page-content tool mbola timeout.
- Tsy nisy secret novakiana, D1 write, private media transfer, real payment, wallet movement, payout, plan payant na Production config change.

## 4. Fitaovana sy workflow — tsy mampiasa téléphone
- **GitHub Actions no ampiasaina** amin'ny CI, unit/regression tests, migrations SQLite, JS syntax, build ary security checks. Aza mampiasa Honor/Android/Termux ho build host, scanner host na workflow dependency.
- Cloudflare Preview + D1 Preview no environment hanaovana API/integration tests; Production dia tsy azo kitihina raha tsy nahazoana alalana mazava.
- **Mada Commander Remote (personal MCP):** misy plugin privé an'ny user, fa tamin'ny 2026-12-09 dia tsy installed tao amin'ny ChatGPT session ary tsy nisy `mada_*` tools tao amin'ny tool registry. Ampiasao ihany rehefa tena miseho sy authenticated ny actions; araho `mada_agent_status` sy `mada_list_projects`, fidio ny project ID marina Académie Numérique, ary aza mamorona ID/tool names. Raha tsy miseho, BLOCKED fa aza manao HTTP/MCP tool invention.
- **Cloudflare Agent:** ny Agents SDK dia ahafahana manangana Worker Agent miaraka amin'ny Durable Object state; azo atao amin'ny free quota ny prototype voafetra. Tsy manome Google consent, Papi application/keys, KYC/legal decisions na scanner CPU/storage ho azy izy. Aza manangana agent afaka manangona credentials na misolo tena olona; ampiasao secret bindings server-side, tool allowlist, audit ary approval gates. Aza mampiditra credentials ao amin'ny prompt/chat/logs.
- **Desktop Commander:** fidio foana ny compte **Pascal**, fa tsy Mercia, rehefa ampiasaina. Ny device online farany voamarina tao amin'ny Pascal dia Android/Termux; noho ny fitsipika tsy mampiasa téléphone dia aza mampandeha commande, build, scanner na mutation amin'io device io. Ampiasao ihany ny DC raha misy device non-Android online sy voamarina; aza restart noVNC/Opera.
- GitHub-hosted Actions runners dia ephemeral CI runners, **tsy service scanner maharitra**. Aza mandefa private seller files any amin'ny GitHub-hosted runner na scanner public/third-party raha tsy misy fanapahan-kevitra sy fanekena manokana momba ny privacy.
- Aza manangana self-hosted runner amin'ny téléphone. Raha ilaina ny scanner maharitra dia diniho aloha ny safidy private host/service tena misy, ny fahafaha-manao, ny fiarovana, ny uptime ary ny vidiny; aza mamorona service/URL/credentials tsy voamarina.
- Replit Agent dia nesorina noho ny quota; aza averina ampiasaina. Aza mampiasa na manova Railway. Aza mampifangaro Supabase, Cloudflare, D1, B2 na secrets amin'ny tetikasa hafa.
- Aleo free tier sy plugins efa mifandray; aza manampy abonnement, paid plan, auto-recharge na service mandoa vola raha tsy nahazoana alalana.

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

### Phase 4 — Scanner privé
- Mila scanner tena izy (ClamAV + FFprobe ho an'ny video), service private, Service Binding `MEDIA_SCAN_DISPATCH`, dedicated B2 Application Key read-only voafetra amin'ny bucket/prefix, HMAC callback ary validation feno.
- GitHub Actions no manao unit/integration tests amin'ny synthetic fixtures ihany; tsy mandefa private uploads amin'ny runner.
- Ny callback HMAC/scan-job/lease/upload validation dia tsy antivirus engine. Ny EICAR test amin'ny runner efa vita dia tsy scan ny B2 object.
- Ny media dia mijanona private/pending mandra-pahazoana scan attestation feno sy moderation approval. Timeout, partial scan, signature stale, mismatch hash/bytes na limit exceeded = fail closed.
- Raha tsy misy private host/service azo antoka sy maharitra ao anatin'ny budget ekena, tazomy **BLOCKED**; aza mampiasa téléphone na mamorona vahaolana sandoka.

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
