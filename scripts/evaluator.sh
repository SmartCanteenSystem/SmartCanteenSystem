#!/usr/bin/env bash
# Local academic demo. All rows live in a new disposable container.
set -euo pipefail
export RAZORPAY_MODE=off RAZORPAY_TEST_ENABLED=false RAZORPAY_LIVE_ENABLED=false
unset RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET
cd "$(dirname "$0")/.."
(cd backend/target/release && sha256sum -c SHA256SUMS)
export ADMIN_EMAIL=admin@example.test STAFF_EMAIL=staff@example.test
for role in ADMIN STAFF; do
  read -rsp "Temporary $role password (12 to 72 ASCII characters): " value
  echo
  [[ "$value" =~ ^[[:graph:]]{12,72}$ ]] || exit 1
  if [[ "$role" == STAFF && "$value" == "$ADMIN_PASSWORD" ]]; then
    echo 'Choose distinct passwords'
    exit 1
  fi
  export "${role}_PASSWORD=$value"
done
unset value
export POSTGRES_PASSWORD="$(openssl rand -hex 32)"
cid=$(docker run --rm -d -p 127.0.0.1::5432 -e POSTGRES_PASSWORD \
  -e POSTGRES_USER=canteen -e POSTGRES_DB=evaluator postgres:16)
cleanup(){
  if [[ -n "${pid:-}" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" || true; fi
  docker rm -f "$cid" >/dev/null 2>&1 || true
}
trap cleanup EXIT
port=$(docker port "$cid" 5432/tcp | cut -d: -f2)
for i in {1..45}; do
  if docker exec "$cid" pg_isready -h 127.0.0.1 -U canteen -d evaluator >/dev/null; then break; fi
  sleep 1
done
docker exec "$cid" pg_isready -h 127.0.0.1 -U canteen -d evaluator
export DB_USER=canteen DB_PASSWORD="$POSTGRES_PASSWORD" JWT_SECRET="$(openssl rand -hex 32)"
export DB_URL="jdbc:postgresql://127.0.0.1:$port/evaluator"
export FRONTEND_ORIGIN=http://127.0.0.1:8080 SERVER_ADDRESS=127.0.0.1 SERVER_PORT=8080
export SPRING_PROFILES_ACTIVE=demo
echo "After startup open $FRONTEND_ORIGIN. Stop with Ctrl+C to discard this demo."
if [[ "${1:-}" == --check ]]; then
  java -jar backend/target/release/canteen.jar >/dev/null &
  pid=$!
  for i in {1..90}; do
    kill -0 "$pid"
    if curl -fs --max-time 2 "$FRONTEND_ORIGIN/actuator/health" >/dev/null &&
       docker exec "$cid" psql -U canteen -d evaluator -XAt -c "select count(distinct role) from users where role in ('STAFF','ADMIN')" | grep -qx 2; then break; fi
    sleep 1
  done
  curl -fsS "$FRONTEND_ORIGIN/actuator/health" >/dev/null
  docker exec "$cid" psql -U canteen -d evaluator -XAt -v ON_ERROR_STOP=1 \
    -c "select count(*) from menu_items" | grep -x 40
  docker exec "$cid" psql -U canteen -d evaluator -XAt -v ON_ERROR_STOP=1 \
    -c "select count(distinct role) from users where role in ('STAFF','ADMIN')" | grep -x 2
  echo 'Evaluator verified: isolated database, 40 dishes and both operator roles'
else
  java -jar backend/target/release/canteen.jar
fi
