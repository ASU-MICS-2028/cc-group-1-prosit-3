# Batch layer: AWS EMR runs the four Hadoop Streaming MapReduce jobs over the data lake.
# Clusters are transient: deploy/emr/run_pipeline.sh creates one, runs the steps, and the
# cluster terminates itself when the last step finishes. Only the roles live here.
#
# S3 traffic from the private subnets goes through a gateway endpoint (free), not the NAT.

resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = [aws_route_table.app.id, aws_route_table.db.id]
  tags              = { Name = "${local.name}-s3" }
}

# Service role: EMR creates and manages the cluster's instances.
resource "aws_iam_role" "emr_service" {
  name = "${local.name}-emr-service"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "elasticmapreduce.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "emr_service" {
  role       = aws_iam_role.emr_service.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonElasticMapReduceRole"
}

# Instance role: what the cluster's machines may do. Data lake only, plus SSM for debugging.
resource "aws_iam_role" "emr_instance" {
  name = "${local.name}-emr-instance"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "emr_instance" {
  name = "datalake"
  role = aws_iam_role.emr_instance.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
        Resource = "${aws_s3_bucket.datalake.arn}/*"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = aws_s3_bucket.datalake.arn
      },
      {
        # EMR's own regional buckets (bootstrap scripts, libraries).
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:ListBucket"]
        Resource = ["arn:aws:s3:::${var.region}.elasticmapreduce", "arn:aws:s3:::${var.region}.elasticmapreduce/*"]
      },
      {
        Effect   = "Allow"
        Action   = ["ec2:DescribeInstances", "ec2:DescribeTags", "elasticmapreduce:Describe*", "elasticmapreduce:ListBootstrapActions", "elasticmapreduce:ListClusters", "elasticmapreduce:ListInstanceGroups", "elasticmapreduce:ListInstances", "elasticmapreduce:ListSteps"]
        Resource = "*"
      },
      {
        Effect   = "Allow"
        Action   = ["cloudwatch:PutMetricData"]
        Resource = "*"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "emr_instance_ssm" {
  role       = aws_iam_role.emr_instance.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "emr_instance" {
  name = "${local.name}-emr-instance"
  role = aws_iam_role.emr_instance.name
}

output "emr" {
  value = {
    service_role     = aws_iam_role.emr_service.name
    instance_profile = aws_iam_instance_profile.emr_instance.name
    subnet_id        = aws_subnet.app[0].id
    log_uri          = "s3://${aws_s3_bucket.datalake.bucket}/logs/emr/"
  }
}
