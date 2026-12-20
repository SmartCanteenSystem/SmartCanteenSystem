#!/usr/bin/env bash
# Fresh loopback container only. Ignore the caller's database and credentials.
set -euo pipefail
export RAZORPAY_MODE=off RAZORPAY_TEST_ENABLED=false RAZORPAY_LIVE_ENABLED=false
unset RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
cleanup(){
  if [[ -n "${app:-}" ]]; then docker rm -f "$app" >/dev/null || true; fi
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
ready(){
  for i in {1..90}; do
    if [[ -n "${app:-}" ]]; then
      if [[ "$(docker inspect -f '{{.State.Running}}' "$app")" != true ]]; then
        docker logs "$app" 2>&1 | grep -E 'Exception|ERROR' | cut -c1-120 | tail -8 || true
        exit 1
      fi
    else
      kill -0 "$pid" || { echo 'TLS boot failed'; exit 1; }
    fi
    if curl -fs --max-time 2 http://127.0.0.1:18080/actuator/health >/dev/null; then return; fi
    sleep 1
  done
  exit 1
}
if [[ -n "${PRODUCTION_IMAGE:-}" ]]; then
  chmod 644 "$dir/server.crt"
  export STAFF_EMAIL=staff@example.test ADMIN_EMAIL=admin@example.test
  export STAFF_PASSWORD="$(openssl rand -hex 24)" ADMIN_PASSWORD="$(openssl rand -hex 24)"
  export CUSTOMER_PASSWORD="$(openssl rand -hex 24)"
  app=$(docker run -d --network host -e SERVER_ADDRESS=127.0.0.1 -e PORT=18080 \
    -e DB_USER -e DB_PASSWORD -e JWT_SECRET -e FRONTEND_ORIGIN -e STAFF_EMAIL -e STAFF_PASSWORD \
    -e ADMIN_EMAIL -e ADMIN_PASSWORD -e DB_URL="${DB_URL%&sslrootcert=*}&sslrootcert=/app/server.crt" \
    -v "$dir/server.crt:/app/server.crt:ro" "$PRODUCTION_IMAGE")
  ready
  python3 scripts/production-check.py place
  docker restart -t 15 "$app" >/dev/null
  ready
  python3 scripts/production-check.py verify
else
  SERVER_ADDRESS=127.0.0.1 SERVER_PORT=18080 java -jar backend/target/release/canteen.jar >"$dir/start.log" 2>&1 &
  pid=$!
  ready
fi
sql(){ docker exec "$cid" psql -U postgres -d canteen_test -XAt -v ON_ERROR_STOP=1 -c "$1"; }
[[ "$(sql "select count(*)>0 and bool_and(ssl) from pg_stat_ssl join pg_stat_activity using(pid) where datname='canteen_test' and client_addr is not null")" == t ]]
[[ "$(sql 'select count(*)>0 and bool_and(success) and count(version)=count(distinct version) from flyway_schema_history')" == t ]]
echo 'TLS verified: production profile, verified PostgreSQL certificate, encrypted sessions and unique migration versions'
