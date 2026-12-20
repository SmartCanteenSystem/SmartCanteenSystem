#!/usr/bin/env bash
# Run after the restart exercise, with a disposable local PostgreSQL instance.
set -euo pipefail
[[ "${SMOKE_TEST_DB:-}" == yes && "$DB_URL" == jdbc:postgresql://localhost:5432/canteen_test ]] || exit 1
export PGHOST=127.0.0.1 PGPORT=5432 PGUSER="${DB_USER:-canteen}" PGPASSWORD="$DB_PASSWORD"
export PGCONNECT_TIMEOUT=8 PGDATABASE=canteen_test
unset PGSERVICE PGHOSTADDR
if [[ -d /usr/lib/postgresql ]]; then
  pgdir=$(find /usr/lib/postgresql -name pg_dump -type f | sort -V | tail -1)
  if [[ -n "$pgdir" ]]; then export PATH="$(dirname "$pgdir"):$PATH"; fi
fi
scratch="rehearsal_$(openssl rand -hex 8)"
createdb "$scratch"
trap 'dropdb --if-exists "$scratch"' EXIT
# Stream directly. Newer clients emit this setting for servers >=17.
pg_dump --no-owner --no-privileges | sed '/^SET transaction_timeout = 0;$/d' | psql -Xq -v ON_ERROR_STOP=1 -d "$scratch" >/dev/null
snapshot() {
  psql -XAt -v ON_ERROR_STOP=1 -d "$1" <<'SQL'
select version,checksum,success from flyway_schema_history order by installed_rank;
select count(*) from users;
select count(*) from menu_items;
select id,total,status,payment_status from orders order by id;
select order_id,quantity,unit_price from order_items order by id;
select id,order_id,status,amount_paise from payments order by id;
select id,order_id,status,amount_paise from refunds order by id;
select count(*),max(id) from audit_logs;
SQL
}
before=$(snapshot canteen_test)
after=$(snapshot "$scratch")
[[ -n "$before" && "$before" == "$after" ]] || { echo "Restore mismatch"; exit 1; }
echo 'Restore verified: Flyway checksums, catalog, orders, payments, refunds and audit counts'
psql -X -v ON_ERROR_STOP=1 -d "$scratch" -f scripts/fixture.sql
