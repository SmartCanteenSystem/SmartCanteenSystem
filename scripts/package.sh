#!/usr/bin/env bash
# Build only the API-backed client. Never bundle the browser demo.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd frontend && npm ci && npm run build)
(cd backend && sh mvnw -B clean package -Pbundle "$@")
artifacts=(backend/target/canteen-*.jar)
[[ ${#artifacts[@]} == 1 && -s "${artifacts[0]}" ]]
jar tf "${artifacts[0]}" | grep -Fx 'BOOT-INF/classes/static/index.html'
mkdir -p backend/target/release
cp "${artifacts[0]}" backend/target/release/canteen.jar
(cd backend/target/release && sha256sum canteen.jar > SHA256SUMS && sha256sum -c SHA256SUMS)
python3 scripts/check-release.py backend/target/release/canteen.jar
