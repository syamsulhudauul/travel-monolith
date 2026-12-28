#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
JAVA25_HOME="/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home"

if [ -d "$JAVA25_HOME" ]; then
  export JAVA_HOME="$JAVA25_HOME"
  export PATH="$JAVA_HOME/bin:$PATH"
fi

RESULTS=()
FAILED=0

run_check() {
  local name="$1"
  local dir="$2"
  local cmd="$3"

  echo "=== Verifying: $name ==="
  if (cd "$dir" && eval "$cmd"); then
    RESULTS+=("PASS | $name")
  else
    RESULTS+=("FAIL | $name")
    FAILED=1
  fi
}

if [ -f "$ROOT_DIR/backend/mvnw" ]; then
  run_check "Backend (Java 25 / Maven)" "$ROOT_DIR/backend" "./mvnw test"
else
  RESULTS+=("SKIP | Backend (backend/mvnw not found)")
fi

if [ -f "$ROOT_DIR/services/notification-worker/go.mod" ]; then
  run_check "Go Notification Worker" "$ROOT_DIR/services/notification-worker" "go test -race ./... && go build ./..."
else
  RESULTS+=("SKIP | Go Notification Worker (not present)")
fi

if [ -f "$ROOT_DIR/apps/web/package.json" ]; then
  run_check "Frontend (Next.js)" "$ROOT_DIR/apps/web" "pnpm exec tsc --noEmit && pnpm test && pnpm build"
else
  RESULTS+=("SKIP | Frontend (apps/web/package.json not present)")
fi

echo ""
echo "================ VERIFICATION SUMMARY ================"
for row in "${RESULTS[@]}"; do
  echo "  $row"
done
echo "======================================================"

exit "$FAILED"
