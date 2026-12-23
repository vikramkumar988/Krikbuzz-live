# Zero personal expenditure deployment

No resources have been provisioned or published. This configuration is prepared for a single eligible Azure for Students Linux VM. Eligibility, available credits, quota and actual regional prices remain unverified. If any required resource would exceed verified credits or require a card, stop.

## Architecture

The Compose stack runs a static Nginx frontend, Caddy HTTPS reverse proxy, two Node web and WebSocket replicas, one simulator, one AI and push worker, PostgreSQL and Redis. PostgreSQL stores the authoritative match, users, predictions, chat, jobs, quota counters and cache. Redis Pub/Sub accelerates notifications between instances and durable PostgreSQL replay repairs missed messages. The simulator uses a database lock. WebSocket connections stay on their selected upstream until disconnected. Only Caddy exposes ports 80 and 443. Volumes persist across container restarts.

The default stack uses two web replicas. Start with both only after measuring RAM, CPU and load on the selected VM. For a single replica, remove the web-b service and its proxy dependency in a local Compose override or copy, and use a Caddyfile with only web-a as upstream. Both replicas share the same VM and do not protect against VM failure.

## Cost and eligibility gate

Azure for Students advertises USD 100 credit for 12 months for eligible students, without a credit card. Eligibility at IIEST Shibpur must be verified by Microsoft. Do not add a payment method, remove the spending limit, upgrade the subscription, or purchase anything. Check the credit balance, expiry, spending limit and regional availability in the portal. A budget alert is advisory and does not enforce a hard limit. Some products are outside spending protection, so avoid marketplace images, third-party services and paid add-ons. Credit exhaustion can stop the VM.

