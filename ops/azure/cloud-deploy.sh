#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
group=rg-krikbuzz-student
location=centralindia
command -v az >/dev/null
command -v python3 >/dev/null
[[ -f source.tar.gz && -f student-vm.json && -f ssh-public-key.txt && -f revision.txt && -f vm-bootstrap.sh ]]
subscription=$(command az account list --query "[?name=='Azure for Students' && state=='Enabled'].id" -o tsv)
[[ $subscription =~ ^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$ ]] || {
  echo 'Expected exactly one enabled Azure for Students subscription. Stopping.' >&2; exit 1;
}
az() { command az "$@" --subscription "$subscription"; }
if [[ $(az group exists --name "$group" -o tsv) != false ]]; then
  echo "Resource group $group already exists. Stopping to avoid changing existing resources." >&2; exit 1
fi
read -r -p 'Enter your computer’s public IPv4 address for SSH (without /32): ' ip
python3 - "$ip" <<'PY'
import ipaddress,sys
assert ipaddress.ip_address(sys.argv[1]).version == 4 and ipaddress.ip_address(sys.argv[1]).is_global, 'Expected public IPv4'
PY
label="krikbuzz-$(python3 -c 'import secrets; print(secrets.token_hex(5))')"
revision=$(cat revision.txt)
[[ $revision =~ ^[a-f0-9]{40}$ ]]
python3 - "$ip" "$label" <<'PY'
import json,sys
key=open('ssh-public-key.txt').read().strip()
assert key.startswith('ssh-ed25519 ')
p={'location':'centralindia','dnsLabel':sys.argv[2],'sshSourceIp':sys.argv[1],'sshPublicKey':key}
json.dump({'parameters':{k:{'value':v} for k,v in p.items()}},open('parameters.json','w'))
PY
plan=$(az vm image show --location "$location" --urn Canonical:ubuntu-24_04-lts:server:latest --query plan -o json)
[[ -z $plan || $plan == null ]] || { echo 'Image has a purchase plan. Stopping.' >&2; exit 1; }
az group create --name "$group" --location "$location" -o none
az deployment group validate --resource-group "$group" --template-file student-vm.json --parameters @parameters.json -o none
az deployment group what-if --resource-group "$group" --template-file student-vm.json --parameters @parameters.json
echo 'Review the changes above. Only the planned VM, disk, IP and network should appear.'
read -r -p 'Type DEPLOY to create the authorized resources, or anything else to stop: ' answer
[[ $answer == DEPLOY ]] || { echo 'Stopped before VM creation. The empty resource group remains.'; exit 1; }
az deployment group create --resource-group "$group" --name krikbuzz-release --template-file student-vm.json --parameters @parameters.json --mode Incremental -o none
host=$(az deployment group show --resource-group "$group" --name krikbuzz-release --query properties.outputs.publicHost.value -o tsv)
[[ $host =~ ^[a-z0-9][a-z0-9.-]*[a-z0-9]$ ]]
run_script() {
  az vm run-command invoke --resource-group "$group" --name krikbuzz-vm --command-id RunShellScript --scripts "@$1" -o json > result.json
  python3 - <<'PY'
import json
r=json.load(open('result.json'))
msg='\n'.join(v.get('message','') for v in r.get('value',[]))
if 'KRK_OK' not in msg: print(msg); raise SystemExit('VM command failed')
PY
}
printf 'set -e\ncloud-init status --wait >/dev/null\nrm -f /var/tmp/krikbuzz-source.b64 /var/tmp/krikbuzz-bootstrap.b64 /var/tmp/krikbuzz-ai.b64\necho KRK_OK\n' > vm-command.sh
run_script vm-command.sh || { echo 'VM initialization failed'; exit 1; }
transfer() {
  local file=$1 destination=$2 encoded chunk
  encoded=$(base64 -w0 "$file")
  for ((i=0; i<${#encoded}; i+=24000)); do
    chunk=${encoded:i:24000}
    printf "set -e\nprintf '%%s' '%s' >> %s\necho KRK_OK\n" "$chunk" "$destination" > vm-command.sh
    run_script vm-command.sh
  done
}
transfer source.tar.gz /var/tmp/krikbuzz-source.b64
transfer vm-bootstrap.sh /var/tmp/krikbuzz-bootstrap.b64
transfer enable-ai.sh /var/tmp/krikbuzz-ai.b64
cat > vm-command.sh <<EOF
set -e
base64 -d /var/tmp/krikbuzz-source.b64 > /var/tmp/krikbuzz-source.tar.gz
base64 -d /var/tmp/krikbuzz-bootstrap.b64 > /var/tmp/krikbuzz-bootstrap.sh
base64 -d /var/tmp/krikbuzz-ai.b64 > /usr/local/sbin/krikbuzz-enable-ai
chmod 700 /usr/local/sbin/krikbuzz-enable-ai
rm -f /var/tmp/krikbuzz-*.b64
systemd-run --unit=krikbuzz-bootstrap /bin/bash /var/tmp/krikbuzz-bootstrap.sh '$host' '$revision'
echo KRK_OK
EOF
run_script vm-command.sh
echo 'Build started on the VM. Waiting for HTTPS health.'
for attempt in $(seq 1 30); do
  sleep 60
  cat > vm-command.sh <<'EOF'
set -e
echo "STATUS=$(cat /var/lib/krikbuzz-bootstrap.status 2>/dev/null || echo starting)"
echo KRK_OK
EOF
  run_script vm-command.sh
  state=$(python3 -c 'import json,re; print(re.search(r"STATUS=(\w+)",str(json.load(open("result.json")))).group(1))')
  echo "Bootstrap status $state"
  if [[ $state == failed ]]; then echo 'Build failed. Inspect journalctl -u krikbuzz-bootstrap on the VM.' >&2; exit 1; fi
  if [[ $state == ready ]]; then
    printf 'set -e\nssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256\necho KRK_OK\n' > vm-command.sh
    run_script vm-command.sh
    python3 -c 'import json; print("\n".join(v.get("message","") for v in json.load(open("result.json"))["value"]))'
    printf '\nPublic URL https://%s\nRevision %s\n' "$host" "$revision"
    echo 'Use the local enable-ai helper with the hostname and the SHA256 fingerprint above.'
    exit 0
  fi
done
echo 'Timed out. Resources remain running. Inspect the VM bootstrap status before retrying.' >&2
exit 1
