# Device layer, in eu-west-1 (IoT Core is not offered in af-south-1).
#
# One edge gateway per pilot zone. A gateway (a Raspberry Pi in the brief's design; Bernard's
# simulator for the demo) collects its zone's sensors over LoRaWAN, buffers when offline, and
# publishes batches over MQTT/TLS to   smartcity/gw/<thing name>/telemetry
#
# Security: each gateway has its own X.509 certificate. The policy only lets a certificate
# connect as its own thing and publish to its own topic, so one stolen gateway can't pose as
# another, and its certificate can be revoked alone.

resource "aws_iot_thing_type" "gateway" {
  provider = aws.iot
  name     = "smartcity-edge-gateway"
  properties {
    description = "SmartCity Accra edge gateway: aggregates one zone's LoRaWAN sensors"
  }
}

resource "aws_iot_thing" "gateway" {
  provider        = aws.iot
  for_each        = var.zones
  name            = "smartcity-gw-${replace(each.key, "_", "-")}"
  thing_type_name = aws_iot_thing_type.gateway.name
  attributes = {
    zone = upper(each.key)
  }
}

# AWS generates the key pair. The private key is in Terraform state (encrypted S3 bucket) and is
# written to deploy/terraform/.certs/ (git-ignored) for the simulator.
resource "aws_iot_certificate" "gateway" {
  provider = aws.iot
  for_each = var.zones
  active   = true
}

resource "aws_iot_thing_principal_attachment" "gateway" {
  provider  = aws.iot
  for_each  = var.zones
  thing     = aws_iot_thing.gateway[each.key].name
  principal = aws_iot_certificate.gateway[each.key].arn
}

resource "aws_iot_policy" "gateway" {
  provider = aws.iot
  name     = "smartcity-gateway"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect    = "Allow"
        Action    = "iot:Connect"
        Resource  = "arn:aws:iot:${var.iot_region}:${data.aws_caller_identity.current.account_id}:client/$${iot:Connection.Thing.ThingName}"
        Condition = { Bool = { "iot:Connection.Thing.IsAttached" = "true" } }
      },
      {
        Effect   = "Allow"
        Action   = "iot:Publish"
        Resource = "arn:aws:iot:${var.iot_region}:${data.aws_caller_identity.current.account_id}:topic/smartcity/gw/$${iot:Connection.Thing.ThingName}/telemetry"
      },
      {
        # Commands back to the gateway (e.g. new sampling interval) on its own topic only.
        Effect   = "Allow"
        Action   = ["iot:Subscribe"]
        Resource = "arn:aws:iot:${var.iot_region}:${data.aws_caller_identity.current.account_id}:topicfilter/smartcity/gw/$${iot:Connection.Thing.ThingName}/commands"
      },
      {
        Effect   = "Allow"
        Action   = ["iot:Receive"]
        Resource = "arn:aws:iot:${var.iot_region}:${data.aws_caller_identity.current.account_id}:topic/smartcity/gw/$${iot:Connection.Thing.ThingName}/commands"
      }
    ]
  })
}

resource "aws_iot_policy_attachment" "gateway" {
  provider = aws.iot
  for_each = var.zones
  policy   = aws_iot_policy.gateway.name
  target   = aws_iot_certificate.gateway[each.key].arn
}

data "aws_iot_endpoint" "data" {
  provider      = aws.iot
  endpoint_type = "iot:Data-ATS"
}

resource "local_sensitive_file" "gateway_cert" {
  for_each        = var.zones
  filename        = "${path.module}/.certs/${aws_iot_thing.gateway[each.key].name}.cert.pem"
  content         = aws_iot_certificate.gateway[each.key].certificate_pem
  file_permission = "0600"
}

resource "local_sensitive_file" "gateway_key" {
  for_each        = var.zones
  filename        = "${path.module}/.certs/${aws_iot_thing.gateway[each.key].name}.private.key"
  content         = aws_iot_certificate.gateway[each.key].private_key
  file_permission = "0600"
}

