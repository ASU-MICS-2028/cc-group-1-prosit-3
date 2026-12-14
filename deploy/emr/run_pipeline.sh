#!/usr/bin/env bash
# Run the MapReduce batch layer on a transient AWS EMR cluster.
#
#   ./deploy/emr/run_pipeline.sh                      # generated CSVs in analytics/data/raw (generate with --scale large)
#   ./deploy/emr/run_pipeline.sh --source telemetry   # the live readings Firehose stored in s3://<datalake>/raw/telemetry/
#
# Costs money: a cluster of 3 m6g.xlarge runs for about 15 to 25 minutes, then stops itself.
#
# 1. CSV source: uploads the dataset to s3://<datalake>/raw/batch/large/. Telemetry source: reads
#    raw/telemetry/ in place (gzip JSON lines, one reading each; telemetry_json.py turns them into rows).
#    Either way the jobs go to scripts/mapreduce/
# 2. Creates an EMR cluster (1 primary + 2 core, Graviton) with five Hadoop Streaming steps:
#      Job 1 traffic hotspots (in-mapper combining + combiner)
#      Job 1 ablation without a combiner (to measure shuffle bytes saved)
#      Job 2 energy variance / loss mining
#      Job 3 waste zone readiness
#      Job 4 traffic-aware waste dispatch join (reduce-side join)
# 3. The cluster terminates itself after the last step.
# 4. Writes step timings to docs/evidence/emr/ and output/api/emr_run_summary.json
# 5. Turns the job outputs into output/api/smartcity_mapreduce_outputs.json, which the API serves
#    (the next deploy copies output/api/ to the servers).
set -euo pipefail
cd "$(dirname "$0")/../.."

export AWS_PROFILE="${AWS_PROFILE:-agroconnect}"
REGION=af-south-1
TF=deploy/terraform
BUCKET=$(terraform -chdir=$TF output -raw datalake_bucket)
EMR=$(terraform -chdir=$TF output -json emr)
SERVICE_ROLE=$(jq -r .service_role <<<"$EMR")
PROFILE=$(jq -r .instance_profile <<<"$EMR")
SUBNET=$(jq -r .subnet_id <<<"$EMR")
LOGS=$(jq -r .log_uri <<<"$EMR")
SOURCE=csv
DATA=analytics/data/raw
while [ $# -gt 0 ]; do
  case "$1" in
    --source) SOURCE=$2; shift 2 ;;
    *) DATA=$1; shift ;;
  esac
done
RUN=$(date -u +%Y%m%dT%H%M%SZ)
if [ "$SOURCE" = telemetry ]; then
  IN="s3://$BUCKET/raw/telemetry"
  TRAFFIC=""; WASTE=""; ENERGY=""   # every job reads all of raw/telemetry/ and keeps its own domain
  INPUT_NOTE="Live sensor readings Firehose stored in S3 up to $RUN"
else
  IN="s3://$BUCKET/raw/batch/large"
  TRAFFIC=traffic_readings.csv; WASTE=waste_bin_readings.csv; ENERGY=energy_readings.csv
  INPUT_NOTE="Generated dataset (traffic, waste and energy CSVs)"
fi
OUT="s3://$BUCKET/output/emr/$RUN"
S="s3://$BUCKET/scripts/mapreduce"

echo "1/5 Upload dataset and jobs"
if [ "$SOURCE" = telemetry ]; then
  N=$(aws s3 ls "$IN/" --recursive --region $REGION | wc -l)
  [ "$N" -gt 0 ] || { echo "No files under $IN/ yet"; exit 1; }
  echo "  reading $N telemetry files in place"
else
  aws s3 sync "$DATA" "$IN/" --region $REGION --only-show-errors --exclude "*" --include "*.csv"
fi
aws s3 sync analytics/mapreduce "$S/" --region $REGION --only-show-errors --exclude "__pycache__/*" --delete

step() { # name files mapper combiner reducer inputs...
  local name=$1 file=$2 mapper=$3 combiner=$4 reducer=$5; shift 5
  local args="\"hadoop-streaming\",\"-D\",\"mapreduce.job.name=$name\",\"-D\",\"mapreduce.input.fileinputformat.input.dir.recursive=true\",\"-files\",\"$S/$file,$S/telemetry_json.py\",\"-mapper\",\"$mapper\""
  [ -n "$combiner" ] && args="$args,\"-combiner\",\"$combiner\""
  args="$args,\"-reducer\",\"$reducer\""
  for i in "$@"; do args="$args,\"-input\",\"$IN${i:+/$i}\""; done
  args="$args,\"-output\",\"$OUT/$name\""
  printf '{"Name":"%s","ActionOnFailure":"CONTINUE","Jar":"command-runner.jar","Args":[%s]}' "$name" "$args"
}

