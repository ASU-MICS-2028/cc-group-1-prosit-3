# Real-time ingestion in Cape Town:
#   IoT Core (Ireland) -> forwarder Lambda -> Kinesis "telemetry" -> Firehose -> S3 raw/telemetry/
# The live-state consumer (Lambda -> Postgres) is added with the database.

resource "aws_kinesis_stream" "telemetry" {
  name             = "${local.name}-telemetry"
  shard_count      = var.kinesis_shards
  retention_period = 24

  stream_mode_details { stream_mode = "PROVISIONED" }

  encryption_type = "KMS"
  kms_key_id      = "alias/aws/kinesis"
}

resource "aws_iam_role" "firehose" {
  name = "${local.name}-firehose"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "firehose.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = { StringEquals = { "sts:ExternalId" = data.aws_caller_identity.current.account_id } }
    }]
  })
}

resource "aws_iam_role_policy" "firehose" {
  name = "read-stream-write-lake"
  role = aws_iam_role.firehose.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = ["kinesis:DescribeStream", "kinesis:DescribeStreamSummary", "kinesis:GetShardIterator",
        "kinesis:GetRecords", "kinesis:ListShards"]
        Resource = aws_kinesis_stream.telemetry.arn
      },
      {
        Effect    = "Allow"
        Action    = ["kms:Decrypt"]
        Resource  = "*"
        Condition = { StringEquals = { "kms:ViaService" = "kinesis.${var.region}.amazonaws.com" } }
      },
      {
        Effect = "Allow"
        Action = ["s3:AbortMultipartUpload", "s3:GetBucketLocation", "s3:GetObject", "s3:ListBucket",
        "s3:ListBucketMultipartUploads", "s3:PutObject"]
        Resource = [aws_s3_bucket.datalake.arn, "${aws_s3_bucket.datalake.arn}/raw/telemetry/*",
        "${aws_s3_bucket.datalake.arn}/raw/telemetry-errors/*"]
      },
      {
        Effect   = "Allow"
        Action   = ["logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.firehose.arn}:*"
      }
    ]
  })
}

resource "aws_cloudwatch_log_group" "firehose" {
  name              = "/aws/kinesisfirehose/${local.name}-telemetry-to-s3"
  retention_in_days = 14
}

resource "aws_cloudwatch_log_stream" "firehose" {
  name           = "S3Delivery"
  log_group_name = aws_cloudwatch_log_group.firehose.name
}

resource "aws_kinesis_firehose_delivery_stream" "telemetry_to_s3" {
  name        = "${local.name}-telemetry-to-s3"
  destination = "extended_s3"

  kinesis_source_configuration {
    kinesis_stream_arn = aws_kinesis_stream.telemetry.arn
    role_arn           = aws_iam_role.firehose.arn
  }

  extended_s3_configuration {
    role_arn   = aws_iam_role.firehose.arn
    bucket_arn = aws_s3_bucket.datalake.arn

    # Partitioned by arrival date and hour so Athena and EMR can read one day at a time.
    prefix              = "raw/telemetry/dt=!{timestamp:yyyy-MM-dd}/hour=!{timestamp:HH}/"
    error_output_prefix = "raw/telemetry-errors/!{firehose:error-output-type}/dt=!{timestamp:yyyy-MM-dd}/"

    # Small buffer so readings show up in S3 within a minute during the demo.
    buffering_interval = 60
    buffering_size     = 5
    compression_format = "GZIP"

    cloudwatch_logging_options {
      enabled         = true
      log_group_name  = aws_cloudwatch_log_group.firehose.name
      log_stream_name = aws_cloudwatch_log_stream.firehose.name
    }
  }

  depends_on = [aws_iam_role_policy.firehose]
}
