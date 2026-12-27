# Azure student deployment

The AI setup helper verifies the release from `.local/azure-upload/revision.txt` by default. For a later hotfix, give it the deployed 40-character Git revision as a third argument. A newer local documentation commit can differ from the version running on the VM. Both the original Central India and the deployed India South Central DNS suffixes are accepted. To check a running site without reconfiguring AI, use `node tools/verify-deployment.mjs https://HOST --authorized --expected-revision SHA --browser` with the approved host and release.

The template in `student-vm.json` creates one Central India B2s Linux VM, a 32 GiB Standard SSD OS disk, a Standard static IPv4 address, a virtual network and an NSG. It has no Marketplace purchase plan, paid monitoring, managed database or extra compute. PostgreSQL, Redis, two web replicas, simulator, worker, frontend and Caddy run on the VM using `compose.zero.yaml`. Two replicas share one VM and cannot survive its failure.

## Authorized Cloud Shell deployment

When local Azure access is unavailable, run `node tools/azure-bundle.mjs` from the repository root. It creates `.local/krikbuzz-azure-upload.tar.gz` and a dedicated SSH key under `.local/krikbuzz-azure-ssh`. The key has no passphrase, stays on this computer and must be kept private. The archive contains only the public key and an allowlisted source snapshot. Rebuild the bundle after changing the release commit.

Upload the archive using Azure Cloud Shell's **Manage files → Upload**. In Bash run

```bash
mkdir -p ~/krikbuzz-deploy
tar -xzf ~/krikbuzz-azure-upload.tar.gz -C ~/krikbuzz-deploy
bash ~/krikbuzz-deploy/cloud-deploy.sh
```

Enter your computer's public IPv4 when prompted. Review the what-if and type `DEPLOY` to create the planned resources. The script selects the enabled Azure for Students subscription, checks the image purchase plan and stops if the resource group exists. It transfers the source using Azure Run Command and builds on the VM. It prints the public hostname and SSH host fingerprint when HTTPS health succeeds. A failed or interrupted run can leave chargeable resources. Inspect the resource group before retrying and follow the end-of-window cleanup guidance below.

On the original computer, run `node tools/azure-enable-ai.mjs HOST SHA256:FINGERPRINT` using the hostname and complete fingerprint printed by Cloud Shell. The helper compares the SSH fingerprint before sending the Groq key from the ignored `.env` over SSH, then runs public contract, 50-client and browser checks. It requires the local free-plan confirmation flag. Do not paste the key into Cloud Shell or chat. Browser checks require installed Playwright browsers. Any failures are recorded under `evidence/private/`.

## Cost and safeguards

The user's Cloud Shell output reports `AzureForStudents_2018-01-01` and `SpendingLimit: On`. Keep it on. Never upgrade, add a payment method or accept paid Marketplace terms. The template uses the standard Canonical Ubuntu image without a purchase plan. Check Azure's validation and any purchase prompts before proceeding. Stop if paid terms appear.

The calculator screenshots supplied USD estimates of $32.70/month for compute, $2.64 for E4 disk and $3.65 for one IP. The screenshot's $0.40 bandwidth was not used for the traffic forecast. The 42-day estimate uses 1,008 hours and 730 hours per calculator month.

| Component | 42-day estimate |
|---|---:|
| VM | $45.15 |
| Standard SSD | $3.65 |
| Public IP | $5.04 |
| Internet egress | $11.34 |
| Subtotal | $65.18 |
| 20% contingency | $13.04 |
| **Planning total** | **$78.22** |
| Remaining if $100 credit is available | **$21.78** |

The egress model assumes 50 continuous clients, 36,000 deliveries/day, 1,000 bytes per delivery including commentary, and 25% overhead. This is 94.5 decimal GB at an assumed $0.12/GB. It takes no free egress allowance; Microsoft lists the first 100 GB/month free, subject to the applicable offer and other usage. A 12-second local sample saw five balls totaling 1,909 bytes and five commentary messages totaling 439 bytes. It is a short sample, not a production traffic guarantee.

The contingency is a planning allowance for disk transactions, backups and applicable taxes. These costs are not individually quoted. Extra viewers, longer retention, image downloads and traffic spikes can exceed it. The $100 balance is an assumption based on the standard offer; use the actual remaining credit in `node tools/azure-plan.mjs estimate <credit-USD>`. The script flags estimates that leave less than 20% of the credit. No estimate guarantees zero personal charges. Avoid paid add-ons and monitor actual usage and free AI quotas. Azure spending protection does not cover every Marketplace purchase.

