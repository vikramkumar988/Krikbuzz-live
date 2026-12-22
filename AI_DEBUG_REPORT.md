# Ask the Match debugging report

## Observed failure

The local production-build browser sent an authenticated POST to `/api/matches/demo/ask`. The response was HTTP 503 with `AI provider is not configured`. The browser displayed the failure and the server recorded the request and 503. The local environment had no enabled provider, model or API key. No credential values were printed.

## Resolution

The backend now interprets supported questions using a configured provider and validates the structured intent. PostgreSQL supplies all statistics. When no provider is configured or the provider fails, a conservative local intent parser handles supported questions and labels the answer as a database fallback. Unsupported questions are refused. The frontend displays the answer source and evidence sequence links.

The provider adapter handles missing credentials, timeouts, 429 and invalid responses. The admin diagnostics endpoint reports configuration and quota usage without revealing keys. Real provider connectivity is only established by a successful explicitly enabled smoke test.

## Evidence and limits

See [evidence/results.md](evidence/results.md) for local tests. Browser checks exercise the disabled-provider fallback. After a key was configured with the free-plan guard, two live Groq checks passed for the three visible Ask suggestions, moderation, cached commentary and an innings summary. The six requests and provider-reported tokens are recorded in [live-groq.json](evidence/zero-cost/live-groq.json). This does not establish ongoing model quality or account-wide daily usage. No deployment was made.
