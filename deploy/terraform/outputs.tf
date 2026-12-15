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

output "app_urls" {
  value = { for k, d in aws_cloudfront_distribution.app : k => "https://${d.domain_name}" }
}

output "cloudfront_ids" {
  value = { for k, d in aws_cloudfront_distribution.app : k => d.id }
}

output "app_instance_id" {
  description = "The original server (staging; production before auto scaling)"
  value       = aws_instance.app.id
}

output "production_asg" {
  value = aws_autoscaling_group.production.name
}

output "production_alb" {
  value = aws_lb.production.dns_name
}

output "github_deploy_role_arn" {
  value = aws_iam_role.github_deploy.arn
}

output "db_endpoint" {
  value = aws_db_instance.main.address
}