For planning only, a third-party Azure retail price mirror listed Central India Linux Standard_B2s at about USD 0.0448/hour. At 730 hours that is about USD 32.70 compute. At 42 days of continuous operation it is about USD 45.16 compute. Disk, public IPv4, outbound bandwidth, taxes and other applicable charges are extra. This is not a verified Azure quote or a guarantee that credits cover the whole period. Check the [Azure calculator](https://azure.microsoft.com/en-us/pricing/calculator/) and the actual portal estimate for the selected region, disk and public IP before provisioning. Keep a buffer for traffic and retain spending protection.

The [student offer](https://azure.microsoft.com/en-us/pricing/offers/ms-azr-0170p/), [spending limit documentation](https://learn.microsoft.com/en-us/azure/billing/billing-spending-limit), [B-series CPU credit behavior](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes-b-series-burstable), and [price mirror](https://instances.usage.ai/azure/vm/Standard_B2s?os=linux) provide context. B2s has 2 vCPUs and 4 GiB RAM. Burstable CPU credits can throttle sustained load. Measure the actual stack before relying on it for judging. A larger VM requires a fresh credit calculation.

For initial sizing, allow roughly 0.5–1 GiB for PostgreSQL, 0.1–0.3 GiB for Redis, 0.2–0.4 GiB per web process, 0.3–0.6 GiB for worker and simulator together, and 0.8–1.3 GiB for the OS, proxy and frontend. These are planning estimates, not VM measurements. Image builds and database maintenance need additional headroom. Use `docker stats` and the 50-client probe on the VM. The sustained CPU requirement and burst credits must be measured.

At 36,000 deliveries/day, 42 days produces about 1.51 million balls and corresponding jobs and notifications. PostgreSQL indexes, WAL and backups also consume disk. Start the cost estimate with a modest 32 GiB managed disk, then monitor actual growth. Do not provision it until the disk price and available credits have been checked.

### December 23 planning check

The [independent B2s price listing](https://azurehub.org/tools/vm-pricing/Standard_B2s/) showed USD 0.0448/hour for Central India Linux on December 21. This gives USD 43.01 for 960 hours (40 days), or USD 45.16 for 1,008 hours (42 days). These are compute-only estimates. The Azure retail API could not be reached from this workspace, so the rate remains unverified against the live calculator. The subscription screenshot shows Active and Owner. It does not establish the remaining credit or spending protection.

Before provisioning, enter Central India, Linux, Standard_B2s, pay-as-you-go, 730 hours/month in the [Azure Pricing Calculator](https://azure.microsoft.com/en-us/pricing/calculator/). Add the OS disk, Standard public IPv4 and expected outbound transfer. Multiply the monthly estimate by 960/730 for a 40-day planning window, then allow for taxes, disk transactions, backups and traffic. Check the remaining credit in Education or the [Sponsorships balance portal](https://www.microsoftazuresponsorships.com/), and confirm the spending limit remains in place. Avoid paid add-ons. If the full estimate plus a reserve cannot be covered by verified credits, do not create resources. No Azure resources have been created by this check.

## Accounts and preparation

1. Verify Azure for Students using your eligible academic account and check that the subscription requires no card. Do not provision yet.
2. Create a Groq account only if its free plan is available without a card. Keep billing and upgrades disabled. See [AI_PROVIDER_SETUP.md](AI_PROVIDER_SETUP.md).
3. An existing machine with Docker Engine and Compose is sufficient for a local rehearsal. Run `node tools/generate-zero-secrets.mjs` once to create the ignored `.env.zero.local`. Fill in `VAPID_SUBJECT` with a valid contact such as `mailto:your-address@example.com` and `PUBLIC_HOST` with a hostname you control. Add a verified free Groq key and set `AI_ENABLED=1` and `GROQ_FREE_PLAN_CONFIRMED=1` if available. Never commit or share the file.
4. For a future authorized VM, select a free Ubuntu image, the approved region and B2s size, a modest managed OS disk, and a public IP only after verifying all costs against credits. Use SSH keys, restrict SSH to your IP, and allow inbound TCP 80/443. Configure a VM DNS label or an existing DNS record to point at the IP. A public IPv4 can incur charges. Do not expose PostgreSQL or Redis. No VM is created by these files.
5. Transfer code and secrets securely only after authorizing deployment. Install Docker Engine and Compose from their official instructions. On the VM run `docker compose --env-file .env.zero.local -f compose.zero.yaml config --quiet`, then `docker compose --env-file .env.zero.local -f compose.zero.yaml up -d --build`. The first command does not print expanded secrets. Caddy obtains HTTPS certificates for the public hostname and proxies WSS. Outbound access to certificate authorities and the configured provider is required.
6. Check `docker compose --env-file .env.zero.local -f compose.zero.yaml ps`, `https://PUBLIC_HOST/api/health/dependencies`, browser WSS, and the admin diagnostics endpoint. Configure an external HTTPS uptime check using an existing free monitor only if its terms permit. Monitor VM CPU credits, RAM, disk, credit balance, egress and certificate renewal. Back up PostgreSQL with `pg_dump` to a secured location and rehearse restoration. Backups consume storage.

Migrations run under a PostgreSQL advisory lock at startup. Containers restart unless explicitly stopped. Docker must start on boot. A VM outage, exhausted credits, full disk or failed network can still interrupt service. Test restart and recovery before judging. Never use `down -v` on a deployment containing data.

## Alternatives

| Option | Suitability through January 31, 2027 |
| --- | --- |
| Existing local machine | Full stack, WebSockets and persistent volumes work while the machine and network are up. A public HTTPS tunnel needs explicit authorization. Electricity and connectivity may carry costs. No guaranteed uptime. |
| Cloudflare Quick Tunnel to local machine | Temporary HTTPS/WSS URL without an account, limited to 200 in-flight requests and no uptime SLA. Intended for testing. URL changes and requires the local machine to stay on. Push and browser permission are origin-specific. [Restrictions](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) |
| Render free services | Web services spin down after inactivity, free PostgreSQL expires after 30 days, and free services have restrictions on replicas and persistent disks. Does not meet the continuous simulator and durable database requirement. No keep-alive workarounds. [Free limitations](https://render.com/docs/free) |
| Oracle Always Free | Free Ampere capacity can support the stack in principle, but capacity and idle reclamation are risks and signup may require a payment card. Exclude if card verification is required. [Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) |

For 50 continuously connected clients, 36,000 deliveries/day and an illustrative 1 KB per ball message imply about 1.8 GB/day or 75.6 GB over 42 days. A separate commentary message can roughly double that figure if similarly sized. Protocol overhead, chat and other traffic are extra. Measure actual payloads and verify current regional egress allowances. Azure bandwidth terms and prices vary. A free allowance alone cannot guarantee coverage. See [Azure free services](https://azure.microsoft.com/en-in/pricing/free-services).

## Verification status

Local automated tests exercise the application, PostgreSQL, Redis and browser. Docker and Azure provisioning have not been verified in this workspace. Validate the Compose stack on the intended VM before judging. Public URL, actual provider usage, student eligibility and end-to-end public push delivery remain unverified.
