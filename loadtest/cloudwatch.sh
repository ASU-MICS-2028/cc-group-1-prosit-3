#!/usr/bin/env bash
# Print CloudWatch metrics for a time window as JSON:  loadtest/cloudwatch.sh <start> <end>
# App server CPU (the single server, or the production Auto Scaling group once it exists),
# load balancer requests, response time and errors, and database CPU and connections. 1-minute
# points where AWS has them (the single server only reports every 5 minutes).
set -euo pipefail
START="$1"; END="$2"
export AWS_PROFILE="${AWS_PROFILE:-bernard}" AWS_REGION="${AWS_REGION:-af-south-1}"
NAME=smartcity-accra

q() { # id namespace metric stat dimName dimValue
  printf '{"Id":"%s","MetricStat":{"Metric":{"Namespace":"%s","MetricName":"%s","Dimensions":[{"Name":"%s","Value":"%s"}]},"Period":60,"Stat":"%s"},"ReturnData":true}' \
    "$1" "$2" "$3" "$5" "$6" "$4"
}

queries=()
asg=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names "$NAME-production" \
  --query 'AutoScalingGroups[0].AutoScalingGroupName' --output text 2>/dev/null || true)
if [ -n "$asg" ] && [ "$asg" != None ]; then
  queries+=("$(q asg_cpu_avg AWS/EC2 CPUUtilization Average AutoScalingGroupName "$asg")")
  queries+=("$(q asg_cpu_max AWS/EC2 CPUUtilization Maximum AutoScalingGroupName "$asg")")
  queries+=("$(q asg_in_service AWS/AutoScaling GroupInServiceInstances Maximum AutoScalingGroupName "$asg")")
  alb=$(aws elbv2 describe-load-balancers --names "$NAME-production" \
    --query 'LoadBalancers[0].LoadBalancerArn' --output text 2>/dev/null | sed 's#.*:loadbalancer/##')
  if [ -n "$alb" ] && [ "$alb" != None ]; then
    queries+=("$(q alb_requests AWS/ApplicationELB RequestCount Sum LoadBalancer "$alb")")
    queries+=("$(q alb_target_ms AWS/ApplicationELB TargetResponseTime p95 LoadBalancer "$alb")")
    queries+=("$(q alb_5xx AWS/ApplicationELB HTTPCode_Target_5XX_Count Sum LoadBalancer "$alb")")
  fi
fi
# The original server (staging, and production before auto scaling).
iid=$(aws ec2 describe-instances --filters "Name=tag:Name,Values=$NAME-app" "Name=instance-state-name,Values=running" \
  --query 'Reservations[0].Instances[0].InstanceId' --output text)
queries+=("$(q server_cpu_avg AWS/EC2 CPUUtilization Average InstanceId "$iid")")
queries+=("$(q server_cpu_max AWS/EC2 CPUUtilization Maximum InstanceId "$iid")")
db=$(aws rds describe-db-instances --query "DBInstances[?starts_with(DBInstanceIdentifier, '$NAME')].DBInstanceIdentifier | [0]" --output text)
queries+=("$(q db_cpu AWS/RDS CPUUtilization Maximum DBInstanceIdentifier "$db")")
queries+=("$(q db_connections AWS/RDS DatabaseConnections Maximum DBInstanceIdentifier "$db")")

json="[$(IFS=,; echo "${queries[*]}")]"
aws cloudwatch get-metric-data --start-time "$START" --end-time "$END" --metric-data-queries "$json" --output json
