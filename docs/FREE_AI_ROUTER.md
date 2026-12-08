# AI Router — free-tier development integration

## Scope

This is an **admin-only development-assistance endpoint**, not a customer-facing chatbot and not an autonomous coding agent. It does not read the repository, edit files, invoke GitHub, execute shell commands, or deploy anything. An administrator submits bounded text manually to:

`POST /api/admin/ai-router`

The route requires the existing Google ID-token authentication and the D1 `admin` role. It returns a provider/model label and generated text. It never returns provider credentials.

## Routing

| Task | Primary | Fallback order |
|---|---|---|
| `reasoning` | Workers AI `@cf/zai-org/glm-4.7-flash` | Groq GPT-OSS-120B → Gemini Flash-Lite |
| `coding` | Workers AI `@cf/zai-org/glm-4.7-flash` | Groq Qwen3.8-27B → Gemini Flash-Lite |
| `quick` | Workers AI `@cf/zai-org/glm-4.7-flash` | Groq GPT-OSS-20B → Gemini Flash-Lite |
| `review` | Workers AI `@cf/zai-org/glm-4.7-flash` | Groq GPT-OSS-120B → Gemini Flash-Lite |

Provider requests use fixed model allowlists. A failed provider is skipped and the next configured provider is tried. There is no paid fallback.

## Quota and request limits

- D1 `audit_log` records one provider-attempt event with only the task and model; prompt text, response text and credentials are not written.
- Per administrator, UTC-day app-level caps are: Workers AI 10 attempts, Groq 25 attempts, Gemini 20 attempts. These are conservative local caps, not provider guarantees.
- A quota reservation is written before calling a provider. Failed attempts still count, preventing retry loops and quota races.
- The server rejects recognizable private-key PEM blocks and common API-token formats before provider dispatch. This pattern check is defense-in-depth, not a guarantee that arbitrary passwords or secrets can be detected; never paste secrets.
- Request body maximum: 24 KiB; up to 12 messages; each message at most 12,000 characters; total message text at most 20,000 characters; output is capped at 2,048 tokens.
- Only `user` and `assistant` message roles are accepted. The server adds a fixed system instruction. The last message must be from the user.
- The endpoint is admin-only and requires D1 quota logging to work; if D1 is unavailable, it fails closed.

## Provider setup — Preview only

No provider secret or AI binding is configured by this code change. After reviewing and approving the PR, configure these items manually in the Cloudflare Pages **Preview** environment only:

1. Groq is disabled by default. Only add `GROQ_API_KEY` as an encrypted secret **and** set `GROQ_FREE_ONLY_CONFIRMED=true` after verifying that the account has no paid billing, credits, or auto-recharge. The flag is an operator assertion, not a provider-enforced billing lock; leave it unset if free-only status cannot be proved.
2. Add `GEMINI_API_KEY` as an encrypted secret only if you accept Google's Gemini Free-tier data-use terms and have verified the project is on the Free tier with no billing attached; set `GEMINI_FREE_ONLY_CONFIRMED=true` only after that check.
3. Only after the privacy decision, set `GEMINI_FREE_DATA_APPROVED=true`. Gemini requires both free-only and data-use flags; without either exact value, it is disabled even if its key exists.
4. The Preview-only Workers AI binding named `AI` is declared in `[env.preview.ai]` in `wrangler.toml`. `AI_GATEWAY_ID` routes Workers AI requests through the existing `academie-numerique-preview` AI Gateway. The gateway has request logging disabled and cache TTL 0. Cloudflare Pages supports configuring Workers AI bindings through Wrangler configuration or the Pages dashboard. The route uses `@cf/zai-org/glm-4.7-flash`. No Production binding or gateway ID is declared.
5. Do not set any of these on Production. Do not add keys to `wrangler.toml`, source files, GitHub, browser code or chat messages.

Google states that content submitted through its unpaid Gemini API tier may be used to improve its products. Do not send confidential source code, private user data, customer uploads, secrets, or unreleased business information to Gemini Free. Keep the opt-in flag unset if this data handling is not acceptable. Groq and Cloudflare provider terms and current account-specific quotas must also be reviewed by the account owner before enabling them.

## Free-tier caveats

- Groq models may be billed per token. The app does not query billing status; its free-only flag is a manual assertion, not a hard guarantee. Keep Groq disabled unless the account is verified as free with no billing or auto-recharge. Rate limits vary by model/account.
- Workers AI includes 10,000 Neurons/day on the Cloudflare Free Workers plan. The 10-attempt application cap is not a promise that 10 model calls fit inside that allocation; actual neuron usage depends on input/output. Check current model pricing and account usage. No paid fallback is implemented.
- Gemini Free tier limits and model access vary by project and may change. The configured model is `gemini-3.5-flash-lite`; verify that the user's AI Studio project currently offers it on the Free tier.
- Routing order is Workers AI Free → Groq (if configured) → Gemini (only after explicit data-use opt-in). Coarena (excluded) is excluded because its documented prompt/reply retention is incompatible with the current privacy policy. A provider returning 429, 5xx, invalid output or a timeout is treated as unavailable. If every configured provider fails or is out of quota, the route returns HTTP 503.

## API example

```json
{
  "task": "coding",
  "messages": [
    { "role": "user", "content": "Review this small, non-confidential code excerpt..." }
  ]
}
```

Send a valid Google ID token in the `Authorization: Bearer ...` header. Never place the token or provider keys in logs or issue descriptions.

## Validation still required

- Run the full GitHub Actions Linux CI suite for the PR.
- After Preview-only secrets/binding are manually configured, run one synthetic request per provider and verify D1 audit rows contain metadata only.
- Benchmark the same 5–10 non-confidential development tasks across providers; compare latency, code quality and test outcomes.
- Do not treat model output as proof. Review diffs and run the repository's tests/build before accepting code changes.
- No Preview binding, provider credential, Production setting, payment, wallet or deployment was changed by the code PR.

## Admin interface

The moderation view includes a small assistant panel visible only when the current server-authenticated user has role `admin`. It sends one manually entered prompt to the route and renders the response as text (not HTML). The UI blocks several recognizable private-key/API-token formats before submission and warns against sending secrets or confidential data. This client-side check is only a convenience; it is not a substitute for secret hygiene. The endpoint remains the authoritative authentication/RBAC boundary.

The panel does not upload files, attach repository content, persist chat history, or offer tools/actions. Model output is advisory and must be reviewed before any code change.
