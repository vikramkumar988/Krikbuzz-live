# Production deployment

## Recommendation

Use the root [Render Blueprint](../render.yaml) with a paid web service scaled to two instances in Singapore, paid Render Postgres 18 and paid Render Key Value. Render terminates HTTPS and WSS at its load balancer. The same origin serves the React build, API and WebSocket. Paid web services stay running when idle. Keep all datastores in the same region and private.

Render creates new Key Value instances with **Valkey 8**, which speaks the Redis protocol used by `ioredis`, including Pub/Sub. It is not the Redis distribution. Verify compatibility on the actual deployment. The alternative [Redis 8 Blueprint](../ops/render-redis.yaml) provisions a private Redis service with a persistent disk, generated password and append-only persistence. To use it, copy it over the root `render.yaml` before an authorized deployment. Do not deploy both Blueprints. The private Redis service requires operator-managed image upgrades and recovery. Its single disk prevents horizontal scaling. For an external Redis provider, use a private connection or TLS `rediss://` over the public network.

The two Node processes each run the simulator, AI workers and push worker. PostgreSQL row locks serialize simulation and prediction settlement. Job leases and `SKIP LOCKED` coordinate AI work. Redis wakes the hubs, and PostgreSQL polling recovers missed notifications. No extra worker service is required for this configuration. If AI load interferes with WebSocket latency, separate workers in a subsequent measured change. The current application embeds workers in the web process.

