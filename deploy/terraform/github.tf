# GitHub Actions deploys with short-lived credentials (OIDC), no stored AWS keys.
# The OIDC provider already exists in the account (shared with Prosit 1 and 2), so it is read,
# not created. Only this repository's main/development branches and its production/staging
# environments can assume the role.

data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

resource "aws_iam_role" "github_deploy" {
  name = "${local.name}-github-deploy"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = data.aws_iam_openid_connect_provider.github.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = { "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com" }
        StringLike = {
          # GitHub may send either the classic subject (repo:owner/name:...) or the immutable one
          # (repo:owner@<id>/name@<id>:...), so both are allowed.
          "token.actions.githubusercontent.com:sub" = flatten([
            for prefix in ["repo:${var.github_repo}", var.github_sub_prefix] : [
              "${prefix}:environment:production",
              "${prefix}:environment:staging",
              "${prefix}:ref:refs/heads/main",
              "${prefix}:ref:refs/heads/development",
            ]
          ])
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "github_deploy" {
  name = "deploy"
  role = aws_iam_role.github_deploy.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["ecr:GetAuthorizationToken"]
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:CompleteLayerUpload",
          "ecr:DescribeImages", "ecr:GetDownloadUrlForLayer", "ecr:InitiateLayerUpload", "ecr:PutImage",
        "ecr:UploadLayerPart"]
        Resource = [for r in aws_ecr_repository.app : r.arn]
      },
      {
        # Release: run deploy.sh on the app server.
        Effect = "Allow"
        Action = ["ssm:SendCommand"]
        Resource = [aws_instance.app.arn,
        "arn:aws:ssm:${var.region}::document/AWS-RunShellScript"]
      },
      {
        # Release on every production server in the Auto Scaling group, found by its tag.
        Effect    = "Allow"
        Action    = ["ssm:SendCommand"]
        Resource  = "arn:aws:ec2:${var.region}:${data.aws_caller_identity.current.account_id}:instance/*"
        Condition = { StringEquals = { "ssm:resourceTag/SmartCityEnv" = "production" } }
      },
      {
        Effect   = "Allow"
        Action   = ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations", "ssm:ListCommands"]
        Resource = "*"
      },
      {
        # Record the release production runs, so a server the group adds later runs it too.
        Effect   = "Allow"
        Action   = ["ssm:PutParameter", "ssm:GetParameter"]
        Resource = aws_ssm_parameter.production_tag.arn
      },
      {
        # MapReduce scripts and batch data for EMR; results the API serves; the model registry.
        Effect = "Allow"
        Action = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
        Resource = ["${aws_s3_bucket.datalake.arn}/scripts/*", "${aws_s3_bucket.datalake.arn}/output/api/*",
        "${aws_s3_bucket.datalake.arn}/raw/batch/*", "${aws_s3_bucket.datalake.arn}/models/*"]
      },
      {
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = aws_s3_bucket.datalake.arn
      },
      {
        Effect   = "Allow"
        Action   = ["cloudfront:CreateInvalidation"]
        Resource = [for d in aws_cloudfront_distribution.app : d.arn]
      },
      {
        # "Paystack keys" workflow: read HealthConnect's (Prosit 2) test keys, same account and region.
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = [for env in ["production", "staging"] : "arn:aws:secretsmanager:${var.region}:${data.aws_caller_identity.current.account_id}:secret:healthconnect/${env}/paystack-*"]
      },
      {
        # ...and write them as this project's secrets. Only these two names; it can't read them back.
        Effect = "Allow"
        Action = ["secretsmanager:CreateSecret", "secretsmanager:PutSecretValue", "secretsmanager:DescribeSecret",
        "secretsmanager:TagResource"]
        Resource = [for env in ["production", "staging"] : "arn:aws:secretsmanager:${var.region}:${data.aws_caller_identity.current.account_id}:secret:${local.name}/${env}/paystack-*"]
      }
    ]
  })
}
