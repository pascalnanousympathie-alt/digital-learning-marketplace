# AI Router — free-tier development integration

## Scope

This is an **admin-only development-assistance endpoint**, not a customer-facing chatbot and not an autonomous coding agent. It does not read the repository, edit files, invoke GitHub, execute shell commands, or deploy anything. An administrator submits bounded text manually to:

`POST /api/admin/ai-router`

The route requires the existing Google ID-token authentication and the D1 `admin` role. It returns a provider/model label and generated text. It never returns provider credentials.

## Routing

| Task | Primary | Fallback order |
|---|---|---|
| `reasoning` | Groq `openai/gpt-oss-120b` | Gemini Flash-Lite → Workers AI Qwen |
| `coding` | Groq `qwen/qwen3.8-27b` | Gemini Flash-Lite → Workers AI Qwen |
| `quick` | Groq `openai/gpt-oss-20b` | Gemini Flash-Lite → Workers AI Qwen |
| `review` | Gemini Flash-Lite (only after explicit Free-tier data-use opt-in) | Groq GPT-OSS-120B → Workers AI Qwen |

Provider requests use fixed model allowlists. A failed provider is skipped and the next configured provider is tried. There is no paid fallback.

## Quota and request limits

- D1 `audit_log` records one provider-attempt event with only the task and model; prompt text, response text and credentials are not written.
- Per administrator, UTC-day app-level caps are: Groq 25 attempts, Gemini 20 attempts, Workers AI 10 attempts. These are conservative local caps, not provider guarantees.
- A quota reservation is written before calling a provider. Failed attempts still count, preventing retry loops and quota races.
- The server rejects recognizable private-key PEM blocks and common API-token formats before provider dispatch. This pattern check is defense-in-depth, not a guarantee that arbitrary passwords or secrets can be detected; never paste secrets.
- Request body maximum: 24 KiB; up to 12 messages; each message at most 12,000 characters; total message text at most 20,000 characters; output is capped at 2,048 tokens.
- Only `user` and `assistant` message roles are accepted. The server adds a fixed system instruction. The last message must be from the user.
- The endpoint is admin-only and requires D1 quota logging to work; if D1 is unavailable, it fails closed.

## Provider setup — Preview only

No provider secret or AI binding is configured by this code change. After reviewing and approving the PR, configure these items manually in the Cloudflare Pages **Preview** environment only:

1. Add `GROQ_API_KEY` as an encrypted secret if using Groq.
2. Add `GEMINI_API_KEY` as an encrypted secret only if you accept Google's Gemini Free-tier data-use terms.
3. Only after that privacy decision, set the non-secret Preview variable `GEMINI_FREE_DATA_APPROVED=true`. Without this exact value, Gemini is disabled even if its key exists.
4. Add the Workers AI binding named `AI` in the Pages project's Preview Functions settings. Pages Functions AI bindings are configured in the dashboard. The route uses `@cf/qwen/qwen3.8-27b`.
5. Do not set any of these on Production. Do not add keys to `wrangler.toml`, source files, GitHub, browser code or chat messages.

Google states that content submitted through its unpaid Gemini API tier may be used to improve its products. Do not send confidential source code, private user data, customer uploads, secrets, or unreleased business information to Gemini Free. Keep the opt-in flag unset if this data handling is not acceptable. Groq and Cloudflare provider terms and current account-specific quotas must also be reviewed by the account owner before enabling them.

## Free-tier caveats

- Groq rate limits vary by model, account and plan; this app-level cap does not guarantee provider availability.
- Workers AI includes 10,000 Neurons/day on the Cloudflare Free Workers plan. The 10-attempt application cap is not a promise that 10 model calls fit inside that allocation: Qwen 3.8 27B is token-priced and actual neuron usage depends on input/output. Check the current model pricing and account usage before enabling it. No paid fallback is implemented.
- Gemini Free tier limits and model access vary by project and may change. The configured model is `gemini-3.5-flash-lite`; verify that the user's AI Studio project currently offers it on the Free tier.
- A provider returning 429, 5xx, invalid output or a timeout is treated as unavailable. If every configured provider fails or is out of quota, the route returns HTTP 503.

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


## Coarena — Claude-compatible optional provider

Coarena is an optional last-resort provider. The integration uses the OpenAI-compatible API at `https://coarena.ai/api/v1` and the fixed model ID `claude-fable-5-2`. Before sending a prompt, the server reads the public `GET /api/v1/models` catalogue without credentials and skips Coarena if that exact model is absent. A 402/429 or any other provider failure is treated as unavailable and the router continues to the next provider only if one remains.

**Privacy gate:** Coarena's current official API documentation says every request and response is stored regardless of the client's `store` setting. The request includes `store:false` as defense-in-depth, but this does not prevent retention. Coarena is disabled unless all three Preview settings are present: encrypted secret `COARENA_API_KEY`, non-secret variable `COARENA_DATA_STORAGE_APPROVED=true` (explicit acceptance of prompt/response retention), and `COARENA_FREE_ONLY_CONFIRMED=true` (operator confirms the account has not purchased credits and has no auto-recharge). Do not send confidential code, private uploads, customer data, personal data or secrets. The data-retention opt-in is separate from the free-only confirmation.

The app caps Coarena at 5 attempts per administrator per UTC day. This is an application cap, not a provider guarantee. Coarena's published service limit is 30 requests/minute and 2 concurrent calls; actual free-model allowance is unspecified and may change. The selected Claude model may not be included in the account's free allowance; if Coarena returns 402, it is skipped and no paid fallback is attempted. Never buy credits, request higher limits or enable auto-recharge for this integration. If the account has any purchased credits, do not enable the provider: the application cannot independently prove the account's billing state before a model call.

Coarena's official pages list Claude model IDs but its model catalogue can change. The integration checks the public live catalogue on each attempt; catalogue presence alone does not prove free-tier eligibility or that the model is actually routed to Anthropic. Treat the returned provider/model label as the service's declaration, not independent proof of model provenance.

Preview setup only:
1. Create a Coarena API key with the required inference scope, without purchasing credits.
2. Add it as encrypted Preview secret `COARENA_API_KEY`.
3. Only if you accept permanent request/response retention, set `COARENA_DATA_STORAGE_APPROVED=true`.
4. Only if the account has no purchased credits and no auto-recharge, set `COARENA_FREE_ONLY_CONFIRMED=true`.
5. Leave Production unconfigured. Never paste the key into chat, source, GitHub, browser code or Wrangler files.
