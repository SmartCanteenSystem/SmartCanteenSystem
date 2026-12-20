#!/usr/bin/env bash
# Use a disposable PostgreSQL database. Starts the built API twice.
set -euo pipefail
export RAZORPAY_MODE=off RAZORPAY_TEST_ENABLED=false RAZORPAY_LIVE_ENABLED=false
unset RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET
cd "$(dirname "$0")/.."
: "${DB_URL:?Set DB_URL to a disposable test database}"
: "${DB_PASSWORD:?Set DB_PASSWORD}"
[[ "${SMOKE_TEST_DB:-}" == yes ]] || { echo "Set SMOKE_TEST_DB=yes for a disposable database"; exit 1; }
export SPRING_PROFILES_ACTIVE=demo FRONTEND_ORIGIN=http://127.0.0.1:5173
export STAFF_EMAIL="staff-$(openssl rand -hex 8)@example.test" STAFF_PASSWORD="$(openssl rand -hex 24)"
export ADMIN_EMAIL="smoke-$(openssl rand -hex 8)@example.test"
export ADMIN_PASSWORD="$(openssl rand -hex 24)" JWT_SECRET="$(openssl rand -hex 32)"
if [[ "${GITHUB_ACTIONS:-}" == true || "${REHEARSE_DB:-}" == yes ]]; then
  [[ "$DB_URL" == jdbc:postgresql://localhost:5432/canteen_test ]] || exit 1
  bash scripts/package.sh -DskipTests
  if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
    (cd frontend && npx playwright install --with-deps firefox)
  fi
  artifact=backend/target/release/canteen.jar
else
  artifacts=(backend/target/canteen-*.jar)
  artifact=${artifacts[0]}
fi
logs=$(mktemp -d)
cleanup(){
  if [[ -n "${web:-}" ]]; then kill "$web" 2>/dev/null || true; fi
  if [[ -n "${api:-}" ]]; then kill "$api" 2>/dev/null || true; fi
  rm -rf "$logs"
}
trap cleanup EXIT
ready(){
  for attempt in {1..90}; do
    kill -0 "$1" 2>/dev/null || break
    if curl --max-time 2 -fs "$2" >/dev/null; then return; fi
    sleep 1
  done
  echo "Could not start $2"
  tail -35 "$3"
  exit 1
}
start_api(){
  java -jar "$artifact" >"$logs/api" 2>&1 &
  api=$!
  ready "$api" http://127.0.0.1:8080/actuator/health "$logs/api"
}
start_api
kill "$api"
wait "$api" || true
unset api
start_api
grep -q 'No migration necessary' "$logs/api" || { echo 'Expected an unchanged Flyway history'; exit 1; }
echo 'Flyway restart passed'
(cd frontend && exec node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort) >"$logs/web" 2>&1 &
web=$!
ready "$web" http://127.0.0.1:5173 "$logs/web"
node frontend/e2e/submission.mjs

# Keep the existing browser fixture independent from the extra order.
if [[ "${GITHUB_ACTIONS:-}" == true || "${REHEARSE_DB:-}" == yes ]]; then
  [[ "$DB_URL" == jdbc:postgresql://localhost:5432/canteen_test ]] || exit 1
  status=$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -H 'X-Razorpay-Signature: fixture' -H 'x-razorpay-event-id: rehearsal' \
    --data '{}' http://127.0.0.1:8080/api/payments/webhook)
  [[ "$status" == 503 ]] || { echo "Unexpected disabled webhook response $status"; exit 1; }
  node frontend/e2e/release.mjs
  export REHEARSAL_EMAIL="restart-$(openssl rand -hex 8)@example.test"
  export REHEARSAL_PASSWORD="$(openssl rand -hex 24)"
  python3 scripts/restart.py seed "$logs/state"
  kill "$api"
  wait "$api" || true
  unset api
  start_api
  python3 scripts/restart.py verify "$logs/state"
  bash scripts/restore.sh
  bash scripts/tls-rehearsal.sh
  kill "$api"
  wait "$api" || true
  unset api
  { openssl rand -hex 24; openssl rand -hex 24; } | bash scripts/evaluator.sh --check
fi
