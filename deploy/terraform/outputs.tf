output "datalake_bucket" {
  value = aws_s3_bucket.datalake.bucket
}

output "telemetry_stream" {
  value = aws_kinesis_stream.telemetry.name
}

output "iot_endpoint" {
  description = "MQTT endpoint the edge gateways connect to (port 8883)"
  value       = data.aws_iot_endpoint.data.endpoint_address
}

output "gateways" {
  description = "Thing name per zone; certificates are in deploy/terraform/.certs/"
  value       = { for k, t in aws_iot_thing.gateway : k => t.name }
}
