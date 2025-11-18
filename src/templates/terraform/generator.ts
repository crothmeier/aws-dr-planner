import { DRStrategy, ApplicationType } from '../../types';

export function generateTerraformTemplate(
  strategy: DRStrategy,
  appType: ApplicationType,
  primaryRegion: string,
  drRegion: string
): string {
  const header = `# AWS Disaster Recovery Terraform Configuration
# Strategy: ${strategy.toUpperCase().replace(/_/g, ' ')}
# Application Type: ${appType}
# Primary Region: ${primaryRegion}
# DR Region: ${drRegion}
# Generated: ${new Date().toISOString()}

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Backend configuration - update with your state storage
  # backend "s3" {
  #   bucket = "your-terraform-state-bucket"
  #   key    = "dr/terraform.tfstate"
  #   region = "${primaryRegion}"
  #   dynamodb_table = "terraform-locks"
  #   encrypt = true
  # }
}

# Provider configurations
provider "aws" {
  region = var.primary_region
  alias  = "primary"
}

provider "aws" {
  region = var.dr_region
  alias  = "dr"
}

# Variables
variable "primary_region" {
  description = "Primary AWS region"
  type        = string
  default     = "${primaryRegion}"
}

variable "dr_region" {
  description = "Disaster recovery AWS region"
  type        = string
  default     = "${drRegion}"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "production"
}

variable "project_name" {
  description = "Project name for resource naming"
  type        = string
  default     = "myapp"
}

`;

  switch (strategy) {
    case DRStrategy.BACKUP_RESTORE:
      return header + generateBackupRestoreTerraform(primaryRegion, drRegion);
    case DRStrategy.PILOT_LIGHT:
      return header + generatePilotLightTerraform(primaryRegion, drRegion);
    case DRStrategy.WARM_STANDBY:
      return header + generateWarmStandbyTerraform(primaryRegion, drRegion);
    case DRStrategy.MULTI_SITE:
      return header + generateMultiSiteTerraform(primaryRegion, drRegion);
    default:
      return header + '# Unknown strategy';
  }
}

