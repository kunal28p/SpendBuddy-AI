#!/usr/bin/env bash
set -euo pipefail
: "${AGE_IDENTITY:?Set private identity file}"
target="restore_$(date -u +%Y%m%d%H%M%S)"
docker compose exec -T db createdb -U postgres -O buddy "$target"
age -d -i "$AGE_IDENTITY" "$1" | docker compose exec -T db pg_restore --exit-on-error -1 -U postgres --role=buddy --no-owner --no-acl -d "$target"
docker compose exec -T db psql -U postgres -d "$target" -c 'select gid from balances group by gid having sum(balance)<>0;'