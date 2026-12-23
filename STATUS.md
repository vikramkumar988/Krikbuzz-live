# Project status

## Azure deployment preflight

The user confirmed `AzureForStudents_2018-01-01` and `SpendingLimit: On` through the official REST API. The 42-day plan, template and runbook are in [ops/azure](ops/azure/README.md). The estimate is $78.22 with contingency, assuming $100 credit and the documented traffic model. Local build, unit tests and an isolated Compose rehearsal passed. Azure validation, provisioning and public verification await approval. See [preflight evidence](evidence/azure-preflight.md).

The zero-cost configuration and grounded Ask fallback are implemented. The full local evaluation and final source recheck passed after correcting one test expectation. Full suite source b95a24c5922e1398cf9248bf1ef6464628a50db7, final recheck d08d4693729be413716f6cbce67cc1c75347a7ad. See [results](evidence/results.md) and [requirements](REQUIREMENTS_TRACKER.md).

No hosting, paid APIs, external push or publication was authorized or used. Six live Groq test requests passed with the configured free-plan guard. See [usage evidence](evidence/zero-cost/live-groq.json). Account-wide billing and usage were not independently verified.

Azure regional quota and actual costs, public HTTPS/WSS, and physical push and microphone capture remain unverified. The isolated local Compose rehearsal passed.

Read [zero-cost deployment](ZERO_COST_DEPLOYMENT.md), [AI setup](AI_PROVIDER_SETUP.md), [quota analysis](FREE_TIER_QUOTA_ANALYSIS.md), and [debug report](AI_DEBUG_REPORT.md). A fresh LLM completion for every delivery exceeds the documented free quota.
