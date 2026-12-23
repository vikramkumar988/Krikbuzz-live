#!/usr/bin/env bash
set -euo pipefail
host=${1:?hostname required}
revision=${2:?revision required}
[[ $host =~ ^[a-z0-9][a-z0-9.-]*[a-z0-9]$ && $revision =~ ^[a-f0-9]{40}$ ]]
umask 077
status=/var/lib/krikbuzz-bootstrap.status
trap 'echo failed > "$status"' ERR
echo running > "$status"
cloud-init status --wait >/dev/null
command -v docker >/dev/null
install -d -m 700 /opt/krikbuzz
tar -xzf /var/tmp/krikbuzz-source.tar.gz -C /opt/krikbuzz
cd /opt/krikbuzz
docker pull node:24-alpine
vapid=$(docker run --rm node:24-alpine node -e 'const c=require("crypto").createECDH("prime256v1");c.generateKeys();const k=c.getPrivateKey();console.log(c.getPublicKey().toString("base64url"));console.log(Buffer.concat([Buffer.alloc(32-k.length),k]).toString("base64url"))')
public=$(printf '%s\n' "$vapid" | head -n 1)
private=$(printf '%s\n' "$vapid" | tail -n 1)
cat > .env.zero.local <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 32)
REDIS_PASSWORD=$(openssl rand -hex 32)
VAPID_PUBLIC_KEY=$public
VAPID_PRIVATE_KEY=$private
VAPID_SUBJECT=https://$host
PUBLIC_HOST=$host
APP_REVISION=$revision
AI_ENABLED=0
GROQ_FREE_PLAN_CONFIRMED=0
GROQ_API_KEY=
EOF
docker compose --env-file .env.zero.local -f compose.zero.yaml build web-a
docker compose --env-file .env.zero.local -f compose.zero.yaml build frontend
docker pull postgres:18-alpine
docker pull redis:8-alpine
docker pull caddy:2-alpine
docker compose --env-file .env.zero.local -f compose.zero.yaml config --quiet
docker compose --env-file .env.zero.local -f compose.zero.yaml up -d --no-build --pull never
install -m 755 ops/azure/krikbuzz-health /usr/local/bin/krikbuzz-health
install -m 644 ops/azure/krikbuzz-health.service ops/azure/krikbuzz-health.timer /etc/systemd/system/
install -d -m 700 /etc/krikbuzz
printf 'PUBLIC_HOST=%s\n' "$host" > /etc/krikbuzz/health.env
systemctl daemon-reload
systemctl enable --now krikbuzz-health.timer
for attempt in $(seq 1 60); do
  if PUBLIC_HOST=$host /usr/local/bin/krikbuzz-health 2>/dev/null; then
    echo ready > "$status"; exit 0
  fi
  sleep 10
done
echo 'HTTPS health check did not become ready' >&2
echo failed > "$status"
exit 1
