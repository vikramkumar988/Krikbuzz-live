#!/bin/sh
set -eu
: "${REDIS_PASSWORD:?REDIS_PASSWORD is required}"
exec docker-entrypoint.sh redis-server --bind 0.0.0.0 --protected-mode yes \
  --requirepass "$REDIS_PASSWORD" --dir /data --appendonly yes --appendfsync everysec \
  --maxmemory 128mb --maxmemory-policy noeviction
