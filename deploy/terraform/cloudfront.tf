# HTTPS without a domain: CloudFront gives https://<id>.cloudfront.net with AWS's certificate.
#
#   production: phone --HTTPS--> CloudFront --VPC origin (private)--> internal ALB --> 1-4 servers
#   staging:    phone --HTTPS--> CloudFront --VPC origin (private)--> original app server :8081
#
# A VPC origin reaches a private load balancer or EC2 instance inside the VPC, so no server has a
# public address. Production goes through the load balancer in autoscaling.tf; staging still goes
# straight to the original server, which saves a second load balancer.
# PriceClass_200 includes CloudFront's edge locations in Africa (Lagos, Nairobi, Johannesburg).

locals {
  environments = { production = 80, staging = 8081 }

  cache_disabled            = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad" # Managed-CachingDisabled
  cache_use_origin_headers  = "83da9c7e-98b4-4e11-a168-04f0df8e2c65" # Managed-UseOriginCacheControlHeaders
  origin_all_viewer_no_host = "b689b0a8-53d0-40ab-baf2-68738e2966ac" # Managed-AllViewerExceptHostHeader
  security_headers          = "67f7725c-6f97-4210-82d7-5512b31e9d03" # Managed-SecurityHeadersPolicy
}

# The original server. Only staging uses it now; production's origin is the load balancer.
resource "aws_cloudfront_vpc_origin" "app" {
  for_each = { staging = local.environments.staging }

  vpc_origin_endpoint_config {
    name                   = "${local.name}-${each.key}"
    arn                    = aws_instance.app.arn
    http_port              = each.value
    https_port             = 443
    origin_protocol_policy = "http-only"

    origin_ssl_protocols {
      items    = ["TLSv1.2"]
      quantity = 1
    }
  }
}

resource "aws_cloudfront_distribution" "app" {
  for_each = local.environments

  enabled         = true
  comment         = "SmartCity Accra ${each.key}"
  is_ipv6_enabled = true
  http_version    = "http2and3"
  price_class     = "PriceClass_200"

  origin {
    origin_id   = "app"
    domain_name = each.key == "production" ? aws_lb.production.dns_name : aws_instance.app.private_dns

    vpc_origin_config {
      vpc_origin_id            = each.key == "production" ? aws_cloudfront_vpc_origin.production_alb.id : aws_cloudfront_vpc_origin.app[each.key].id
      origin_keepalive_timeout = 5
      origin_read_timeout      = 60
    }
  }

  default_cache_behavior {
    target_origin_id           = "app"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD", "OPTIONS"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = local.cache_use_origin_headers
    origin_request_policy_id   = local.origin_all_viewer_no_host
    response_headers_policy_id = local.security_headers
  }

  # The API is never cached and refuses plain HTTP.
  ordered_cache_behavior {
    path_pattern               = "/api/*"
    target_origin_id           = "app"
    viewer_protocol_policy     = "https-only"
    allowed_methods            = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = local.cache_disabled
    origin_request_policy_id   = local.origin_all_viewer_no_host
    response_headers_policy_id = local.security_headers
  }

  ordered_cache_behavior {
    path_pattern             = "/health"
    target_origin_id         = "app"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = local.cache_disabled
    origin_request_policy_id = local.origin_all_viewer_no_host
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }

  tags = { Environment = each.key }
}
