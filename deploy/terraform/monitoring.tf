# Monitoring: one dashboard for the whole pipeline, alarms to an SNS topic (email), and
# automatic recovery of the app server if its host fails.
#
# The brief's target is 99.5% uptime for critical sensors; the "readings stopped" alarm and the
# freshness mark in the apps are how we notice and show gaps.

resource "aws_sns_topic" "alerts" {
  name = "${local.name}-alerts"
}

resource "aws_sns_topic_subscription" "alerts_email" {
  for_each  = toset(var.budget_emails)
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = each.value
}

locals {
  alarm_actions = [aws_sns_topic.alerts.arn]
}

# --- Pipeline -----------------------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "readings_stopped" {
  alarm_name          = "${local.name}-readings-stopped"
  alarm_description   = "No sensor readings reached Kinesis for 15 minutes (gateways offline or IoT rule broken)"
  namespace           = "AWS/Kinesis"
  metric_name         = "IncomingRecords"
  dimensions          = { StreamName = aws_kinesis_stream.telemetry.name }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 3
  threshold           = 1
  comparison_operator = "LessThanThreshold"
  treat_missing_data  = "breaching"
  # Informational only while the simulator isn't running 24/7: no notification.
}

resource "aws_cloudwatch_metric_alarm" "ingest_lag" {
  alarm_name          = "${local.name}-ingest-lag"
  alarm_description   = "Live state is more than 5 minutes behind the sensors"
  namespace           = "AWS/Kinesis"
  metric_name         = "GetRecords.IteratorAgeMilliseconds"
  dimensions          = { StreamName = aws_kinesis_stream.telemetry.name }
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 5
  threshold           = 300000
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "ingest_errors" {
  alarm_name          = "${local.name}-ingest-errors"
  alarm_description   = "The Kinesis ingest Lambda is failing (API down or rejecting readings)"
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  dimensions          = { FunctionName = aws_lambda_function.ingest.function_name }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 5
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "firehose_stale" {
  alarm_name          = "${local.name}-datalake-delivery-stale"
  alarm_description   = "Firehose is more than 15 minutes behind writing readings to S3"
  namespace           = "AWS/Firehose"
  metric_name         = "DeliveryToS3.DataFreshness"
  dimensions          = { DeliveryStreamName = aws_kinesis_firehose_delivery_stream.telemetry_to_s3.name }
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 3
  threshold           = 900
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
}

# The forwarder runs in eu-west-1, so its alarm lives there too (SNS topic in that region).
resource "aws_sns_topic" "alerts_iot" {
  provider = aws.iot
  name     = "${local.name}-alerts"
}

resource "aws_sns_topic_subscription" "alerts_iot_email" {
  provider  = aws.iot
  for_each  = toset(var.budget_emails)
  topic_arn = aws_sns_topic.alerts_iot.arn
  protocol  = "email"
  endpoint  = each.value
}

resource "aws_cloudwatch_metric_alarm" "forwarder_errors" {
  provider            = aws.iot
  alarm_name          = "${local.name}-iot-forwarder-errors"
  alarm_description   = "IoT Core -> Cape Town forwarder is failing"
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  dimensions          = { FunctionName = aws_lambda_function.iot_forwarder.function_name }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 5
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts_iot.arn]
}

# --- App server and database --------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "app_recover" {
  alarm_name          = "${local.name}-app-auto-recover"
  alarm_description   = "Host failure: move the app server to healthy hardware (same IP, same disk)"
  namespace           = "AWS/EC2"
  metric_name         = "StatusCheckFailed_System"
  dimensions          = { InstanceId = aws_instance.app.id }
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 2
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  alarm_actions       = ["arn:aws:automate:${var.region}:ec2:recover", aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "app_cpu" {
  alarm_name          = "${local.name}-app-cpu-high"
  namespace           = "AWS/EC2"
  metric_name         = "CPUUtilization"
  dimensions          = { InstanceId = aws_instance.app.id }
  statistic           = "Average"
  period              = 300
  evaluation_periods  = 3
  threshold           = 85
  comparison_operator = "GreaterThanThreshold"
  alarm_actions       = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "db_cpu" {
  alarm_name          = "${local.name}-db-cpu-high"
  namespace           = "AWS/RDS"
  metric_name         = "CPUUtilization"
  dimensions          = { DBInstanceIdentifier = aws_db_instance.main.identifier }
  statistic           = "Average"
  period              = 300
  evaluation_periods  = 3
  threshold           = 80
  comparison_operator = "GreaterThanThreshold"
  alarm_actions       = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "db_storage" {
  alarm_name          = "${local.name}-db-storage-low"
  namespace           = "AWS/RDS"
  metric_name         = "FreeStorageSpace"
  dimensions          = { DBInstanceIdentifier = aws_db_instance.main.identifier }
  statistic           = "Minimum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 2147483648 # 2 GB
  comparison_operator = "LessThanThreshold"
  alarm_actions       = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "production_unhealthy" {
  alarm_name          = "${local.name}-production-unhealthy-server"
  alarm_description   = "A production server behind the load balancer is failing /health (the group replaces it)"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "UnHealthyHostCount"
  dimensions          = { LoadBalancer = aws_lb.production.arn_suffix, TargetGroup = aws_lb_target_group.production.arn_suffix }
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 5
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "production_5xx" {
  alarm_name          = "${local.name}-production-5xx"
  alarm_description   = "Production servers answered with many server errors"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "HTTPCode_Target_5XX_Count"
  dimensions          = { LoadBalancer = aws_lb.production.arn_suffix }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 25
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
}

# --- Dashboard ----------------------------------------------------------------------------------

resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = local.name
  dashboard_body = jsonencode({
    widgets = [
      {
        type       = "text", x = 0, y = 0, width = 24, height = 2
        properties = { markdown = "## SmartCity Accra pipeline\nGateways → IoT Core (eu-west-1) → forwarder → Kinesis → ingest Lambda → API → Postgres, and Kinesis → Firehose → S3 → EMR / Athena" }
      },
      {
        type = "metric", x = 0, y = 2, width = 8, height = 6
        properties = {
          title   = "IoT Core: messages received (eu-west-1)", region = var.iot_region, stat = "Sum", period = 60
          metrics = [["AWS/IoT", "PublishIn.Success", "Protocol", "MQTT"]]
        }
      },
      {
        type = "metric", x = 8, y = 2, width = 8, height = 6
        properties = {
          title   = "Kinesis: readings in", region = var.region, stat = "Sum", period = 60
          metrics = [["AWS/Kinesis", "IncomingRecords", "StreamName", aws_kinesis_stream.telemetry.name]]
        }
      },
      {
        type = "metric", x = 16, y = 2, width = 8, height = 6
        properties = {
          title   = "Live-state lag (ms)", region = var.region, stat = "Maximum", period = 60
          metrics = [["AWS/Kinesis", "GetRecords.IteratorAgeMilliseconds", "StreamName", aws_kinesis_stream.telemetry.name]]
        }
      },
      {
        type = "metric", x = 0, y = 8, width = 8, height = 6
        properties = {
          title = "Lambda errors", region = var.region, stat = "Sum", period = 300
          metrics = [
            ["AWS/Lambda", "Errors", "FunctionName", aws_lambda_function.ingest.function_name],
            ["AWS/Lambda", "Errors", "FunctionName", aws_lambda_function.iot_forwarder.function_name, { region = var.iot_region }]
          ]
        }
      },
      {
        type = "metric", x = 8, y = 8, width = 8, height = 6
        properties = {
          title   = "Data lake delivery freshness (s)", region = var.region, stat = "Maximum", period = 300
          metrics = [["AWS/Firehose", "DeliveryToS3.DataFreshness", "DeliveryStreamName", aws_kinesis_firehose_delivery_stream.telemetry_to_s3.name]]
        }
      },
      {
        type = "metric", x = 16, y = 8, width = 8, height = 6
        properties = {
          title = "CPU %: production servers, original server, database", region = var.region, stat = "Average", period = 60
          metrics = [
            ["AWS/EC2", "CPUUtilization", "AutoScalingGroupName", aws_autoscaling_group.production.name],
            ["AWS/EC2", "CPUUtilization", "InstanceId", aws_instance.app.id],
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", aws_db_instance.main.identifier]
          ]
        }
      },
      {
        type = "metric", x = 0, y = 14, width = 8, height = 6
        properties = {
          title   = "Production servers in service", region = var.region, stat = "Maximum", period = 60
          metrics = [["AWS/AutoScaling", "GroupInServiceInstances", "AutoScalingGroupName", aws_autoscaling_group.production.name]]
        }
      },
      {
        type = "metric", x = 8, y = 14, width = 8, height = 6
        properties = {
          title = "Production requests per minute and server errors", region = var.region, stat = "Sum", period = 60
          metrics = [
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", aws_lb.production.arn_suffix],
            ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", aws_lb.production.arn_suffix]
          ]
        }
      },
      {
        type = "metric", x = 16, y = 14, width = 8, height = 6
        properties = {
          title   = "Production response time p95 (s)", region = var.region, stat = "p95", period = 60
          metrics = [["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", aws_lb.production.arn_suffix]]
        }
      },
      {
        type = "alarm", x = 0, y = 20, width = 24, height = 4
        properties = {
          title = "Alarms"
          alarms = [aws_cloudwatch_metric_alarm.readings_stopped.arn, aws_cloudwatch_metric_alarm.ingest_lag.arn,
            aws_cloudwatch_metric_alarm.ingest_errors.arn, aws_cloudwatch_metric_alarm.firehose_stale.arn,
            aws_cloudwatch_metric_alarm.app_recover.arn, aws_cloudwatch_metric_alarm.app_cpu.arn,
            aws_cloudwatch_metric_alarm.db_cpu.arn, aws_cloudwatch_metric_alarm.db_storage.arn,
          aws_cloudwatch_metric_alarm.production_unhealthy.arn, aws_cloudwatch_metric_alarm.production_5xx.arn]
        }
      }
    ]
  })
}
