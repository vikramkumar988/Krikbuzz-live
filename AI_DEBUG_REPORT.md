# Ask the Match debugging report

## Observed failure

The local production-build browser sent an authenticated POST to `/api/matches/demo/ask`. The response was HTTP 503 with `AI provider is not configured`. The browser displayed the failure and the server recorded the request and 503. The local environment had no enabled provider, model or API key. No credential values were printed.

## Resolution

The backend now interprets supported questions using a configured provider and validates the structured intent. PostgreSQL supplies all statistics. When no provider is configured or the provider fails, a conservative local intent parser handles supported questions and labels the answer as a database fallback. Unsupported questions are refused. The frontend displays the answer source and evidence sequence links.

The provider adapter handles missing credentials, timeouts, 429 and invalid responses. The admin diagnostics endpoint reports configuration and quota usage without revealing keys. Real provider connectivity is only established by a successful explicitly enabled smoke test.

## Evidence and limits

See [evidence/results.md](evidence/results.md) for the latest actual local test results. The isolated provider fixture tests request handling and validation without contacting an external model. Browser checks exercise the disabled-provider fallback. A real Groq response and real daily usage have not been verified because no free key was available. No paid calls or deployment were made.
