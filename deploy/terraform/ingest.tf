# Speed layer: Kinesis -> ingest Lambda (in the VPC) -> API (production load balancer, staging server).
# Batches of up to 100 readings, or whatever arrived in 5 seconds.

data "archive_file" "kinesis_ingest" {
  type        = "zip"
  source_file = "${path.module}/lambda/kinesis_ingest.py"
  output_path = "${path.module}/build/kinesis_ingest.zip"
}

resource "aws_iam_role" "ingest" {
  name = "${local.name}-kinesis-ingest"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "ingest_vpc" {
  role       = aws_iam_role.ingest.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_iam_role_policy" "ingest" {
  name = "read-telemetry-stream"
  role = aws_iam_role.ingest.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = ["kinesis:DescribeStream", "kinesis:DescribeStreamSummary", "kinesis:GetRecords",
        "kinesis:GetShardIterator", "kinesis:ListShards", "kinesis:ListStreams", "kinesis:SubscribeToShard"]
        Resource = aws_kinesis_stream.telemetry.arn
      },
      {
        Effect    = "Allow"
        Action    = ["kms:Decrypt"]
        Resource  = "*"
        Condition = { StringEquals = { "kms:ViaService" = "kinesis.${var.region}.amazonaws.com" } }
      }
    ]
  })
}

resource "aws_cloudwatch_log_group" "ingest" {
  name              = "/aws/lambda/${local.name}-kinesis-ingest"
  retention_in_days = 14
}

resource "aws_lambda_function" "ingest" {
  function_name    = "${local.name}-kinesis-ingest"
  role             = aws_iam_role.ingest.arn
  runtime          = "python3.12"
  architectures    = ["arm64"]
  handler          = "kinesis_ingest.handler"
  filename         = data.archive_file.kinesis_ingest.output_path
  source_code_hash = data.archive_file.kinesis_ingest.output_base64sha256
  timeout          = 30
  memory_size      = 128

  vpc_config {
    subnet_ids         = aws_subnet.app[*].id
    security_group_ids = [aws_security_group.ingest.id]
  }

  environment {
    variables = {
      # Production readings go to the load balancer, which picks a healthy production server.
      TARGETS = "http://${aws_lb.production.dns_name}:80,http://${aws_instance.app.private_ip}:8081"
      # The city simulator tags its readings with its environment; they go back to that one only.
      TARGET_NAMES = "production,staging"
    }
  }

  depends_on = [aws_cloudwatch_log_group.ingest, aws_iam_role_policy_attachment.ingest_vpc]
}

resource "aws_lambda_event_source_mapping" "ingest" {
  event_source_arn                   = aws_kinesis_stream.telemetry.arn
  function_name                      = aws_lambda_function.ingest.arn
  starting_position                  = "LATEST"
  batch_size                         = 100
  maximum_batching_window_in_seconds = 5
  bisect_batch_on_function_error     = true
  maximum_retry_attempts             = 3
  maximum_record_age_in_seconds      = 3600

  depends_on = [aws_iam_role_policy.ingest]
}
