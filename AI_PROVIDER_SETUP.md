# AI provider setup

The backend uses Groq's OpenAI-compatible chat endpoint at `https://api.groq.com/openai/v1`. The configured model is `openai/gpt-oss-20b`. Check the [supported models](https://console.groq.com/docs/models) and [rate limits](https://console.groq.com/docs/rate-limits) again before enabling it. Availability and account limits can change.

1. Sign in to the [Groq console](https://console.groq.com/) only if a free account is available without a payment method. Do not activate Developer billing or automatic upgrades. See [billing FAQ](https://console.groq.com/docs/billing-faqs).
2. Create a free API key in the console. For local development, copy `.env.example` to the ignored `.env` and set `GROQ_API_KEY` to the key locally, `AI_ENABLED=1`, `GROQ_FREE_PLAN_CONFIRMED=1`, `AI_PROVIDER=groq` and `GROQ_MODEL=openai/gpt-oss-20b`. Set the confirmation only after checking the account has no paid billing enabled.
3. For the Compose deployment, run `node tools/generate-zero-secrets.mjs` and put the key in the ignored `.env.zero.local`, then set `AI_ENABLED=1` and `GROQ_FREE_PLAN_CONFIRMED=1` after verifying the free plan. If the file already exists, edit it locally. Never put a key in a `VITE_` variable, source code, screenshots or chat.
4. Restart the relevant backend and worker after changing the environment. The admin `/api/admin/diagnostics` response reports configuration, UTC-day reserved requests, provider-reported input/output tokens, failures and last status. Configuration health does not probe live connectivity.

With a verified free account and a running local database containing deliveries, an explicit smoke test is available through `CONFIRM_GROQ_FREE=1` and `npm run ai:smoke`. Set that environment variable in your shell before running. It consumes up to three requests from the free quota and fails if Ask falls back. Do not run it with a paid account. The application cannot independently determine whether an account is billed.

Ask validates the model's structured intent and computes all numbers from PostgreSQL. If the provider is missing, times out, returns 429 or invalid JSON, supported questions use the labeled database fallback. Unknown questions are refused. Chat normally uses the model. During provider failure only a small fixed set of benign cricket phrases is allowed by local rules. Other messages fail closed. Invalid model responses always fail closed.

Commentary batches style choices for seven event categories into a validated, persistent model cache. Each ball gets one stored factual line shared by all viewers. Innings summaries select facts from stored candidates and fall back to deterministic highlights when unavailable. Provider calls run outside the live score writer.

Provider requests use JSON mode and local schema validation. The local compatible adapter is restricted to loopback and the explicitly enabled Compose fixture. Production configuration permits only Groq. No paid provider is configured.