# ---------------------------------------------------------------------------------------------
# Rule: every gateway batch -> forwarder Lambda -> Kinesis in af-south-1

data "archive_file" "iot_forwarder" {
  type        = "zip"
  source_file = "${path.module}/lambda/iot_forwarder.py"
  output_path = "${path.module}/build/iot_forwarder.zip"
}

resource "aws_iam_role" "iot_forwarder" {
  provider = aws.iot
  name     = "${local.name}-iot-forwarder"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "iot_forwarder" {
  provider = aws.iot
  name     = "put-to-capetown-stream"
  role     = aws_iam_role.iot_forwarder.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["kinesis:PutRecord", "kinesis:PutRecords"]
        Resource = aws_kinesis_stream.telemetry.arn
      },
      {
        Effect    = "Allow"
        Action    = ["kms:GenerateDataKey"]
        Resource  = "*"
        Condition = { StringEquals = { "kms:ViaService" = "kinesis.${var.region}.amazonaws.com" } }
      },
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.iot_forwarder.arn}:*"
      }
    ]
  })
}

resource "aws_cloudwatch_log_group" "iot_forwarder" {
  provider          = aws.iot
  name              = "/aws/lambda/${local.name}-iot-forwarder"
  retention_in_days = 14
}

resource "aws_lambda_function" "iot_forwarder" {
  provider         = aws.iot
  function_name    = "${local.name}-iot-forwarder"
  role             = aws_iam_role.iot_forwarder.arn
  runtime          = "python3.12"
  architectures    = ["arm64"]
  handler          = "iot_forwarder.handler"
  filename         = data.archive_file.iot_forwarder.output_path
  source_code_hash = data.archive_file.iot_forwarder.output_base64sha256
  timeout          = 15
  memory_size      = 128

  environment {
    variables = {
      STREAM_NAME   = aws_kinesis_stream.telemetry.name
      STREAM_REGION = var.region
    }
  }

  depends_on = [aws_cloudwatch_log_group.iot_forwarder, aws_iam_role_policy.iot_forwarder]
}

resource "aws_lambda_permission" "iot_forwarder" {
  provider      = aws.iot
  statement_id  = "AllowIoTRule"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.iot_forwarder.function_name
  principal     = "iot.amazonaws.com"
  source_arn    = aws_iot_topic_rule.telemetry.arn
}

# Rule errors (for example the Lambda failing) are logged so nothing disappears silently.
resource "aws_cloudwatch_log_group" "iot_rule_errors" {
  provider          = aws.iot
  name              = "/smartcity/iot-rule-errors"
  retention_in_days = 14
}

resource "aws_iam_role" "iot_rule" {
  provider = aws.iot
  name     = "${local.name}-iot-rule"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "iot.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "iot_rule" {
  provider = aws.iot
  name     = "log-rule-errors"
  role     = aws_iam_role.iot_rule.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["logs:CreateLogStream", "logs:PutLogEvents", "logs:DescribeLogStreams"]
      Resource = "${aws_cloudwatch_log_group.iot_rule_errors.arn}:*"
    }]
  })
}

resource "aws_iot_topic_rule" "telemetry" {
  provider    = aws.iot
  name        = "smartcity_telemetry_to_capetown"
  description = "Edge gateway batches -> forwarder Lambda -> Kinesis (af-south-1)"
  enabled     = true
  sql         = "SELECT *, topic(3) AS gatewayId, timestamp() AS receivedAtMs FROM 'smartcity/gw/+/telemetry'"
  sql_version = "2016-03-23"

  lambda {
    function_arn = aws_lambda_function.iot_forwarder.arn
  }

  error_action {
    cloudwatch_logs {
      log_group_name = aws_cloudwatch_log_group.iot_rule_errors.name
      role_arn       = aws_iam_role.iot_rule.arn
    }
  }
}
