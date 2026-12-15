# Production on an Auto Scaling group of 1 to 4 servers behind a private load balancer.
#
#   phone --HTTPS--> CloudFront --VPC origin--> internal ALB :80 --> production servers :80 (1-4)
#
# Staging stays on the original server (compute.tf) and keeps its own VPC origin. Each production
# server is the same Graviton server as before, running only the production Compose project. It
# boots from deploy/server/boot.sh.tftpl, then pulls the release named in the SSM parameter
# below, so a server added at 3 a.m. runs the same images as the others. Deploys reach every
# server in the group through SSM Run Command by tag (.github/scripts/ssm-run.sh).
#
# The group adds a server when average CPU stays above var.asg_cpu_target and removes one when it
# falls well below it, never fewer than var.asg_min_size or more than var.asg_max_size.

locals {
  production_tag_param = "/${local.name}/production/image-tag"
}

# The image tag (git commit) production runs. The deploy workflow writes it after each release;
# Terraform only sets the first value, so later applies never roll production back.
resource "aws_ssm_parameter" "production_tag" {
  name        = local.production_tag_param
  description = "Image tag production servers deploy when they boot (written by the Deploy workflow)"
  type        = "String"
  value       = var.production_image_tag == "" ? "none" : var.production_image_tag

  lifecycle {
    ignore_changes = [value]
  }
}

# --- Security groups ----------------------------------------------------------------------------

resource "aws_security_group" "alb" {
  name        = "${local.name}-alb"
  description = "Production load balancer port 80 from CloudFront and the ingest Lambda"
  vpc_id      = aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "alb_cloudfront" {
  security_group_id = aws_security_group.alb.id
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  description       = "CloudFront VPC origin"
}

resource "aws_vpc_security_group_ingress_rule" "alb_from_ingest" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.ingest.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
  description                  = "Kinesis ingest Lambda posts readings to production"
}

resource "aws_vpc_security_group_egress_rule" "alb_to_servers" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.production_servers.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}

resource "aws_security_group" "production_servers" {
  name        = "${local.name}-production-servers"
  description = "Production servers port 80 from the load balancer only"
  vpc_id      = aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "production_servers_from_alb" {
  security_group_id            = aws_security_group.production_servers.id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
  description                  = "Production load balancer"
}

# --- Load balancer ------------------------------------------------------------------------------

resource "aws_lb" "production" {
  name                       = "${local.name}-production"
  internal                   = true # only CloudFront's VPC origin and the ingest Lambda reach it
  load_balancer_type         = "application"
  subnets                    = aws_subnet.app[*].id
  security_groups            = [aws_security_group.alb.id]
  drop_invalid_header_fields = true
  idle_timeout               = 60
}

resource "aws_lb_target_group" "production" {
  name                 = "${local.name}-production"
  port                 = 80
  protocol             = "HTTP"
  vpc_id               = aws_vpc.main.id
  deregistration_delay = 30

  health_check {
    path                = "/health"
    matcher             = "200"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  # Keeps a browser on one server. The city simulator runs in each API's memory, so without this
  # a staff page could show the simulator running on one request and stopped on the next.
  stickiness {
    type            = "lb_cookie"
    cookie_duration = 3600
    enabled         = var.production_sticky_sessions
  }
}

resource "aws_lb_listener" "production" {
  load_balancer_arn = aws_lb.production.arn
  port              = 80
  protocol          = "HTTP" # CloudFront ends HTTPS; the hop inside the VPC is private

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.production.arn
  }
}

# --- Servers ------------------------------------------------------------------------------------

resource "aws_launch_template" "production" {
  name                   = "${local.name}-production"
  image_id               = data.aws_ssm_parameter.al2023_arm64.value
  instance_type          = var.app_instance_type
  update_default_version = true
  vpc_security_group_ids = [aws_security_group.app.id, aws_security_group.production_servers.id]

  iam_instance_profile {
    name = aws_iam_instance_profile.app.name
  }

  # IMDSv2 only, as on the original server.
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  # One-minute CPU figures, so scaling reacts in minutes instead of five-minute steps.
  monitoring {
    enabled = true
  }

  credit_specification {
    cpu_credits = "unlimited"
  }

  block_device_mappings {
    device_name = "/dev/xvda"
    ebs {
      volume_type           = "gp3"
      volume_size           = 30
      encrypted             = true
      delete_on_termination = true
    }
  }

  user_data = base64encode(templatefile("${path.module}/../server/boot.sh.tftpl", {
    environments      = "production"
    release_tag_param = local.production_tag_param
    region            = var.region
    registry          = local.ecr_registry
    db_host           = aws_db_instance.main.address
    db_secret         = aws_db_instance.main.master_user_secret[0].secret_arn
    datalake          = aws_s3_bucket.datalake.bucket
    log_group         = aws_cloudwatch_log_group.app.name
    deploy_sh         = file("${path.module}/../server/deploy.sh")
    proxy             = file("${path.module}/../server/proxy.conf")
    compose           = file("${path.module}/../server/compose.yml")
  }))

  tag_specifications {
    resource_type = "instance"
    tags          = merge(local.tags, { Name = "${local.name}-production", SmartCityEnv = "production" })
  }

  tag_specifications {
    resource_type = "volume"
    tags          = merge(local.tags, { Name = "${local.name}-production" })
  }
}

resource "aws_autoscaling_group" "production" {
  name                      = "${local.name}-production"
  min_size                  = var.asg_min_size
  max_size                  = var.asg_max_size
  vpc_zone_identifier       = aws_subnet.app[*].id
  target_group_arns         = [aws_lb_target_group.production.arn]
  health_check_type         = "ELB" # replace a server whose /health stops answering, not only a dead one
  health_check_grace_period = 420   # first boot installs Docker and pulls the images
  default_instance_warmup   = 180
  min_elb_capacity          = 1 # on creation, wait for a healthy server before CloudFront is switched
  enabled_metrics = ["GroupInServiceInstances", "GroupDesiredCapacity", "GroupPendingInstances",
  "GroupTerminatingInstances", "GroupMinSize", "GroupMaxSize"]

  launch_template {
    id      = aws_launch_template.production.id
    version = "$Latest"
  }

  # A new launch template (for example a newer Amazon Linux image) replaces servers one at a
  # time, starting the new one before stopping the old, so production never drops below its size.
  instance_refresh {
    strategy = "Rolling"
    preferences {
      min_healthy_percentage = 100
      max_healthy_percentage = 200
      instance_warmup        = 180
    }
  }

  tag {
    key                 = "SmartCityEnv"
    value               = "production"
    propagate_at_launch = true
  }

  lifecycle {
    ignore_changes = [desired_capacity] # the scaling policy owns this
  }

  depends_on = [aws_ssm_parameter.production_tag, aws_lb_listener.production, module.fck_nat]
}

resource "aws_autoscaling_policy" "production_cpu" {
  name                   = "${local.name}-production-cpu"
  autoscaling_group_name = aws_autoscaling_group.production.name
  policy_type            = "TargetTrackingScaling"

  target_tracking_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ASGAverageCPUUtilization"
    }
    target_value = var.asg_cpu_target
  }
}

# CloudFront reaches the private load balancer the same way it reaches the staging server.
resource "aws_cloudfront_vpc_origin" "production_alb" {
  vpc_origin_endpoint_config {
    name                   = "${local.name}-production-alb"
    arn                    = aws_lb.production.arn
    http_port              = 80
    https_port             = 443
    origin_protocol_policy = "http-only"

    origin_ssl_protocols {
      items    = ["TLSv1.2"]
      quantity = 1
    }
  }
}
