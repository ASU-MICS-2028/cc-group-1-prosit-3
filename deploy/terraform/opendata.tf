# Query layer and open data:
#   Glue catalog table over raw/telemetry (partition projection, no crawler needed)
#   Athena workgroup for ad-hoc analysis and the export
#   Daily Lambda (EventBridge Scheduler, 02:30 Accra time) that publishes anonymised hourly
#   aggregates as CSV to open-data/, which the public portal lists.

resource "aws_glue_catalog_database" "main" {
  name        = "smartcity_accra"
  description = "SmartCity Accra data lake"
}

resource "aws_glue_catalog_table" "raw_telemetry" {
  name          = "raw_telemetry"
  database_name = aws_glue_catalog_database.main.name
  table_type    = "EXTERNAL_TABLE"

  parameters = {
    "classification"            = "json"
    "compressionType"           = "gzip"
    "projection.enabled"        = "true"
    "projection.dt.type"        = "date"
    "projection.dt.format"      = "yyyy-MM-dd"
    "projection.dt.range"       = "2026-12-01,NOW"
    "projection.hour.type"      = "integer"
    "projection.hour.range"     = "0,23"
    "projection.hour.digits"    = "2"
    "storage.location.template" = "s3://${aws_s3_bucket.datalake.bucket}/raw/telemetry/dt=$${dt}/hour=$${hour}/"
  }

  partition_keys {
    name = "dt"
    type = "string"
  }
  partition_keys {
    name = "hour"
    type = "string"
  }

  storage_descriptor {
    location      = "s3://${aws_s3_bucket.datalake.bucket}/raw/telemetry/"
    input_format  = "org.apache.hadoop.mapred.TextInputFormat"
    output_format = "org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat"

    ser_de_info {
      serialization_library = "org.openx.data.jsonserde.JsonSerDe"
      parameters            = { "ignore.malformed.json" = "true", "case.insensitive" = "true" }
    }

    columns {
      name = "domain"
      type = "string"
    }
    columns {
      name = "deviceid"
      type = "string"
    }
    columns {
      name = "zoneid"
      type = "string"
    }
    columns {
      name = "primaryvalue"
      type = "double"
    }
    columns {
      name = "secondaryvalue"
      type = "double"
    }
    columns {
      name = "timestamputc"
      type = "string"
    }
    columns {
      name = "gatewayid"
      type = "string"
    }
    columns {
      name = "receivedatms"
      type = "bigint"
    }
  }
}

resource "aws_athena_workgroup" "main" {
  name          = local.name
  force_destroy = true

  configuration {
    enforce_workgroup_configuration    = true
    publish_cloudwatch_metrics_enabled = true
    bytes_scanned_cutoff_per_query     = 10737418240 # 10 GB guard against runaway queries

    result_configuration {
      output_location = "s3://${aws_s3_bucket.datalake.bucket}/athena-results/"
      encryption_configuration {
        encryption_option = "SSE_S3"
      }
    }
  }
}

resource "aws_athena_named_query" "hourly_by_zone" {
  name      = "hourly-readings-by-zone"
  workgroup = aws_athena_workgroup.main.id
  database  = aws_glue_catalog_database.main.name
  query     = <<-SQL
    -- Average reading per zone, sensor type and hour for today
    SELECT zoneid, domain, hour, count(*) AS readings, round(avg(primaryvalue), 2) AS avg_value
    FROM raw_telemetry
    WHERE dt = cast(current_date AS varchar)
    GROUP BY zoneid, domain, hour
    ORDER BY hour, zoneid, domain;
  SQL
}

resource "aws_athena_named_query" "gateway_health" {
  name      = "gateway-last-seen"
  workgroup = aws_athena_workgroup.main.id
  database  = aws_glue_catalog_database.main.name
  query     = <<-SQL
    -- When each edge gateway last delivered a batch (uptime evidence)
    SELECT gatewayid, from_unixtime(max(receivedatms) / 1000) AS last_seen, count(*) AS readings_today
    FROM raw_telemetry
    WHERE dt = cast(current_date AS varchar)
    GROUP BY gatewayid
    ORDER BY last_seen;
  SQL
}

# --- Daily export -------------------------------------------------------------------------------

data "archive_file" "open_data_export" {
  type        = "zip"
  source_file = "${path.module}/lambda/open_data_export.py"
  output_path = "${path.module}/build/open_data_export.zip"
}

resource "aws_iam_role" "open_data_export" {
  name = "${local.name}-open-data-export"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "open_data_export" {
  name = "athena-export"
  role = aws_iam_role.open_data_export.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["athena:StartQueryExecution", "athena:GetQueryExecution", "athena:GetQueryResults"]
        Resource = aws_athena_workgroup.main.arn
      },
      {
        Effect = "Allow"
        Action = ["glue:GetDatabase", "glue:GetTable", "glue:GetPartitions"]
        Resource = ["arn:aws:glue:${var.region}:${data.aws_caller_identity.current.account_id}:catalog",
          aws_glue_catalog_database.main.arn,
        "arn:aws:glue:${var.region}:${data.aws_caller_identity.current.account_id}:table/${aws_glue_catalog_database.main.name}/*"]
      },
      {
        Effect = "Allow"
        Action = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:AbortMultipartUpload"]
        Resource = ["${aws_s3_bucket.datalake.arn}/raw/telemetry/*", "${aws_s3_bucket.datalake.arn}/open-data/*",
        "${aws_s3_bucket.datalake.arn}/athena-results/*"]
      },
      {
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = aws_s3_bucket.datalake.arn
      },
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.open_data_export.arn}:*"
      }
    ]
  })
}

resource "aws_cloudwatch_log_group" "open_data_export" {
  name              = "/aws/lambda/${local.name}-open-data-export"
  retention_in_days = 14
}

resource "aws_lambda_function" "open_data_export" {
  function_name    = "${local.name}-open-data-export"
  role             = aws_iam_role.open_data_export.arn
  runtime          = "python3.12"
  architectures    = ["arm64"]
  handler          = "open_data_export.handler"
  filename         = data.archive_file.open_data_export.output_path
  source_code_hash = data.archive_file.open_data_export.output_base64sha256
  timeout          = 300
  memory_size      = 128

  environment {
    variables = {
      DATALAKE      = aws_s3_bucket.datalake.bucket
      GLUE_DATABASE = aws_glue_catalog_database.main.name
      WORKGROUP     = aws_athena_workgroup.main.name
    }
  }

  depends_on = [aws_cloudwatch_log_group.open_data_export]
}

resource "aws_iam_role" "scheduler" {
  name = "${local.name}-scheduler"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "scheduler.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "scheduler" {
  name = "invoke-jobs"
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:InvokeFunction"
      Resource = aws_lambda_function.open_data_export.arn
    }]
  })
}

resource "aws_scheduler_schedule" "open_data_export" {
  name                         = "${local.name}-open-data-daily"
  schedule_expression          = "cron(30 2 * * ? *)"
  schedule_expression_timezone = "Africa/Accra"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.open_data_export.arn
    role_arn = aws_iam_role.scheduler.arn
    retry_policy {
      maximum_retry_attempts = 2
    }
  }
}
