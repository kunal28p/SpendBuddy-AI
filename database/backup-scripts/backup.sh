#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${AGE_RECIPIENT:?Set a public age recipient}"
docker compose exec -T db pg_dump -U postgres -d spendbuddy -Fc --no-owner --exclude-table-data=spring_session --exclude-table-data=spring_session_attributes --exclude-table-data=tokens | age -r "$AGE_RECIPIENT" -o "spendbuddy-$(date -u +%Y%m%dT%H%M%SZ).dump.age"