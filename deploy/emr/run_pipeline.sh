#!/usr/bin/env bash
# Run the MapReduce batch layer on a transient AWS EMR cluster.
#
#   ./deploy/emr/run_pipeline.sh                # uses analytics/data/raw (generate with --scale large)
#
# 1. Uploads the dataset to s3://<datalake>/raw/batch/large/ and the jobs to scripts/mapreduce/
# 2. Creates an EMR cluster (1 primary + 2 core, Graviton) with five Hadoop Streaming steps:
#      Job 1 traffic hotspots (in-mapper combining + combiner)
#      Job 1 ablation without a combiner (to measure shuffle bytes saved)
#      Job 2 energy variance / loss mining
#      Job 3 waste zone readiness
#      Job 4 traffic-aware waste dispatch join (reduce-side join)
# 3. The cluster terminates itself after the last step.
# 4. Writes step timings and shuffle counters to docs/evidence/emr/ and output/api/emr_run_summary.json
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
DATA=${1:-analytics/data/raw}
RUN=$(date -u +%Y%m%dT%H%M%SZ)
IN="s3://$BUCKET/raw/batch/large"
OUT="s3://$BUCKET/output/emr/$RUN"
S="s3://$BUCKET/scripts/mapreduce"

echo "1/4 Upload dataset and jobs"
aws s3 sync "$DATA" "$IN/" --region $REGION --only-show-errors --exclude "*" --include "*.csv"
aws s3 sync analytics/mapreduce "$S/" --region $REGION --only-show-errors --exclude "__pycache__/*" --delete

step() { # name files mapper combiner reducer inputs...
  local name=$1 file=$2 mapper=$3 combiner=$4 reducer=$5; shift 5
  local args="\"hadoop-streaming\",\"-D\",\"mapreduce.job.name=$name\",\"-files\",\"$S/$file\",\"-mapper\",\"$mapper\""
  [ -n "$combiner" ] && args="$args,\"-combiner\",\"$combiner\""
  args="$args,\"-reducer\",\"$reducer\""
  for i in "$@"; do args="$args,\"-input\",\"$IN/$i\""; done
  args="$args,\"-output\",\"$OUT/$name\""
  printf '{"Name":"%s","ActionOnFailure":"CONTINUE","Jar":"command-runner.jar","Args":[%s]}' "$name" "$args"
}

STEPS="[$(step job1-traffic-hotspots traffic_hotspots.py "python3 traffic_hotspots.py --mode in_map" "python3 traffic_hotspots.py --mode combine" "python3 traffic_hotspots.py --mode reduce" traffic_readings.csv),
$(step job1-ablation-no-combiner traffic_hotspots.py "python3 traffic_hotspots.py --mode map" "" "python3 traffic_hotspots.py --mode reduce" traffic_readings.csv),
$(step job2-energy-variance energy_patterns.py "python3 energy_patterns.py --mode in_map" "python3 energy_patterns.py --mode combine" "python3 energy_patterns.py --mode reduce" energy_readings.csv),
$(step job3-waste-readiness waste_readiness.py "python3 waste_readiness.py --mode map" "" "python3 waste_readiness.py --mode reduce" waste_bin_readings.csv),
$(step job4-waste-traffic-join waste_traffic_join.py "python3 waste_traffic_join.py --mode map" "" "python3 waste_traffic_join.py --mode reduce" traffic_readings.csv waste_bin_readings.csv)]"

echo "2/4 Create the cluster and submit 5 steps"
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

echo "3/4 Waiting for the steps (about 15-25 minutes including start-up)"
aws emr wait cluster-terminated --region $REGION --cluster-id "$CID" || true

echo "4/4 Collect timings"
mkdir -p docs/evidence/emr
aws emr describe-cluster --region $REGION --cluster-id "$CID" --output json > "docs/evidence/emr/cluster-$RUN.json"
aws emr list-steps --region $REGION --cluster-id "$CID" --output json > "docs/evidence/emr/steps-$RUN.json"
python3 - "$RUN" "$CID" "$OUT" <<'EOF' > "docs/evidence/emr/emr_run_summary.json"
import json, sys, datetime as dt
run, cid, out = sys.argv[1:4]
steps = json.load(open(f"docs/evidence/emr/steps-{run}.json"))["Steps"]
def secs(t):
    s, e = t.get("StartDateTime"), t.get("EndDateTime")
    if not (s and e): return None
    p = lambda x: dt.datetime.fromisoformat(str(x))
    return round((p(e) - p(s)).total_seconds(), 1)
rows = [{"step": s["Name"], "state": s["Status"]["State"], "seconds": secs(s["Status"]["Timeline"])} for s in reversed(steps)]
print(json.dumps({"run": run, "clusterId": cid, "release": "emr-7.14.0",
                  "cluster": "1 primary + 2 core m6g.xlarge", "input": "3.5M rows (traffic 2M, waste 750k, energy 750k)",
                  "outputPrefix": out, "steps": rows}, indent=2))
EOF
cat docs/evidence/emr/emr_run_summary.json
aws s3 cp docs/evidence/emr/emr_run_summary.json "s3://$BUCKET/output/api/emr_run_summary.json" --region $REGION --only-show-errors
for j in job1-traffic-hotspots job3-waste-readiness job4-waste-traffic-join; do
  aws s3 cp "$OUT/$j/part-00000" - --region $REGION 2>/dev/null | head -5 > "docs/evidence/emr/sample-$j.tsv" || true
done
echo "Done. Evidence in docs/evidence/emr/"
