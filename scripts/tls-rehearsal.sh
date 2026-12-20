#!/usr/bin/env bash
# Fresh loopback container only. Ignore the caller's database and credentials.
set -euo pipefail
export RAZORPAY_MODE=off RAZORPAY_TEST_ENABLED=false RAZORPAY_LIVE_ENABLED=false
unset RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
cleanup(){
  if [[ -n "${pid:-}" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" || true; fi
  if [[ -n "${cid:-}" ]]; then docker rm -f "$cid" >/dev/null; fi
  rm -rf "$dir"
}
trap cleanup EXIT
openssl req -newkey rsa:2048 -nodes -x509 -days 1 -subj '/CN=localhost' \
  -addext 'subjectAltName=IP:127.0.0.1,DNS:localhost' \
  -keyout "$dir/server.key" -out "$dir/server.crt" 2>/dev/null
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
cid=$(docker run -d -p 127.0.0.1::5432 -e POSTGRES_PASSWORD -e POSTGRES_DB=canteen_test \
  -v "$dir:/certs:ro" postgres:16 bash -ec '
  for f in server.key server.crt; do
    install -o postgres -g postgres -m 600 "/certs/$f" "/tmp/$f"
  done
  exec docker-entrypoint.sh postgres -c ssl=on -c ssl_cert_file=/tmp/server.crt -c ssl_key_file=/tmp/server.key')
port=$(docker port "$cid" 5432/tcp | cut -d: -f2)
for i in {1..45}; do
  if docker exec "$cid" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
export DB_USER=postgres DB_PASSWORD="$POSTGRES_PASSWORD" JWT_SECRET="$(openssl rand -hex 32)"
export DB_URL="jdbc:postgresql://127.0.0.1:$port/canteen_test?sslmode=verify-full&sslrootcert=$dir/server.crt"
export FRONTEND_ORIGIN=https://canteen.example.test SPRING_PROFILES_ACTIVE=production
unset STAFF_EMAIL STAFF_PASSWORD ADMIN_EMAIL ADMIN_PASSWORD
SERVER_ADDRESS=127.0.0.1 SERVER_PORT=18080 java -jar backend/target/release/canteen.jar >"$dir/start.log" 2>&1 &
pid=$!
for i in {1..75}; do
  kill -0 "$pid" || { echo 'TLS boot failed'; exit 1; }
  if curl -fs --max-time 2 http://127.0.0.1:18080/actuator/health >/dev/null; then break; fi
  sleep 1
done
curl -fsS http://127.0.0.1:18080/actuator/health >/dev/null
sql(){ docker exec "$cid" psql -U postgres -d canteen_test -XAt -v ON_ERROR_STOP=1 -c "$1"; }
[[ "$(sql "select count(*)>0 and bool_and(ssl) from pg_stat_ssl join pg_stat_activity using(pid) where datname='canteen_test' and client_addr is not null")" == t ]]
[[ "$(sql 'select count(*)>0 and bool_and(success) and count(version)=count(distinct version) from flyway_schema_history')" == t ]]
echo 'TLS verified: production profile, verified PostgreSQL certificate, encrypted sessions and unique migration versions'