Sources are the [student offer](https://azure.microsoft.com/en-us/pricing/offers/ms-azr-0170p/), [Azure bandwidth pricing](https://azure.microsoft.com/en-us/pricing/details/bandwidth/), [disk pricing](https://azure.microsoft.com/en-us/pricing/details/managed-disks/), and [spending limit guidance](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/spending-limit). The calculator values are user-supplied estimates, not an invoice.

## Before authorization

1. Copy `parameters.example.json` to an ignored local file such as `.local/azure-parameters.json`. Choose a unique lowercase DNS label, your public IPv4 address (without a subnet suffix), and an SSH **public** key. Keep the private key on your machine.
2. Run `node tools/azure-plan.mjs validate .local/azure-parameters.json`. This checks local input format only.
3. Prepare the ignored `.env.zero.local` with `node tools/generate-zero-secrets.mjs` if it does not already exist. Set `PUBLIC_HOST` to the deployed DNS name once known, `VAPID_SUBJECT` to a valid contact, and `APP_REVISION` to the full release commit SHA. Use only a confirmed free Groq key with `AI_ENABLED=1` and `GROQ_FREE_PLAN_CONFIRMED=1`. Never paste secrets into chat or source control.

## Azure commands after explicit approval

These commands have not been run. Choose a new dedicated resource group. First create the group and run validation and what-if in Azure Cloud Shell after securely transferring the template and parameter file. Review the result, VM quota, image terms and any additional charges. What-if does not provide a price quote.

```bash
az group create --name rg-krikbuzz-student --location centralindia
az vm image show --location centralindia --urn Canonical:ubuntu-24_04-lts:server:latest --query plan
az vm list-skus --location centralindia --size Standard_B2s --all --query "[?name=='Standard_B2s'].{name:name,restrictions:restrictions}"
az deployment group validate --resource-group rg-krikbuzz-student --template-file student-vm.json --parameters @azure-parameters.json
az deployment group what-if --resource-group rg-krikbuzz-student --template-file student-vm.json --parameters @azure-parameters.json
```

The image plan must be null. Stop for quota, purchase terms, unexpected resources, or an estimate outside the credit buffer. The deployment command below creates chargeable resources. Run it only after the owner explicitly approves the reviewed plan.

```bash
az deployment group create --resource-group rg-krikbuzz-student --name krikbuzz-release --template-file student-vm.json --parameters @azure-parameters.json --mode Incremental
az deployment group show --resource-group rg-krikbuzz-student --name krikbuzz-release --query properties.outputs.publicHost.value -o tsv
```

## Application release after approval

Build Linux AMD64 images on a trusted machine from the committed release. Use the same full SHA for the image tags and `APP_REVISION` in the private env file. Save the two application images and `postgres:18-alpine`, `redis:8-alpine`, and `caddy:2-alpine` to a private archive. The app Dockerfile also uses public Node and Nginx base images. Never push images to a public registry.

```powershell
$REV = (git rev-parse HEAD).Trim()
New-Item -ItemType Directory -Force .local | Out-Null
docker build --platform linux/amd64 --target backend -t "krikbuzz-backend:$REV" .
docker build --platform linux/amd64 --target frontend -t "krikbuzz-frontend:$REV" .
docker pull --platform linux/amd64 postgres:18-alpine
docker pull --platform linux/amd64 redis:8-alpine
docker pull --platform linux/amd64 caddy:2-alpine
docker save -o .local/krikbuzz-images.tar "krikbuzz-backend:$REV" "krikbuzz-frontend:$REV" postgres:18-alpine redis:8-alpine caddy:2-alpine
git archive --format=tar --output=.local/krikbuzz-config.tar HEAD compose.zero.yaml ops/Caddyfile ops/azure/krikbuzz-health ops/azure/krikbuzz-health.service ops/azure/krikbuzz-health.timer
```

After the VM is authorized and ready, securely transfer the archives and private env file over SSH. Restrict the env file to mode 600. Do not send the SSH private key to the VM. On the VM extract the configuration in a private directory, load the images, and start the stack.

```bash
chmod 600 .env.zero.local
tar -xf krikbuzz-config.tar
sudo docker load -i krikbuzz-images.tar
sudo docker compose --env-file .env.zero.local -f compose.zero.yaml config --quiet
sudo docker compose --env-file .env.zero.local -f compose.zero.yaml up -d --no-build --pull never
sudo docker compose --env-file .env.zero.local -f compose.zero.yaml ps
```

Install the included health check with `sudo install -m 755 ops/azure/krikbuzz-health /usr/local/bin/krikbuzz-health` and copy the service and timer into `/etc/systemd/system/`. Create `/etc/krikbuzz/health.env` containing only `PUBLIC_HOST=your-real-hostname`. Then run `sudo systemctl daemon-reload` and `sudo systemctl enable --now krikbuzz-health.timer`. The timer checks local TLS and dependencies and records failures in the journal. It cannot detect an unreachable VM from outside. Use an existing free external monitor if available.

Verify the public HTTPS URL and WSS from a separate network. Run `node tools/verify-deployment.mjs https://HOST --authorized --expected-revision SHA --browser` from the matching local checkout with Node 24 and browser dependencies. This runs public read-only probes, including 50 clients and replay. Check login, predictions, moderation, grounded Ask, AI commentary, push and offline recovery separately with dedicated test accounts. Monitor RAM, disk, CPU credits and AI quota. Public push requires device permission and a supported browser.

Back up PostgreSQL using `pg_dump` and store the encrypted backup off the VM. Test restoration on a separate local database. Retain the previous compatible image tags for rollback. Restart policies recover crashed containers; a single VM remains a failure point.

## End of window

The VM, disk and public IP continue consuming credit until removed. Set a calendar reminder before day 42. After a verified backup and separate authorization, delete the dedicated resource group and confirm no resources remain. Stopping the VM alone can leave disk and IP costs. No automatic deletion is configured.
