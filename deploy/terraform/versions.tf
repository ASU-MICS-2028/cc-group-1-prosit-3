terraform {
  required_version = ">= 1.10"

  required_providers {
    aws     = { source = "hashicorp/aws", version = "~> 6.0" }
    archive = { source = "hashicorp/archive", version = "~> 2.7" }
    local   = { source = "hashicorp/local", version = "~> 2.5" }
  }

  # State bucket comes from ./bootstrap. use_lockfile = S3-native locking.
  backend "s3" {
    bucket       = "smartcity-tfstate-659500703236"
    key          = "main/terraform.tfstate"
    region       = "af-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

locals {
  name = "smartcity-accra"
  tags = { Project = "smartcity-accra", Team = "Godabeg", ManagedBy = "terraform" }
}

# Everything that stores or processes data lives in Cape Town.
provider "aws" {
  region = var.region
  default_tags { tags = local.tags }
}

# AWS IoT Core is not offered in af-south-1, so only the device connection runs in Ireland
# (docs/adr/0001-iot-core-in-ireland.md). Readings are forwarded to Cape Town straight away.
provider "aws" {
  alias  = "iot"
  region = var.iot_region
  default_tags { tags = local.tags }
}

data "aws_caller_identity" "current" {}