function generateBackupRestoreTerraform(primary: string, dr: string): string {
  return `
# ============================================================================
# BACKUP & RESTORE STRATEGY
# ============================================================================

# Primary Region Resources
# ============================================================================

# VPC in Primary Region
module "vpc_primary" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  providers = {
    aws = aws.primary
  }

  name = "\${var.project_name}-vpc-primary"
  cidr = "10.0.0.0/16"

  azs             = ["\${var.primary_region}a", "\${var.primary_region}b", "\${var.primary_region}c"]
  private_subnets = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24", "10.0.103.0/24"]
  database_subnets = ["10.0.201.0/24", "10.0.202.0/24"]

  enable_nat_gateway = true
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Environment = var.environment
    Strategy    = "backup-restore"
  }
}

# RDS Database in Primary Region with Automated Backups
resource "aws_db_instance" "primary" {
  provider = aws.primary

  identifier     = "\${var.project_name}-db-primary"
  engine         = "mysql"
  engine_version = "8.0"
  instance_class = "db.m5.large"

  allocated_storage     = 100
  max_allocated_storage = 1000
  storage_type          = "gp3"
  storage_encrypted     = true

  db_subnet_group_name   = aws_db_subnet_group.primary.name
  vpc_security_group_ids = [aws_security_group.rds_primary.id]

  # Backup Configuration - Critical for Backup & Restore
  backup_retention_period = 35  # Maximum retention
  backup_window          = "03:00-04:00"
  maintenance_window     = "mon:04:00-mon:05:00"

  # Enable automated snapshots copy to DR region
  copy_tags_to_snapshot = true

  # Multi-AZ for HA in primary region
  multi_az = true

  skip_final_snapshot = false
  final_snapshot_identifier = "\${var.project_name}-final-snapshot"

  tags = {
    Name        = "\${var.project_name}-db-primary"
    Environment = var.environment
    Backup      = "true"
  }
}

resource "aws_db_subnet_group" "primary" {
  provider = aws.primary

  name       = "\${var.project_name}-db-subnet-primary"
  subnet_ids = module.vpc_primary.database_subnets

  tags = {
    Name = "\${var.project_name}-db-subnet-primary"
  }
}

# Security Group for RDS
resource "aws_security_group" "rds_primary" {
  provider = aws.primary

  name_prefix = "\${var.project_name}-rds-"
  vpc_id      = module.vpc_primary.vpc_id

  ingress {
    from_port   = 3306
    to_port     = 3306
    protocol    = "tcp"
    cidr_blocks = module.vpc_primary.private_subnets_cidr_blocks
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# S3 Bucket for Application Data in Primary Region
resource "aws_s3_bucket" "primary_data" {
  provider = aws.primary

  bucket = "\${var.project_name}-data-\${var.primary_region}"

  tags = {
    Name        = "\${var.project_name}-data"
    Environment = var.environment
  }
}

resource "aws_s3_bucket_versioning" "primary_data" {
  provider = aws.primary

  bucket = aws_s3_bucket.primary_data.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Cross-Region Replication for S3
resource "aws_s3_bucket" "dr_backup" {
  provider = aws.dr

  bucket = "\${var.project_name}-backup-\${var.dr_region}"

  tags = {
    Name        = "\${var.project_name}-backup"
    Environment = var.environment
  }
}

resource "aws_s3_bucket_versioning" "dr_backup" {
  provider = aws.dr

  bucket = aws_s3_bucket.dr_backup.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_replication_configuration" "primary_to_dr" {
  provider = aws.primary

  depends_on = [aws_s3_bucket_versioning.primary_data]

  role   = aws_iam_role.replication.arn
  bucket = aws_s3_bucket.primary_data.id

  rule {
    id     = "replicate-all"
    status = "Enabled"

    destination {
      bucket        = aws_s3_bucket.dr_backup.arn
      storage_class = "STANDARD_IA"
    }
  }
}

# IAM Role for S3 Replication
resource "aws_iam_role" "replication" {
  provider = aws.primary

  name = "\${var.project_name}-s3-replication-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "s3.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy" "replication" {
  provider = aws.primary

  role = aws_iam_role.replication.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = [
          "s3:GetReplicationConfiguration",
          "s3:ListBucket"
        ]
        Effect = "Allow"
        Resource = [
          aws_s3_bucket.primary_data.arn
        ]
      },
      {
        Action = [
          "s3:GetObjectVersionForReplication",
          "s3:GetObjectVersionAcl"
        ]
        Effect = "Allow"
        Resource = [
          "\${aws_s3_bucket.primary_data.arn}/*"
        ]
      },
      {
        Action = [
          "s3:ReplicateObject",
          "s3:ReplicateDelete"
        ]
        Effect = "Allow"
        Resource = [
          "\${aws_s3_bucket.dr_backup.arn}/*"
        ]
      }
    ]
  })
}

# AWS Backup for Automated Backup Management
resource "aws_backup_vault" "primary" {
  provider = aws.primary

  name = "\${var.project_name}-backup-vault"
}

resource "aws_backup_plan" "daily" {
  provider = aws.primary

  name = "\${var.project_name}-daily-backup"

  rule {
    rule_name         = "daily_backup"
    target_vault_name = aws_backup_vault.primary.name
    schedule          = "cron(0 2 * * ? *)"  # 2 AM daily

    lifecycle {
      delete_after = 35
    }

    copy_action {
      destination_vault_arn = aws_backup_vault.dr.arn

      lifecycle {
        delete_after = 35
      }
    }
  }
}

resource "aws_backup_vault" "dr" {
  provider = aws.dr

  name = "\${var.project_name}-backup-vault-dr"
}

# Data Lifecycle Manager for EBS Snapshots
resource "aws_dlm_lifecycle_policy" "ebs_snapshots" {
  provider = aws.primary

  description        = "EBS Snapshot policy for disaster recovery"
  execution_role_arn = aws_iam_role.dlm.arn
  state              = "ENABLED"

  policy_details {
    resource_types = ["VOLUME"]

    schedule {
      name = "Daily snapshots"

      create_rule {
        interval      = 24
        interval_unit = "HOURS"
        times         = ["03:00"]
      }

      retain_rule {
        count = 14
      }

      copy_tags = true

      cross_region_copy_rule {
        target    = var.dr_region
        encrypted = true

        retain_rule {
          interval      = 14
          interval_unit = "DAYS"
        }
      }
    }

    target_tags = {
      Backup = "true"
    }
  }
}

resource "aws_iam_role" "dlm" {
  provider = aws.primary

  name = "\${var.project_name}-dlm-lifecycle-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "dlm.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "dlm" {
  provider = aws.primary

  role       = aws_iam_role.dlm.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSDataLifecycleManagerServiceRole"
}

# CloudWatch Alarms for Backup Monitoring
resource "aws_cloudwatch_metric_alarm" "backup_failure" {
  provider = aws.primary

  alarm_name          = "\${var.project_name}-backup-failure"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "BackupJobsFailed"
  namespace           = "AWS/Backup"
  period              = "300"
  statistic           = "Sum"
  threshold           = "0"
  alarm_description   = "Alert when backup jobs fail"
  treat_missing_data  = "notBreaching"
}

# Outputs
output "primary_db_endpoint" {
  description = "Primary database endpoint"
  value       = aws_db_instance.primary.endpoint
}

output "primary_s3_bucket" {
  description = "Primary S3 bucket name"
  value       = aws_s3_bucket.primary_data.id
}

output "dr_s3_backup_bucket" {
  description = "DR S3 backup bucket name"
  value       = aws_s3_bucket.dr_backup.id
}

output "backup_vault_primary" {
  description = "Primary backup vault name"
  value       = aws_backup_vault.primary.name
}

output "backup_vault_dr" {
  description = "DR backup vault name"
  value       = aws_backup_vault.dr.name
}
`;
}

