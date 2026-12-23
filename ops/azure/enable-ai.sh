#!/usr/bin/env bash
set -euo pipefail
umask 077
IFS= read -r key
[[ $key =~ ^gsk_[A-Za-z0-9]+$ ]] || { echo 'Invalid Groq key format' >&2; exit 1; }
cd /opt/krikbuzz
tmp=$(mktemp .env.zero.local.XXXXXX)
trap 'rm -f "$tmp"' EXIT
grep -vE '^(AI_ENABLED|GROQ_FREE_PLAN_CONFIRMED|GROQ_API_KEY)=' .env.zero.local > "$tmp"
printf 'AI_ENABLED=1\nGROQ_FREE_PLAN_CONFIRMED=1\nGROQ_API_KEY=%s\n' "$key" >> "$tmp"
unset key
mv "$tmp" .env.zero.local
docker compose --env-file .env.zero.local -f compose.zero.yaml up -d --no-build --pull never
echo 'AI configuration applied.'
