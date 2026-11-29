#!/bin/sh
# Run one acceptance case several times, each in its own runs folder, so the results show their spread.
# Usage: sh acceptance/repeat.sh <codex|cc|semgrep> <case> [<runs>=3]
# Runs go to $AUDIT_RUNS/repeat-<n>/<tool>/ (default: ../audit-runs). Score each report, record each run in a
# runs.json and aggregate them with summarize.js, as acceptance/methodology.md describes.
set -eu
TOOL=${1:?codex, cc or semgrep}; CASE=${2:?case}; N=${3:-3}
SRC=$(cd "$(dirname "$0")/.." && pwd)
RUNS=${AUDIT_RUNS:-$SRC/../audit-runs}
FAILED=0
i=1
while [ "$i" -le "$N" ]; do
  AUDIT_RUNS="$RUNS/repeat-$i" sh "$SRC/acceptance/run.sh" "$TOOL" "$CASE" || FAILED=1
  i=$((i + 1))
done
exit "$FAILED"