function generatePilotLightTerraform(primary: string, dr: string): string {
  return `
# ============================================================================
# PILOT LIGHT STRATEGY
# ============================================================================

# VPC in Primary Region
module "vpc_primary" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  providers = {
    aws = aws.primary
  }

  name = "\${var.project_name}-vpc-primary"
  cidr = "10.0.0.0/16"

  azs             = ["\${var.primary_region}a", "\${var.primary_region}b", "\${var.primary_region}c"]
  private_subnets = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24", "10.0.103.0/24"]
  database_subnets = ["10.0.201.0/24", "10.0.202.0/24"]

  enable_nat_gateway = true
  enable_dns_hostnames = true
}

# VPC in DR Region (mirror of primary)
module "vpc_dr" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  providers = {
    aws = aws.dr
  }

  name = "\${var.project_name}-vpc-dr"
  cidr = "10.1.0.0/16"

  azs             = ["\${var.dr_region}a", "\${var.dr_region}b", "\${var.dr_region}c"]
  private_subnets = ["10.1.1.0/24", "10.1.2.0/24", "10.1.3.0/24"]
  public_subnets  = ["10.1.101.0/24", "10.1.102.0/24", "10.1.103.0/24"]
  database_subnets = ["10.1.201.0/24", "10.1.202.0/24"]

  enable_nat_gateway = true
  enable_dns_hostnames = true
}

# ============================================================================
# DATABASE LAYER - RDS with Read Replica
# ============================================================================

# Primary RDS Instance
resource "aws_db_instance" "primary" {
  provider = aws.primary

  identifier     = "\${var.project_name}-db-primary"
  engine         = "mysql"
  engine_version = "8.0"
  instance_class = "db.m5.large"

  allocated_storage     = 100
  storage_type          = "gp3"
  storage_encrypted     = true

  db_subnet_group_name   = aws_db_subnet_group.primary.name
  vpc_security_group_ids = [aws_security_group.rds_primary.id]

  backup_retention_period = 7
  multi_az               = true

  tags = {
    Name = "\${var.project_name}-db-primary"
  }
}

# Read Replica in DR Region (Core of Pilot Light)
resource "aws_db_instance" "dr_replica" {
  provider = aws.dr

  identifier     = "\${var.project_name}-db-dr-replica"
  replicate_source_db = aws_db_instance.primary.arn

  instance_class = "db.m5.large"

  # Replica configuration
  auto_minor_version_upgrade = true
  publicly_accessible        = false

  vpc_security_group_ids = [aws_security_group.rds_dr.id]

  tags = {
    Name = "\${var.project_name}-db-dr-replica"
    Role = "pilot-light-replica"
  }
}

resource "aws_db_subnet_group" "primary" {
  provider   = aws.primary
  name       = "\${var.project_name}-db-subnet-primary"
  subnet_ids = module.vpc_primary.database_subnets
}

resource "aws_db_subnet_group" "dr" {
  provider   = aws.dr
  name       = "\${var.project_name}-db-subnet-dr"
  subnet_ids = module.vpc_dr.database_subnets
}

resource "aws_security_group" "rds_primary" {
  provider = aws.primary
  name_prefix = "\${var.project_name}-rds-primary-"
  vpc_id      = module.vpc_primary.vpc_id

  ingress {
    from_port   = 3306
    to_port     = 3306
    protocol    = "tcp"
    cidr_blocks = module.vpc_primary.private_subnets_cidr_blocks
  }
}

resource "aws_security_group" "rds_dr" {
  provider = aws.dr
  name_prefix = "\${var.project_name}-rds-dr-"
  vpc_id      = module.vpc_dr.vpc_id

  ingress {
    from_port   = 3306
    to_port     = 3306
    protocol    = "tcp"
    cidr_blocks = module.vpc_dr.private_subnets_cidr_blocks
  }
}

# ============================================================================
# AUTO SCALING - DR Region (Pilot Light - Min=0)
# ============================================================================

# Launch Template for DR Region
resource "aws_launch_template" "dr" {
  provider = aws.dr

  name_prefix   = "\${var.project_name}-dr-"
  image_id      = var.ami_id_dr  # Pre-configured AMI
  instance_type = "t3.large"

  vpc_security_group_ids = [aws_security_group.app_dr.id]

  iam_instance_profile {
    name = aws_iam_instance_profile.app_dr.name
  }

  user_data = base64encode(templatefile("\${path.module}/user_data.sh", {
    db_endpoint = aws_db_instance.dr_replica.endpoint
    region      = var.dr_region
  }))

  tag_specifications {
    resource_type = "instance"
    tags = {
      Name = "\${var.project_name}-dr-instance"
      Role = "pilot-light"
    }
  }
}

# Auto Scaling Group (starts at min=0, ready to scale)
resource "aws_autoscaling_group" "dr" {
  provider = aws.dr

  name                = "\${var.project_name}-asg-dr"
  vpc_zone_identifier = module.vpc_dr.private_subnets
  target_group_arns   = [aws_lb_target_group.dr.arn]

  min_size         = 0  # Pilot Light - no instances running
  max_size         = 10
  desired_capacity = 0  # Start at zero

  launch_template {
    id      = aws_launch_template.dr.id
    version = "$Latest"
  }

  health_check_type         = "ELB"
  health_check_grace_period = 300

  tag {
    key                 = "Name"
    value               = "\${var.project_name}-dr-instance"
    propagate_at_launch = true
  }
}

# Application Load Balancer in DR (ready but not serving traffic)
resource "aws_lb" "dr" {
  provider = aws.dr

  name               = "\${var.project_name}-alb-dr"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_dr.id]
  subnets            = module.vpc_dr.public_subnets
}

resource "aws_lb_target_group" "dr" {
  provider = aws.dr

  name     = "\${var.project_name}-tg-dr"
  port     = 80
  protocol = "HTTP"
  vpc_id   = module.vpc_dr.vpc_id

  health_check {
    enabled             = true
    healthy_threshold   = 2
    interval            = 30
    matcher             = "200"
    path                = "/health"
    timeout             = 5
    unhealthy_threshold = 2
  }
}

resource "aws_lb_listener" "dr" {
  provider = aws.dr

  load_balancer_arn = aws_lb.dr.arn
  port              = "80"
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.dr.arn
  }
}

resource "aws_security_group" "alb_dr" {
  provider = aws.dr

  name_prefix = "\${var.project_name}-alb-dr-"
  vpc_id      = module.vpc_dr.vpc_id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "app_dr" {
  provider = aws.dr

  name_prefix = "\${var.project_name}-app-dr-"
  vpc_id      = module.vpc_dr.vpc_id

  ingress {
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    security_groups = [aws_security_group.alb_dr.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_iam_instance_profile" "app_dr" {
  provider = aws.dr

  name = "\${var.project_name}-app-dr-profile"
  role = aws_iam_role.app_dr.name
}

resource "aws_iam_role" "app_dr" {
  provider = aws.dr

  name = "\${var.project_name}-app-dr-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "ec2.amazonaws.com"
      }
    }]
  })
}

# ============================================================================
# ROUTE 53 - Failover Routing
# ============================================================================

resource "aws_route53_health_check" "primary" {
  fqdn              = aws_lb.primary.dns_name  # Assuming you have primary ALB
  port              = 80
  type              = "HTTP"
  resource_path     = "/health"
  failure_threshold = "3"
  request_interval  = "30"

  tags = {
    Name = "\${var.project_name}-primary-health"
  }
}

# Note: You'll need to create Route53 hosted zone and records
# Example failover configuration:
resource "aws_route53_record" "primary" {
  zone_id = var.route53_zone_id
  name    = "app.example.com"
  type    = "A"

  set_identifier = "primary"

  failover_routing_policy {
    type = "PRIMARY"
  }

  alias {
    name                   = aws_lb.primary.dns_name
    zone_id                = aws_lb.primary.zone_id
    evaluate_target_health = true
  }

  health_check_id = aws_route53_health_check.primary.id
}

resource "aws_route53_record" "dr" {
  zone_id = var.route53_zone_id
  name    = "app.example.com"
  type    = "A"

  set_identifier = "dr"

  failover_routing_policy {
    type = "SECONDARY"
  }

  alias {
    name                   = aws_lb.dr.dns_name
    zone_id                = aws_lb.dr.zone_id
    evaluate_target_health = false
  }
}

# CloudWatch Alarms for Replication Lag
resource "aws_cloudwatch_metric_alarm" "replication_lag" {
  provider = aws.dr

  alarm_name          = "\${var.project_name}-replication-lag"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "ReplicaLag"
  namespace           = "AWS/RDS"
  period              = "60"
  statistic           = "Average"
  threshold           = "300"  # 5 minutes
  alarm_description   = "Alert when replication lag exceeds 5 minutes"

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.dr_replica.id
  }
}

# Variables
variable "ami_id_dr" {
  description = "AMI ID for DR region instances"
  type        = string
}

variable "route53_zone_id" {
  description = "Route53 hosted zone ID"
  type        = string
}

# Outputs
output "dr_alb_dns" {
  value = aws_lb.dr.dns_name
}

output "dr_replica_endpoint" {
  value = aws_db_instance.dr_replica.endpoint
}

output "dr_asg_name" {
  value = aws_autoscaling_group.dr.name
}
`;
}

