#!/usr/bin/env bash
set -euo pipefail

# Capture a 30-second Java Flight Recorder profile + heap/class diagnostics
# from the running TabiTravel backend JVM via jcmd.

OUT_DIR="${1:-./jfr-artifacts}"
DURATION="${JFR_DURATION:-30s}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "${OUT_DIR}"

if [[ -n "${JVM_PID:-}" ]]; then
  PID="${JVM_PID}"
else
  PID="$(jcmd | awk '/travel|tabitravel|Application|jar/ && !/jcmd/ {print $1; exit}')"
fi

if [[ -z "${PID}" ]]; then
  echo "ERROR: Could not locate TabiTravel JVM PID. Set JVM_PID=<pid> and retry." >&2
  jcmd >&2 || true
  exit 1
fi

JFR_FILE="${OUT_DIR}/tabitravel-${TIMESTAMP}.jfr"
DIAG_FILE="${OUT_DIR}/tabitravel-${TIMESTAMP}-diag.txt"

echo "Profiling JVM PID=${PID} for ${DURATION} -> ${JFR_FILE}"

{
  echo "=== VM.uptime ==="
  jcmd "${PID}" VM.uptime
  echo ""
  echo "=== GC.heap_info ==="
  jcmd "${PID}" GC.heap_info
  echo ""
  echo "=== Top 40 GC.class_histogram ==="
  jcmd "${PID}" GC.class_histogram | head -n 45
} > "${DIAG_FILE}"

jcmd "${PID}" JFR.start name=TabiTravelProfile settings=profile duration="${DURATION}" filename="${JFR_FILE}"

echo "Waiting ${DURATION} for JFR recording to flush..."
sleep 32

echo "Done:"
echo "  JFR recording : ${JFR_FILE}"
echo "  JVM diagnostics: ${DIAG_FILE}"
