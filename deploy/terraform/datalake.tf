# The S3 data lake. Layout:
#   raw/telemetry/dt=YYYY-MM-DD/hour=HH/   live readings written by Firehose (gzip JSON lines)
#   raw/batch/                             the generated 3.5M-row dataset for the MapReduce jobs
#   scripts/                               MapReduce and EMR scripts (synced by deploy.yml)
#   output/                                EMR job results, read by the API
#   curated/  open-data/                   cleaned and anonymised tables for Athena and the portal
#   logs/emr/                              EMR cluster logs
#
# force_destroy is on: this is a student project, and HealthConnect's teardown showed that
# non-empty buckets block terraform destroy. No real personal data is stored here.

resource "aws_s3_bucket" "datalake" {
  bucket        = "${local.name}-datalake-${data.aws_caller_identity.current.account_id}"
  force_destroy = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "datalake" {
  bucket = aws_s3_bucket.datalake.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
    bucket_key_enabled = true
  }
}

resource "aws_s3_bucket_public_access_block" "datalake" {
  bucket                  = aws_s3_bucket.datalake.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "datalake" {
  bucket = aws_s3_bucket.datalake.id
  rule { object_ownership = "BucketOwnerEnforced" }
}

# Only HTTPS requests are allowed.
resource "aws_s3_bucket_policy" "datalake_tls" {
  bucket = aws_s3_bucket.datalake.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "DenyInsecureTransport"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [aws_s3_bucket.datalake.arn, "${aws_s3_bucket.datalake.arn}/*"]
      Condition = { Bool = { "aws:SecureTransport" = "false" } }
    }]
  })
  depends_on = [aws_s3_bucket_public_access_block.datalake]
}

resource "aws_s3_bucket_lifecycle_configuration" "datalake" {
  bucket = aws_s3_bucket.datalake.id

  rule {
    id     = "expire-raw-telemetry"
    status = "Enabled"
    filter { prefix = "raw/telemetry/" }
    expiration { days = var.raw_retention_days }
  }

  rule {
    id     = "expire-emr-logs"
    status = "Enabled"
    filter { prefix = "logs/" }
    expiration { days = 30 }
  }

  rule {
    id     = "abort-stale-uploads"
    status = "Enabled"
    filter {}
    abort_incomplete_multipart_upload { days_after_initiation = 2 }
  }
}
