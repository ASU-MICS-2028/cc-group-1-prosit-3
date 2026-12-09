# PostgreSQL for the API's live state (bins, corridors, feeders, subscriptions, audit log).
# Production and staging are two databases on this one instance (smartcity, smartcity_staging);
# EF Core creates its database on first start.
#
# Timestream is not offered in af-south-1, so readings are stored here with time columns and
# in the S3 data lake for history (docs/adr/0001-iot-core-in-ireland.md).
#
# The master password is generated and rotated by RDS in Secrets Manager; the app server reads
# it at deploy time and it is never in Terraform variables or Git.
#
# deletion_protection is off on purpose (HealthConnect lesson: it blocked teardown). A final
# snapshot is still taken on destroy.

resource "aws_db_subnet_group" "main" {
  name       = local.name
  subnet_ids = aws_subnet.db[*].id
}

resource "aws_db_parameter_group" "main" {
  name   = "${local.name}-pg17"
  family = "postgres17"

  parameter {
    name  = "rds.force_ssl"
    value = "1"
  }

  parameter {
    name  = "log_min_duration_statement"
    value = "1000" # log queries slower than 1 s
  }
}

resource "aws_db_instance" "main" {
  identifier     = "${local.name}-db"
  engine         = "postgres"
  engine_version = "17"
  instance_class = var.db_instance_class

  db_name                     = "smartcity"
  username                    = "smartcity_admin"
  manage_master_user_password = true

  allocated_storage     = 20
  max_allocated_storage = 50
  storage_type          = "gp3"
  storage_encrypted     = true

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.database.id]
  parameter_group_name   = aws_db_parameter_group.main.name
  publicly_accessible    = false
  multi_az               = false

  backup_retention_period    = 3
  auto_minor_version_upgrade = true
  apply_immediately          = true

  performance_insights_enabled = true

  deletion_protection       = false
  skip_final_snapshot       = false
  final_snapshot_identifier = "${local.name}-db-final"
}