function generateWarmStandbyTerraform(primary: string, dr: string): string {
  return `
# ============================================================================
# WARM STANDBY STRATEGY
# ============================================================================
# DR region runs at ~50% capacity and can scale to 100% quickly

# Complete infrastructure similar to Pilot Light but with active instances
# Key difference: ASG min_size > 0, desired_capacity = 50% of production

# [VPC configuration similar to Pilot Light - reuse code above]

# Auto Scaling Group in DR - Running at 50% capacity
resource "aws_autoscaling_group" "dr" {
  provider = aws.dr

  name                = "\${var.project_name}-asg-dr"
  vpc_zone_identifier = module.vpc_dr.private_subnets
  target_group_arns   = [aws_lb_target_group.dr.arn]

  min_size         = 3   # 50% of production capacity
  max_size         = 10  # Can scale to 100%
  desired_capacity = 5   # Running at 50%

  launch_template {
    id      = aws_launch_template.dr.id
    version = "$Latest"
  }

  health_check_type         = "ELB"
  health_check_grace_period = 300

  # Scale-up policy for failover
  tag {
    key                 = "Name"
    value               = "\${var.project_name}-dr-warm-standby"
    propagate_at_launch = true
  }
}

# Auto Scaling Policy to scale to 100% on alarm
resource "aws_autoscaling_policy" "scale_to_full" {
  provider = aws.dr

  name                   = "\${var.project_name}-scale-to-full"
  scaling_adjustment     = 5  # Add 5 instances
  adjustment_type        = "ChangeInCapacity"
  cooldown               = 300
  autoscaling_group_name = aws_autoscaling_group.dr.name
}

# CloudWatch Alarm to trigger scale-up
resource "aws_cloudwatch_metric_alarm" "failover_trigger" {
  provider = aws.dr

  alarm_name          = "\${var.project_name}-failover-trigger"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "RequestCountPerTarget"
  namespace           = "AWS/ApplicationELB"
  period              = "60"
  statistic           = "Sum"
  threshold           = "1000"  # Adjust based on your traffic
  alarm_description   = "Scale DR to full capacity during failover"

  alarm_actions = [aws_autoscaling_policy.scale_to_full.arn]

  dimensions = {
    TargetGroup  = aws_lb_target_group.dr.arn_suffix
    LoadBalancer = aws_lb.dr.arn_suffix
  }
}

# RDS in DR region - fully active (not just read replica)
resource "aws_db_instance" "dr" {
  provider = aws.dr

  identifier     = "\${var.project_name}-db-dr"
  replicate_source_db = aws_db_instance.primary.arn

  instance_class = "db.m5.large"
  multi_az       = true  # Full HA in DR region

  publicly_accessible = false

  tags = {
    Name = "\${var.project_name}-db-dr-warm-standby"
  }
}

# Additional monitoring for warm standby
resource "aws_cloudwatch_dashboard" "dr_monitoring" {
  provider = aws.dr

  dashboard_name = "\${var.project_name}-dr-dashboard"

  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric"
        properties = {
          metrics = [
            ["AWS/ApplicationELB", "TargetResponseTime", { stat = "Average" }],
            [".", "RequestCount", { stat = "Sum" }],
            ["AWS/RDS", "DatabaseConnections", { stat = "Sum" }],
            [".", "CPUUtilization", { stat = "Average" }]
          ]
          period = 300
          stat   = "Average"
          region = var.dr_region
          title  = "DR Region Health"
        }
      }
    ]
  })
}
`;
}

