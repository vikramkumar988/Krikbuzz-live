# Zero personal expenditure deployment

The [public demo](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/) runs on the existing Azure for Students deployment. The [Azure student runbook](ops/azure/README.md) includes initial provisioning instructions for a new installation. Use the existing VM for release updates.

## Budgeted configuration

One Central India Ubuntu B2s VM runs the Caddy proxy, frontend, two Node WebSocket replicas, simulator, AI worker, PostgreSQL and Redis using `compose.zero.yaml`. The VM has a 32 GiB Standard SSD and one Standard public IPv4. Only HTTP, HTTPS and SSH from the specified IP are allowed inbound. PostgreSQL and Redis remain private. Persistent volumes survive container restarts. The two replicas share one VM.

The user's Cloud Shell output reports the Azure for Students offer and `SpendingLimit: On`. Keep the limit on, avoid paid Marketplace terms, and never upgrade. The 42-day estimate is $78.22 including a 20% contingency, assuming the traffic model and rates in the runbook. With $100 available, that leaves $21.78. Actual costs, credit currency and eligibility of individual usage can vary.

## Operation

Build and transfer images and secrets privately after approval. The runbook covers migrations, local health monitoring, backups, recovery and public verification. Budget alerts can help monitor use but do not stop spending. The VM, disk and IP can continue consuming credit after the planned window. Arrange an authorized cleanup after a verified backup.

The local machine remains a fallback for rehearsal. Its uptime depends on the machine and network. Render's free services and Oracle's free capacity have constraints documented in [the deployment comparison](docs/DEPLOYMENT.md) and their provider terms. No public tunnel is authorized.