if [ "$SOURCE" = telemetry ]; then JOIN_INPUTS=; else JOIN_INPUTS="$TRAFFIC $WASTE"; fi
STEPS="[$(step job1-traffic-hotspots traffic_hotspots.py "python3 traffic_hotspots.py --mode in_map" "python3 traffic_hotspots.py --mode combine" "python3 traffic_hotspots.py --mode reduce" "$TRAFFIC"),
$(step job1-ablation-no-combiner traffic_hotspots.py "python3 traffic_hotspots.py --mode map" "" "python3 traffic_hotspots.py --mode reduce" "$TRAFFIC"),
$(step job2-energy-variance energy_patterns.py "python3 energy_patterns.py --mode in_map" "python3 energy_patterns.py --mode combine" "python3 energy_patterns.py --mode reduce" "$ENERGY"),
$(step job3-waste-readiness waste_readiness.py "python3 waste_readiness.py --mode map" "" "python3 waste_readiness.py --mode reduce" "$WASTE"),
$(step job4-waste-traffic-join waste_traffic_join.py "python3 waste_traffic_join.py --mode map" "" "python3 waste_traffic_join.py --mode reduce" ${JOIN_INPUTS:-""})]"

echo "2/5 Create the cluster and submit 5 steps"
CID=$(aws emr create-cluster --region $REGION \
  --name "smartcity-accra-mapreduce-$RUN" \
  --release-label emr-7.14.0 \
  --applications Name=Hadoop \
  --instance-groups InstanceGroupType=MASTER,InstanceCount=1,InstanceType=m6g.xlarge \
                    InstanceGroupType=CORE,InstanceCount=2,InstanceType=m6g.xlarge \
  --service-role "$SERVICE_ROLE" \
  --ec2-attributes "InstanceProfile=$PROFILE,SubnetId=$SUBNET" \
  --log-uri "$LOGS" \
  --steps "$STEPS" \
  --auto-terminate \
  --tags Project=smartcity-accra Team=Godabeg ManagedBy=script \
  --query ClusterId --output text)
echo "cluster $CID"

echo "3/5 Waiting for the steps (about 15-25 minutes including start-up)"
aws emr wait cluster-terminated --region $REGION --cluster-id "$CID" || true

echo "4/5 Collect timings"
mkdir -p docs/evidence/emr
# Cluster description is not saved: its security group IDs trip the secret scanner.
aws emr list-steps --region $REGION --cluster-id "$CID" --output json > "docs/evidence/emr/steps-$RUN.json"
python3 - "$RUN" "$CID" "$OUT" "$INPUT_NOTE" <<'EOF' > "docs/evidence/emr/emr_run_summary.json"
import json, sys, datetime as dt
run, cid, out, note = sys.argv[1:5]
steps = json.load(open(f"docs/evidence/emr/steps-{run}.json"))["Steps"]
def secs(t):
    s, e = t.get("StartDateTime"), t.get("EndDateTime")
    if not (s and e): return None
    p = lambda x: dt.datetime.fromisoformat(str(x))
    return round((p(e) - p(s)).total_seconds(), 1)
rows = [{"step": s["Name"], "state": s["Status"]["State"], "seconds": secs(s["Status"]["Timeline"])} for s in reversed(steps)]
print(json.dumps({"run": run, "clusterId": cid, "release": "emr-7.14.0",
                  "cluster": "1 primary + 2 core m6g.xlarge", "input": note,
                  "outputPrefix": out, "steps": rows}, indent=2))
EOF
cat docs/evidence/emr/emr_run_summary.json
aws s3 cp docs/evidence/emr/emr_run_summary.json "s3://$BUCKET/output/api/emr_run_summary.json" --region $REGION --only-show-errors
for j in job1-traffic-hotspots job3-waste-readiness job4-waste-traffic-join; do
  aws s3 cp "$OUT/$j/part-00000" - --region $REGION 2>/dev/null | head -5 > "docs/evidence/emr/sample-$j.tsv" || true
done
echo "5/5 Results for the API"
TMP=$(mktemp -d)
aws s3 cp "$OUT/" "$TMP/" --recursive --region $REGION --only-show-errors --exclude "*" --include "job[1-4]-[a-z]*/part-*"
python3 analytics/mapreduce/emr_to_api.py --in-dir "$TMP" --out-file "$TMP/smartcity_mapreduce_outputs.json" --input "$INPUT_NOTE"
aws s3 cp "$TMP/smartcity_mapreduce_outputs.json" "s3://$BUCKET/output/api/smartcity_mapreduce_outputs.json" --region $REGION --only-show-errors
echo "Done. Evidence in docs/evidence/emr/. The API serves the new results after the next deploy."