function generateMultiSiteTerraform(primary: string, dr: string): string {
  return `
# ============================================================================
# MULTI-SITE ACTIVE-ACTIVE STRATEGY
# ============================================================================
# Both regions run at 100% capacity with active traffic routing

# Aurora Global Database for multi-region
resource "aws_rds_global_cluster" "main" {
  global_cluster_identifier = "\${var.project_name}-global"
  engine                    = "aurora-mysql"
  engine_version            = "8.0.mysql_aurora.3.02.0"
  database_name             = var.database_name
  storage_encrypted         = true
}

# Primary Aurora Cluster
resource "aws_rds_cluster" "primary" {
  provider = aws.primary

  cluster_identifier        = "\${var.project_name}-cluster-primary"
  engine                    = aws_rds_global_cluster.main.engine
  engine_version            = aws_rds_global_cluster.main.engine_version
  global_cluster_identifier = aws_rds_global_cluster.main.id

  master_username = var.db_username
  master_password = var.db_password

  db_subnet_group_name   = aws_db_subnet_group.primary.name
  vpc_security_group_ids = [aws_security_group.rds_primary.id]

  backup_retention_period = 7
  preferred_backup_window = "03:00-04:00"
}

resource "aws_rds_cluster_instance" "primary" {
  provider = aws.primary
  count    = 2

  identifier         = "\${var.project_name}-instance-primary-\${count.index}"
  cluster_identifier = aws_rds_cluster.primary.id
  instance_class     = "db.r5.large"
  engine             = aws_rds_cluster.primary.engine
  engine_version     = aws_rds_cluster.primary.engine_version
}

# Secondary Aurora Cluster (DR Region)
resource "aws_rds_cluster" "secondary" {
  provider = aws.dr

  cluster_identifier        = "\${var.project_name}-cluster-secondary"
  engine                    = aws_rds_global_cluster.main.engine
  engine_version            = aws_rds_global_cluster.main.engine_version
  global_cluster_identifier = aws_rds_global_cluster.main.id

  db_subnet_group_name   = aws_db_subnet_group.dr.name
  vpc_security_group_ids = [aws_security_group.rds_dr.id]

  depends_on = [aws_rds_cluster_instance.primary]
}

resource "aws_rds_cluster_instance" "secondary" {
  provider = aws.dr
  count    = 2

  identifier         = "\${var.project_name}-instance-secondary-\${count.index}"
  cluster_identifier = aws_rds_cluster.secondary.id
  instance_class     = "db.r5.large"
  engine             = aws_rds_cluster.secondary.engine
  engine_version     = aws_rds_cluster.secondary.engine_version
}

# DynamoDB Global Table for session management
resource "aws_dynamodb_table" "sessions_primary" {
  provider = aws.primary

  name             = "\${var.project_name}-sessions"
  billing_mode     = "PAY_PER_REQUEST"
  hash_key         = "SessionId"
  stream_enabled   = true
  stream_view_type = "NEW_AND_OLD_IMAGES"

  attribute {
    name = "SessionId"
    type = "S"
  }

  replica {
    region_name = var.dr_region
  }

  tags = {
    Name = "\${var.project_name}-sessions-global"
  }
}

# AWS Global Accelerator for global traffic routing
resource "aws_globalaccelerator_accelerator" "main" {
  name            = "\${var.project_name}-accelerator"
  ip_address_type = "IPV4"
  enabled         = true

  attributes {
    flow_logs_enabled   = true
    flow_logs_s3_bucket = aws_s3_bucket.flow_logs.id
    flow_logs_s3_prefix = "flow-logs/"
  }
}

resource "aws_globalaccelerator_listener" "main" {
  accelerator_arn = aws_globalaccelerator_accelerator.main.id
  protocol        = "TCP"

  port_range {
    from_port = 80
    to_port   = 80
  }

  port_range {
    from_port = 443
    to_port   = 443
  }
}

# Endpoint group for primary region
resource "aws_globalaccelerator_endpoint_group" "primary" {
  listener_arn = aws_globalaccelerator_listener.main.id

  endpoint_group_region = var.primary_region
  traffic_dial_percentage = 100

  endpoint_configuration {
    endpoint_id = aws_lb.primary.arn
    weight      = 100
  }

  health_check_interval_seconds = 30
  health_check_path            = "/health"
  health_check_port            = 80
  health_check_protocol        = "HTTP"
  threshold_count              = 3
}

# Endpoint group for DR region
resource "aws_globalaccelerator_endpoint_group" "secondary" {
  listener_arn = aws_globalaccelerator_listener.main.id

  endpoint_group_region = var.dr_region
  traffic_dial_percentage = 100

  endpoint_configuration {
    endpoint_id = aws_lb.dr.arn
    weight      = 100
  }

  health_check_interval_seconds = 30
  health_check_path            = "/health"
  health_check_port            = 80
  health_check_protocol        = "HTTP"
  threshold_count              = 3
}

# Auto Scaling Groups at 100% capacity in both regions
resource "aws_autoscaling_group" "primary" {
  provider = aws.primary

  name                = "\${var.project_name}-asg-primary"
  vpc_zone_identifier = module.vpc_primary.private_subnets
  target_group_arns   = [aws_lb_target_group.primary.arn]

  min_size         = 5
  max_size         = 20
  desired_capacity = 10  # Full production capacity

  launch_template {
    id      = aws_launch_template.primary.id
    version = "$Latest"
  }

  health_check_type         = "ELB"
  health_check_grace_period = 300
}

resource "aws_autoscaling_group" "dr" {
  provider = aws.dr

  name                = "\${var.project_name}-asg-dr"
  vpc_zone_identifier = module.vpc_dr.private_subnets
  target_group_arns   = [aws_lb_target_group.dr.arn]

  min_size         = 5
  max_size         = 20
  desired_capacity = 10  # Full production capacity

  launch_template {
    id      = aws_launch_template.dr.id
    version = "$Latest"
  }

  health_check_type         = "ELB"
  health_check_grace_period = 300
}

# S3 bucket for Global Accelerator flow logs
resource "aws_s3_bucket" "flow_logs" {
  provider = aws.primary

  bucket = "\${var.project_name}-ga-flow-logs"
}

# CloudWatch Synthetics for continuous monitoring
resource "aws_synthetics_canary" "primary" {
  provider = aws.primary

  name                 = "\${var.project_name}-canary-primary"
  artifact_s3_location = "s3://\${aws_s3_bucket.monitoring.id}/canary"
  execution_role_arn   = aws_iam_role.canary.arn
  handler              = "apiCanaryBlueprint.handler"
  zip_file             = "canary.zip"
  runtime_version      = "syn-nodejs-puppeteer-4.0"

  schedule {
    expression = "rate(5 minutes)"
  }
}

# Variables
variable "db_username" {
  description = "Database master username"
  type        = string
  sensitive   = true
}

variable "db_password" {
  description = "Database master password"
  type        = string
  sensitive   = true
}

variable "database_name" {
  description = "Database name"
  type        = string
  default     = "appdb"
}

# Outputs
output "global_accelerator_dns" {
  value = aws_globalaccelerator_accelerator.main.dns_name
}

output "primary_aurora_endpoint" {
  value = aws_rds_cluster.primary.endpoint
}

output "secondary_aurora_endpoint" {
  value = aws_rds_cluster.secondary.endpoint
}

output "dynamodb_table_name" {
  value = aws_dynamodb_table.sessions_primary.name
}
`;
}
