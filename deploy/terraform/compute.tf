# The original app server (Graviton t4g.small, Amazon Linux 2023) in a private subnet. It runs
# Docker Compose projects side by side:
#   staging    :8081  (deployed from development)
#   production :80    only until production moved to the Auto Scaling group in autoscaling.tf
#                     (deployed from main, needs approval in GitHub)
# Each project = API container + frontend container + an nginx front proxy that sends
# /api/* and /health to the API and everything else to the frontend.
# Deploys arrive through SSM Run Command from GitHub Actions (deploy/server/deploy.sh).

locals {
  ecr_registry = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com"
}

resource "aws_ecr_repository" "app" {
  for_each             = toset(["backend", "frontend"])
  name                 = "${local.name}/${each.key}"
  image_tag_mutability = "MUTABLE"
  force_delete         = true # HealthConnect lesson: images blocked teardown

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "app" {
  for_each   = aws_ecr_repository.app
  repository = each.value.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the last 20 images"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 20 }
      action       = { type = "expire" }
    }]
  })
}

resource "aws_cloudwatch_log_group" "app" {
  name              = "/smartcity/app"
  retention_in_days = 14
}

# --- Server role: pull images, read the DB, Paystack and SMS secrets, read EMR results, write logs, SSM -----------

resource "aws_iam_role" "app" {
  name = "${local.name}-app"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "app_ssm" {
  role       = aws_iam_role.app.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_role_policy_attachment" "app_ecr" {
  role       = aws_iam_role.app.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}

resource "aws_iam_role_policy" "app" {
  name = "app-server"
  role = aws_iam_role.app.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = aws_db_instance.main.master_user_secret[0].secret_arn
      },
      {
        # BorlaPass payments: each environment's Paystack keys, created by hand when payments are switched on.
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = [for env in ["production", "staging"] : "arn:aws:secretsmanager:${var.region}:${data.aws_caller_identity.current.account_id}:secret:${local.name}/${env}/paystack-*"]
      },
      {
        # Sign-in signing key, created by hand (deploy/terraform/README.md). Every production server
        # needs the same key, or a sign-in made on one server is refused by the next.
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = [for env in ["production", "staging"] : "arn:aws:secretsmanager:${var.region}:${data.aws_caller_identity.current.account_id}:secret:${local.name}/${env}/auth-*"]
      },
      {
        # Which release a new production server should run (autoscaling.tf).
        Effect   = "Allow"
        Action   = ["ssm:GetParameter"]
        Resource = aws_ssm_parameter.production_tag.arn
      },
      {
        # Alert texts through a phone running httpSMS, created by hand when the phone is set up.
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = [for env in ["production", "staging"] : "arn:aws:secretsmanager:${var.region}:${data.aws_caller_identity.current.account_id}:secret:${local.name}/${env}/sms-*"]
      },
      {
        # The API serves EMR MapReduce results synced from the data lake.
        Effect   = "Allow"
        Action   = ["s3:GetObject"]
        Resource = ["${aws_s3_bucket.datalake.arn}/output/*", "${aws_s3_bucket.datalake.arn}/scripts/server/*"]
      },
      {
        Effect    = "Allow"
        Action    = ["s3:ListBucket"]
        Resource  = aws_s3_bucket.datalake.arn
        Condition = { StringLike = { "s3:prefix" = ["output/*", "scripts/server/*"] } }
      },
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents", "logs:DescribeLogStreams"]
        Resource = "${aws_cloudwatch_log_group.app.arn}:*"
      }
    ]
  })
}

resource "aws_iam_instance_profile" "app" {
  name = "${local.name}-app"
  role = aws_iam_role.app.name
}

# --- The server ---------------------------------------------------------------------------------

data "aws_ssm_parameter" "al2023_arm64" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

resource "aws_instance" "app" {
  ami           = data.aws_ssm_parameter.al2023_arm64.value
  instance_type = var.app_instance_type
  subnet_id     = aws_subnet.app[0].id
  vpc_security_group_ids = [aws_security_group.app.id, aws_security_group.app_production.id,
  aws_security_group.app_staging.id]
  iam_instance_profile = aws_iam_instance_profile.app.name

  # IMDSv2 only, so a request-forgery bug can't read the role's credentials.
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 30
    encrypted   = true
  }

  user_data = templatefile("${path.module}/../server/boot.sh.tftpl", {
    environments      = "production staging"
    release_tag_param = ""
    region            = var.region
    registry          = local.ecr_registry
    db_host           = aws_db_instance.main.address
    db_secret         = aws_db_instance.main.master_user_secret[0].secret_arn
    datalake          = aws_s3_bucket.datalake.bucket
    log_group         = aws_cloudwatch_log_group.app.name
    deploy_sh         = file("${path.module}/../server/deploy.sh")
    proxy             = file("${path.module}/../server/proxy.conf")
    compose           = file("${path.module}/../server/compose.yml")
  })
  user_data_replace_on_change = false

  tags = { Name = "${local.name}-app" }

  depends_on = [module.fck_nat]

  lifecycle {
    ignore_changes = [ami, user_data]
  }
}
