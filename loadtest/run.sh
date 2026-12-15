#!/usr/bin/env bash
# Run the load test and keep everything needed for the before/after report.
#
#   ./loadtest/run.sh before                 # current single server
#   ./loadtest/run.sh after                  # once auto scaling is live
#   ./loadtest/run.sh smoke -e PROFILE=smoke # quick check; extra arguments go to k6
#
# Saves loadtest/results/<label>/: k6.txt (the terminal summary), summary.json, requests.csv.gz
# (every request, for the per-minute table) and cloudwatch.json (server, load balancer and
# database CPU for the same minutes). Needs k6 (brew install k6) and the AWS CLI; CloudWatch is
# read with AWS_PROFILE (default "bernard"). Set SKIP_CLOUDWATCH=1 to leave it out.
set -uo pipefail
LABEL="${1:?usage: loadtest/run.sh <label> [k6 args]}"; shift
cd "$(dirname "$0")/.."
OUT="loadtest/results/$LABEL"
mkdir -p "$OUT"

START=$(date -u +%Y-%m-%dT%H:%M:%SZ)
echo "$START" > "$OUT/started_at"
k6 run --no-usage-report --summary-export "$OUT/summary.json" --out "csv=$OUT/requests.csv.gz" "$@" loadtest/smartcity.js 2>&1 | tee "$OUT/k6.txt"
code=${PIPESTATUS[0]}
date -u +%Y-%m-%dT%H:%M:%SZ > "$OUT/ended_at"
echo "k6 exit code $code (99 means a pass mark was missed, which is expected when the server is pushed hard)"

if [ "${SKIP_CLOUDWATCH:-0}" != 1 ]; then
  echo "Waiting 4 minutes so CloudWatch has the last minutes of the run..."
  sleep 240
  ./loadtest/cloudwatch.sh "$START" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$OUT/cloudwatch.json" \
    && echo "CloudWatch saved to $OUT/cloudwatch.json" \
    || echo "Could not read CloudWatch (check AWS_PROFILE); the k6 results are still saved."
fi

python3 loadtest/report.py "$LABEL" > "$OUT/report.md" && echo "Report: $OUT/report.md"
