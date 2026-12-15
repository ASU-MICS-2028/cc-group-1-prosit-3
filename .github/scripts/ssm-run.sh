#!/usr/bin/env bash
# Run a shell command on an environment's servers through SSM Run Command and wait for it.
#
#   .github/scripts/ssm-run.sh <production|staging> <timeout seconds> <comment> <command>
#
# Staging, and production before auto scaling: the original server (APP_INSTANCE_ID).
# Production once PRODUCTION_ASG is set: every server tagged SmartCityEnv=production, one at a
# time, stopping at the first failure so a bad release never reaches the rest of the group.
#
# Needs AWS credentials and AWS_REGION, APP_INSTANCE_ID and, for auto scaling, PRODUCTION_ASG.
set -euo pipefail
TARGET="$1"; TIMEOUT="$2"; COMMENT="$3"; CMD="$4"

params=$(jq -nc --arg c "$CMD" '{commands: [$c]}')
if [ "$TARGET" = production ] && [ -n "${PRODUCTION_ASG:-}" ]; then
  where=(--targets "Key=tag:SmartCityEnv,Values=production" --max-concurrency 1 --max-errors 0)
  echo "Running on every production server in $PRODUCTION_ASG, one at a time"
else
  where=(--instance-ids "$APP_INSTANCE_ID")
fi

id=$(aws ssm send-command "${where[@]}" \
  --document-name AWS-RunShellScript \
  --comment "$COMMENT" \
  --parameters "$params" \
  --timeout-seconds "$TIMEOUT" \
  --query Command.CommandId --output text)
echo "SSM command $id"

status=Pending
if [ "${#where[@]}" -eq 2 ]; then
  # One server: the same calls the deploy role has always been allowed.
  for _ in $(seq 1 $(( TIMEOUT / 5 + 60 ))); do
    status=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$APP_INSTANCE_ID" \
      --query Status --output text 2>/dev/null || echo Pending)
    case "$status" in Success|Failed|Cancelled|TimedOut) break;; esac
    sleep 5
  done
  aws ssm get-command-invocation --command-id "$id" --instance-id "$APP_INSTANCE_ID" \
    --query '[StandardOutputContent,StandardErrorContent]' --output text || true
  [ "$status" = Success ] || { echo "::error::finished with status $status"; exit 1; }
  echo "Done on $APP_INSTANCE_ID."
  exit 0
fi

# Every production server (needs ssm:ListCommands, added in github.tf with auto scaling).
for _ in $(seq 1 $(( TIMEOUT / 5 + 60 ))); do
  status=$(aws ssm list-commands --command-id "$id" --query 'Commands[0].Status' --output text 2>/dev/null || echo Pending)
  case "$status" in Success|Failed|Cancelled|TimedOut|Cancelling) break;; esac
  sleep 5
done

count=$(aws ssm list-commands --command-id "$id" --query 'Commands[0].TargetCount' --output text)
aws ssm list-command-invocations --command-id "$id" --details \
  --query 'CommandInvocations[].[InstanceId,Status,CommandPlugins[0].Output]' --output text || true

if [ "$count" = 0 ]; then
  echo "::error::no server matched; is the production Auto Scaling group running?"
  exit 1
fi
[ "$status" = Success ] || { echo "::error::finished with status $status on $count server(s)"; exit 1; }
echo "Done on $count server(s)."