The default database and Key Value plans each have a single primary. Two web instances provide application redundancy, and database or regional outages can still interrupt service. Render Postgres HA requires at least 1 CPU and a paid standby. See [HA prerequisites and limitations](https://render.com/docs/postgresql-high-availability). This is a single-region deployment. A failover can lose recent asynchronous writes.

## Cost comparison

USD per 30-day month, approximate, based on published prices checked 21 December 2026. Taxes, provider usage, excess egress, optional monitoring and domain fees are excluded. Confirm prices and regional availability before authorizing anything.

| Option | Illustrative hosting cost | Judging reliability |
| --- | --- | --- |
| Render, recommended | Two 512 MB web instances $14, 1 GB Postgres $19, Key Value $10, 5 GB database disk $1.50. **$44.50/month** before usage extras. | Managed TLS, private networking, health checks, restarts and manual scaling. Single database and Key Value primaries. Benchmark the 512 MB instances and upgrade if needed. |
| Render, Redis 8 alternative | Replace the $10 Key Value instance with a $7 private service and 1 GB disk at $0.25. **$41.75/month** before usage extras. | Actual Redis engine and authenticated private access. The team owns Redis upgrades and disk recovery. The container build and private service still need a hosted test. |
| Railway | Usage-based. Example total 2 GB average RAM, 1 average vCPU and 20 GB volumes gives $43/month plus egress. The $5 Hobby fee is a minimum credited against usage. | Supports replicas and health checks. Usage and resource peaks change the bill. Keep serverless sleeping disabled and verify volume and database recovery settings. |
| DigitalOcean Droplet | A 4 GB, 2-vCPU VM is $24/month. Weekly backups add 20%, about $28.80 total. Managed databases or a second VM add cost. | Run containers behind a TLS proxy with restart policies and off-host backups. Two app containers on one VM share its failure domain. Patching, TLS and restores are operator responsibilities. |

Render Postgres HA is an optional upgrade. At the published 1 CPU / 2 GB rate, two database nodes cost about $80/month plus their storage. With two web instances, Key Value and 5 GB per database node, the illustrative total is **$107/month**. Enabling HA restarts the database. Confirm the configuration and current prices first.

Sources [Render pricing](https://render.com/pricing), [Render scaling](https://render.com/docs/scaling), [Render WebSockets](https://render.com/docs/websocket), [Render Key Value](https://render.com/docs/key-value), [Railway pricing](https://docs.railway.com/pricing), [Railway health checks](https://docs.railway.com/deployments/healthchecks), [DigitalOcean Droplets](https://www.digitalocean.com/pricing/droplets).

### AI usage

At the default 2.4-second cadence, continuous play produces about 36,000 deliveries per day and 1.08 million per 30 days. Commentary makes one provider request per ball. Summaries, chat, Ask and retries add requests. The example daily limit is 45,000 requests shared across instances, counted in PostgreSQL before sending. Failed requests also consume a reservation. It is a request limit and does not guarantee a dollar ceiling.

For illustration, [GPT-4.1 mini pricing](https://developers.openai.com/api/docs/models/compare?model=gpt-4.1-mini) is $0.40 per million input tokens and $1.60 per million output tokens. At an assumed 300 input and 30 output tokens per call, 1.08 million calls cost about **$181.44/month**. Actual prompts, outputs, retries and model pricing vary. Output is limited to 256 tokens per request. At 45,000 calls/day with the same assumptions, the estimate is $226.80/month. The provider may bill additional usage from other applications on the same key. Set a project budget alert and monitor usage. Confirm whether the provider offers a hard spending limit. When the application limit is reached, AI requests return 503 and failed background jobs stop after their retry limit. Simulation and live scoring continue.

## Accounts and credentials

1. A Render account and workspace with permission to create paid services. A billing method and explicit approval of the hosting budget are needed for this paid configuration.
2. A Git repository accessible to Render. Grant the Render Git integration access to this repository. The local files have not been pushed. Authorize the push and deployment separately.
3. An OpenAI API project with billing, a project API key and a model available to that project. Select a model supporting Chat Completions, JSON mode and `temperature: 0`, such as `gpt-4.1-mini` if available. Confirm the expected spend and rate limits. A ChatGPT subscription does not provide API credit.
4. A VAPID key pair and contact subject, for example `mailto:your-contact@example.com`. Generate once using `node tools/generate-vapid.mjs mailto:your-contact@example.com`. The command creates `.env.vapid.local` without printing the keys. Copy the values into Render secrets and retain the private key securely. Replacing the pair invalidates existing subscriptions.
5. An optional domain and DNS access if using a custom domain. The default `onrender.com` URL already provides HTTPS. A supported browser and OS are required for push and voice testing. On iOS, web push generally requires an installed Home Screen web app.

Render supplies `DATABASE_URL` and `REDIS_URL` from private service references. No database password, API key or VAPID private key belongs in Git. The Blueprint prompts for `OPENAI_API_KEY`, `OPENAI_MODEL`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` on first creation. Add these manually in the dashboard when updating an existing Blueprint. `OPENAI_BASE_URL` defaults to the OpenAI API. An alternative provider must use HTTPS and support the same request format.

## Authorized release procedure

1. Review hosting and AI budgets. Obtain approval to publish and spend. Create the Render Blueprint from the authorized repository, select Singapore and supply the secrets. Review the resource creation summary before approving it. Do not enable previews on the production database.
2. Keep public database access disabled. The Blueprint sets empty IP allowlists for Postgres and Key Value. Render Key Value private connections are unauthenticated by default. Enable internal authentication in the Render dashboard if required, and update `REDIS_URL` to the authenticated internal URL as documented by Render. Check the application reconnects after that restart. Limit workspace access to trusted services.
3. The pre-deploy command runs `migrate.js`. Each app startup also runs migrations under a PostgreSQL advisory lock. Use backward-compatible migrations during rolling deploys. Take a backup before schema changes. The production Docker entrypoint rejects missing or malformed configuration without printing secrets.
4. Confirm the service shows two healthy instances. `/api/ready` checks PostgreSQL for routing. Configure an external uptime alert for `/api/health/dependencies`, which also checks Redis and simulation freshness. Monitor Render logs, memory, CPU, database connections, disk growth, job failures and AI quota. Admin diagnostics show per-instance heartbeats and job counts. Redis loss can leave readiness green while the dependency endpoint reports degradation.
5. Provision an admin using the compiled `node dist/server/apps/server/admin.js` command in an authorized service shell. Supply `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 12 characters through a secure environment mechanism. Avoid putting the password in command history or logs. Remove temporary secrets after provisioning. The command updates the password of an existing account with that email, so verify the address first.
6. Verify the public URL after deployment using the exact deployed Git SHA. These checks contact the public service and should only run with the owner's authorization.

```sh
node tools/verify-deployment.mjs https://your-host.onrender.com --authorized --expected-revision <40-character-sha> --browser
```

This read-only run checks HTTPS identity, readiness, dependencies, PWA assets, public contracts, two official 50-client probes and optional browser recovery, delivery faults and synthetic push. The 100-ball probe takes about four minutes. Synchronize the runner and server clocks. Record the actual results under `evidence/private/hosted-*`. A failed clock check can indicate clock skew. Browser checks require Playwright Chromium or `BROWSER_PATH` pointing to a compatible browser.

With separate approval to create test data and incur AI usage, run the following. It creates a test account, a prediction and a chat message and calls the real provider twice. The account and messages remain in the database.

```sh
node tools/hosted-write-smoke.mjs https://your-host.onrender.com --allow-test-writes --allow-ai-spend
```

Use a staging environment and explicit operational approval for disruptive tests. Verify the admin role and diagnostics with a privately provisioned test admin. Exercise actual moderation, invalid requests, rate limits, grounded Ask answers and provider failures. Restart one web instance, interrupt and restore Redis, and check that clients reconnect, simulation advances, and durable history is contiguous. Test a database failover or restore to a separate database when authorized. Never terminate production connections with the local test scripts. Verify real push delivery and unsubscribe on a supported device and microphone permission and recognition on a supported browser. Synthetic browser checks cannot prove real device delivery or speech capture.

## Recovery and operations

- Render restarts unhealthy web instances. WebSocket connections can close during deploys and restarts. Clients reconnect with a sequence cursor and replay durable balls. Simulation resumes from the last committed state after downtime. It does not manufacture deliveries for the period when all instances were down. See [Render health checks](https://render.com/docs/health-checks) and [WebSockets](https://render.com/docs/websocket).
- Redis Pub/Sub is a wake-up signal. PostgreSQL is authoritative for balls, users, predictions, chat and jobs. Redis reconnection and polling recover missed signals. The paid Key Value plan uses journal and snapshot persistence.
- Keep backups and perform a restore drill. Paid Render Postgres supports [backups and recovery](https://render.com/docs/postgresql-backups). Retain a separate encrypted export according to your retention policy. After restoring, verify the latest sequence, users and settled predictions before switching traffic.
- Database history, jobs and notifications grow continuously. Track disk usage and increase the disk before it fills. A 5 GB allocation is a starting point, not a retention guarantee. Preserve ball history for replay. Plan archival and retention for old jobs and notifications before long-running operation.
- Rotate compromised credentials through the provider and hosting dashboard, then redeploy. Protect VAPID keys and account tokens. Rotate VAPID only with a plan to resubscribe devices.
- Roll back application code only when the previous version is compatible with the current schema. Restore data into a separate database for destructive schema recovery. The local Compose file is a development setup with trust authentication and must not be exposed publicly.

## Verification boundaries

The Blueprint and deployment scripts are prepared locally. Render provisioning, Docker image builds, real provider behavior, real device push and public HTTPS/WSS performance require the authorized infrastructure. Local test results are tracked in [evidence/results.md](../evidence/results.md).
