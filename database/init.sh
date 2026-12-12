#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set=app_password="$DB_PASSWORD" <<'SQL'
create role buddy login password :'app_password' nosuperuser nocreatedb nocreaterole;
revoke create on schema public from public;
grant usage,create on schema public to buddy;
SQL