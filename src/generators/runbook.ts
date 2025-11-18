import { Runbook, DRStrategy } from '../types';

export function generateRunbook(strategy: DRStrategy, primaryRegion: string, drRegion: string): Runbook {
  switch (strategy) {
    case DRStrategy.BACKUP_RESTORE:
      return generateBackupRestoreRunbook(primaryRegion, drRegion);
    case DRStrategy.PILOT_LIGHT:
      return generatePilotLightRunbook(primaryRegion, drRegion);
    case DRStrategy.WARM_STANDBY:
      return generateWarmStandbyRunbook(primaryRegion, drRegion);
    case DRStrategy.MULTI_SITE:
      return generateMultiSiteRunbook(primaryRegion, drRegion);
    default:
      throw new Error(`Unknown strategy: ${strategy}`);
  }
}

function generateBackupRestoreRunbook(primary: string, dr: string): Runbook {
  return {
    title: 'Disaster Recovery Runbook - Backup & Restore Strategy',
    overview: `This runbook provides step-by-step procedures for failing over from ${primary} to ${dr} using the Backup & Restore strategy. Expected RTO: 8 hours, RPO: 24 hours.`,
    prerequisites: [
      'Access to AWS Console with appropriate IAM permissions',
      'AWS CLI configured with credentials',
      'Latest RDS snapshots available in DR region',
      'Latest EBS snapshots available in DR region',
      'AMIs replicated to DR region',
      'Terraform/CloudFormation templates tested and ready',
      'Team members notified and on standby',
      'Communication channels (Slack, PagerDuty) active'
    ],
    failoverSteps: [
      {
        step: 1,
        action: 'Declare disaster and activate DR plan',
        command: '',
        expectedOutcome: 'Incident commander assigned, team assembled, stakeholders notified',
        estimatedDuration: '15 minutes'
      },
      {
        step: 2,
        action: 'Verify latest backup availability',
        command: `aws rds describe-db-snapshots --region ${dr} --query 'DBSnapshots[?starts_with(DBSnapshotIdentifier, \`prod-\`)].{ID:DBSnapshotIdentifier,Time:SnapshotCreateTime}' --output table`,
        expectedOutcome: 'List of available RDS snapshots displayed, latest snapshot identified',
        estimatedDuration: '5 minutes'
      },
      {
        step: 3,
        action: 'Restore RDS database from snapshot',
        command: `aws rds restore-db-instance-from-db-snapshot \\
  --db-instance-identifier prod-db-dr \\
  --db-snapshot-identifier <snapshot-id> \\
  --db-instance-class db.m5.large \\
  --multi-az \\
  --region ${dr}`,
        expectedOutcome: 'RDS instance restoration initiated, status shows "creating"',
        rollbackProcedure: 'Delete partially created RDS instance',
        estimatedDuration: '45-60 minutes'
      },
      {
        step: 4,
        action: 'Wait for RDS instance to be available',
        command: `aws rds wait db-instance-available --db-instance-identifier prod-db-dr --region ${dr}`,
        expectedOutcome: 'RDS instance status changes to "available"',
        estimatedDuration: '45-60 minutes'
      },
      {
        step: 5,
        action: 'Update database security groups',
        command: `aws ec2 authorize-security-group-ingress \\
  --group-id <sg-id> \\
  --protocol tcp \\
  --port 3306 \\
  --source-group <app-sg-id> \\
  --region ${dr}`,
        expectedOutcome: 'Security group rules updated, database accessible from application tier',
        estimatedDuration: '5 minutes'
      },
      {
        step: 6,
        action: 'Restore application data from S3',
        command: `aws s3 sync s3://backup-bucket-${dr}/latest/ s3://app-data-${dr}/ --region ${dr}`,
        expectedOutcome: 'Application data synchronized to DR region S3 bucket',
        estimatedDuration: '30-60 minutes'
      },
      {
        step: 7,
        action: 'Deploy infrastructure using IaC',
        command: `terraform init && terraform apply -var="region=${dr}" -auto-approve`,
        expectedOutcome: 'VPC, subnets, ALB, and Auto Scaling groups created',
        rollbackProcedure: 'Run terraform destroy',
        estimatedDuration: '20-30 minutes'
      },
      {
        step: 8,
        action: 'Launch EC2 instances from AMI',
        command: `aws autoscaling set-desired-capacity \\
  --auto-scaling-group-name prod-asg-dr \\
  --desired-capacity 3 \\
  --region ${dr}`,
        expectedOutcome: 'EC2 instances launching, becoming healthy behind ALB',
        estimatedDuration: '15-20 minutes'
      },
      {
        step: 9,
        action: 'Verify application health',
        command: `aws elbv2 describe-target-health \\
  --target-group-arn <target-group-arn> \\
  --region ${dr}`,
        expectedOutcome: 'All targets show "healthy" status',
        estimatedDuration: '10 minutes'
      },
      {
        step: 10,
        action: 'Test application functionality',
        command: 'curl https://<alb-dns-name>/health',
        expectedOutcome: 'Application responds correctly to health checks and smoke tests',
        estimatedDuration: '15-30 minutes'
      },
      {
        step: 11,
        action: 'Update Route53 DNS records',
        command: `aws route53 change-resource-record-sets \\
  --hosted-zone-id <zone-id> \\
  --change-batch file://dns-failover.json`,
        expectedOutcome: 'DNS records updated to point to DR region ALB',
        rollbackProcedure: 'Revert DNS to primary region',
        estimatedDuration: '5 minutes'
      },
      {
        step: 12,
        action: 'Wait for DNS propagation',
        command: 'dig +short yourdomain.com @8.8.8.8',
        expectedOutcome: 'DNS resolves to DR region endpoints',
        estimatedDuration: '5-60 minutes (TTL dependent)'
      },
      {
        step: 13,
        action: 'Verify end-to-end functionality',
        command: '',
        expectedOutcome: 'Users can access application, critical workflows functional',
        estimatedDuration: '30 minutes'
      },
      {
        step: 14,
        action: 'Notify stakeholders of recovery completion',
        command: '',
        expectedOutcome: 'Status page updated, stakeholders informed',
        estimatedDuration: '15 minutes'
      }
    ],
    failbackSteps: [
      {
        step: 1,
        action: 'Assess primary region readiness',
        command: '',
        expectedOutcome: 'Primary region infrastructure verified operational',
        estimatedDuration: '30 minutes'
      },
      {
        step: 2,
        action: 'Sync data from DR to primary',
        command: `aws s3 sync s3://app-data-${dr}/ s3://app-data-${primary}/`,
        expectedOutcome: 'All application data synchronized to primary region',
        estimatedDuration: '60-120 minutes'
      },
      {
        step: 3,
        action: 'Create final RDS snapshot in DR',
        command: `aws rds create-db-snapshot --db-snapshot-identifier final-snapshot-$(date +%Y%m%d) --db-instance-identifier prod-db-dr --region ${dr}`,
        expectedOutcome: 'Snapshot created with current data',
        estimatedDuration: '30-45 minutes'
      },
      {
        step: 4,
        action: 'Copy snapshot to primary region',
        command: `aws rds copy-db-snapshot --source-db-snapshot-identifier arn:aws:rds:${dr}:... --target-db-snapshot-identifier failback-snapshot --region ${primary}`,
        expectedOutcome: 'Snapshot available in primary region',
        estimatedDuration: '60-90 minutes'
      },
      {
        step: 5,
        action: 'Restore database in primary region',
        command: `aws rds restore-db-instance-from-db-snapshot --db-instance-identifier prod-db --db-snapshot-identifier failback-snapshot --region ${primary}`,
        expectedOutcome: 'Database restored in primary region',
        estimatedDuration: '45-60 minutes'
      },
      {
        step: 6,
        action: 'Deploy application infrastructure in primary',
        command: `terraform apply -var="region=${primary}" -auto-approve`,
        expectedOutcome: 'Primary infrastructure operational',
        estimatedDuration: '20-30 minutes'
      },
      {
        step: 7,
        action: 'Update Route53 to primary region',
        command: 'aws route53 change-resource-record-sets...',
        expectedOutcome: 'DNS pointing back to primary',
        estimatedDuration: '5-60 minutes'
      },
      {
        step: 8,
        action: 'Decommission DR resources',
        command: `terraform destroy -var="region=${dr}" -auto-approve`,
        expectedOutcome: 'DR resources cleaned up to save costs',
        estimatedDuration: '15-20 minutes'
      }
    ],
    troubleshooting: [
      {
        issue: 'RDS snapshot restoration fails',
        solution: 'Check snapshot status, verify subnet group exists, ensure sufficient capacity in DR region. Try with different instance class if capacity issue.'
      },
      {
        issue: 'EC2 instances fail health checks',
        solution: 'Check security groups, verify subnet routing, inspect instance user data logs, validate database connectivity'
      },
      {
        issue: 'DNS not resolving to DR region',
        solution: 'Verify Route53 record changes applied, check TTL values, use dig to test from multiple locations, consider lowering TTL before failover'
      },
      {
        issue: 'Application can\'t connect to database',
        solution: 'Verify RDS security group rules, check database endpoint in application configuration, ensure database is in available state'
      },
      {
        issue: 'S3 sync timing out',
        solution: 'Use --endpoint-url for VPC endpoint, increase timeout, sync in smaller batches, verify IAM permissions'
      }
    ],
    contacts: [
      {
        role: 'Incident Commander',
        responsibility: 'Overall coordination, stakeholder communication, go/no-go decisions'
      },
      {
        role: 'Database Administrator',
        responsibility: 'RDS restoration, data validation, performance tuning'
      },
      {
        role: 'DevOps Engineer',
        responsibility: 'Infrastructure provisioning, monitoring, automation execution'
      },
      {
        role: 'Application Owner',
        responsibility: 'Application testing, functional validation, user communication'
      },
      {
        role: 'Security Engineer',
        responsibility: 'Security group configuration, compliance verification, access management'
      }
    ]
  };
}

function generatePilotLightRunbook(primary: string, dr: string): Runbook {
  return {
    title: 'Disaster Recovery Runbook - Pilot Light Strategy',
    overview: `Failover procedures for Pilot Light DR from ${primary} to ${dr}. Expected RTO: 4 hours, RPO: 1 hour. Core infrastructure is already running in DR region.`,
    prerequisites: [
      'RDS Read Replica actively replicating in DR region',
      'Auto Scaling Groups configured with Launch Templates',
      'Route53 health checks operational',
      'Minimal EC2 instance running in DR for validation',
      'AMIs up to date in DR region',
      'S3 data replicated via CRR',
      'AWS CLI and access credentials ready'
    ],
    failoverSteps: [
      {
        step: 1,
        action: 'Activate disaster recovery plan',
        command: '',
        expectedOutcome: 'DR team assembled, incident declared',
        estimatedDuration: '10 minutes'
      },
      {
        step: 2,
        action: 'Verify read replica replication lag',
        command: `aws rds describe-db-instances --db-instance-identifier prod-db-replica --region ${dr} --query 'DBInstances[0].StatusInfos'`,
        expectedOutcome: 'Replication lag is minimal (<1 minute)',
        estimatedDuration: '5 minutes'
      },
      {
        step: 3,
        action: 'Promote RDS Read Replica to standalone',
        command: `aws rds promote-read-replica --db-instance-identifier prod-db-replica --region ${dr}`,
        expectedOutcome: 'Read replica promotion initiated',
        rollbackProcedure: 'Cannot rollback promotion, would need to recreate replica from primary',
        estimatedDuration: '5-10 minutes for initiation'
      },
      {
        step: 4,
        action: 'Wait for RDS promotion to complete',
        command: `aws rds wait db-instance-available --db-instance-identifier prod-db-replica --region ${dr}`,
        expectedOutcome: 'Database is now standalone and writable',
        estimatedDuration: '10-15 minutes'
      },
      {
        step: 5,
        action: 'Enable Multi-AZ for promoted database',
        command: `aws rds modify-db-instance --db-instance-identifier prod-db-replica --multi-az --apply-immediately --region ${dr}`,
        expectedOutcome: 'Multi-AZ deployment initiated for HA',
        estimatedDuration: '15-20 minutes'
      },
      {
        step: 6,
        action: 'Scale up Auto Scaling Group to production capacity',
        command: `aws autoscaling update-auto-scaling-group \\
  --auto-scaling-group-name prod-asg-dr \\
  --min-size 3 \\
  --max-size 10 \\
  --desired-capacity 5 \\
  --region ${dr}`,
        expectedOutcome: 'EC2 instances launching from pre-configured AMIs',
        estimatedDuration: '2 minutes for API call'
      },
      {
        step: 7,
        action: 'Monitor Auto Scaling progress',
        command: `aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names prod-asg-dr --region ${dr}`,
        expectedOutcome: 'Instances transitioning to InService state',
        estimatedDuration: '10-15 minutes'
      },
      {
        step: 8,
        action: 'Verify ALB target health',
        command: `aws elbv2 describe-target-health --target-group-arn <arn> --region ${dr} --query 'TargetHealthDescriptions[*].[Target.Id,TargetHealth.State]'`,
        expectedOutcome: 'All targets showing healthy',
        estimatedDuration: '5-10 minutes'
      },
      {
        step: 9,
        action: 'Test application endpoints',
        command: `curl -I https://<alb-endpoint>/health
curl -X POST https://<alb-endpoint>/api/test`,
        expectedOutcome: '200 OK responses, application functional',
        estimatedDuration: '15 minutes'
      },
      {
        step: 10,
        action: 'Verify S3 data availability',
        command: `aws s3 ls s3://prod-data-${dr}/ --recursive --human-readable --summarize`,
        expectedOutcome: 'All application data available',
        estimatedDuration: '5 minutes'
      },
      {
        step: 11,
        action: 'Update Route53 health check threshold',
        command: `aws route53 update-health-check --health-check-id <id> --failure-threshold 1`,
        expectedOutcome: 'Health check triggers faster failover',
        estimatedDuration: '2 minutes'
      },
      {
        step: 12,
        action: 'Manually trigger Route53 failover',
        command: `aws route53 change-resource-record-sets --hosted-zone-id <zone-id> --change-batch file://failover-to-dr.json`,
        expectedOutcome: 'DNS records updated to DR region ALB',
        estimatedDuration: '5 minutes'
      },
      {
        step: 13,
        action: 'Monitor DNS propagation',
        command: 'for i in {1..10}; do dig +short yourdomain.com @8.8.8.8; sleep 30; done',
        expectedOutcome: 'DNS resolving to DR region',
        estimatedDuration: '5-30 minutes'
      },
      {
        step: 14,
        action: 'Conduct user acceptance testing',
        command: '',
        expectedOutcome: 'Key user workflows validated',
        estimatedDuration: '30 minutes'
      },
      {
        step: 15,
        action: 'Update status page and notify users',
        command: '',
        expectedOutcome: 'Stakeholders informed of recovery',
        estimatedDuration: '10 minutes'
      }
    ],
    failbackSteps: [
      {
        step: 1,
        action: 'Verify primary region recovery',
        command: `aws ec2 describe-instances --region ${primary} --filters Name=tag:Environment,Values=production --query 'Reservations[*].Instances[*].State.Name'`,
        expectedOutcome: 'Primary infrastructure operational',
        estimatedDuration: '30 minutes'
      },
      {
        step: 2,
        action: 'Create new RDS Read Replica in primary from DR',
        command: `aws rds create-db-instance-read-replica --db-instance-identifier prod-db-primary-new --source-db-instance-identifier arn:aws:rds:${dr}:... --region ${primary}`,
        expectedOutcome: 'Reverse replication established',
        estimatedDuration: '60-90 minutes'
      },
      {
        step: 3,
        action: 'Wait for replication to catch up',
        command: `aws rds describe-db-instances --db-instance-identifier prod-db-primary-new --region ${primary}`,
        expectedOutcome: 'Replication lag <1 minute',
        estimatedDuration: '30-60 minutes'
      },
      {
        step: 4,
        action: 'Schedule maintenance window for failback',
        command: '',
        expectedOutcome: 'Users notified of brief downtime',
        estimatedDuration: '24-48 hours notice'
      },
      {
        step: 5,
        action: 'Promote primary replica and update DNS',
        command: 'aws rds promote-read-replica...',
        expectedOutcome: 'Primary region active again',
        estimatedDuration: '30-45 minutes'
      },
      {
        step: 6,
        action: 'Scale down DR region to pilot light',
        command: `aws autoscaling update-auto-scaling-group --auto-scaling-group-name prod-asg-dr --min-size 0 --desired-capacity 1 --region ${dr}`,
        expectedOutcome: 'DR returned to minimal footprint',
        estimatedDuration: '10 minutes'
      }
    ],
    troubleshooting: [
      {
        issue: 'Read replica promotion fails',
        solution: 'Check replication status, ensure no active transactions, verify IAM permissions, check for parameter group compatibility'
      },
      {
        issue: 'Auto Scaling Group not launching instances',
        solution: 'Verify AMI availability, check service limits, review launch template configuration, inspect VPC subnet capacity'
      },
      {
        issue: 'High replication lag before failover',
        solution: 'Wait for lag to decrease, check network connectivity, verify primary database load, consider forced promotion if critical'
      },
      {
        issue: 'Route53 health check not failing over',
        solution: 'Manually trigger failover, verify health check configuration, check endpoint accessibility, review alarm settings'
      }
    ],
    contacts: [
      {
        role: 'Incident Commander',
        responsibility: 'Overall DR coordination and decision-making'
      },
      {
        role: 'Database Administrator',
        responsibility: 'RDS promotion, replication management, data validation'
      },
      {
        role: 'DevOps Engineer',
        responsibility: 'Auto Scaling, infrastructure provisioning, monitoring'
      },
      {
        role: 'Network Engineer',
        responsibility: 'DNS management, load balancer configuration, traffic routing'
      }
    ]
  };
}

function generateWarmStandbyRunbook(primary: string, dr: string): Runbook {
  return {
    title: 'Disaster Recovery Runbook - Warm Standby Strategy',
    overview: `Failover procedures for Warm Standby DR from ${primary} to ${dr}. Expected RTO: 1 hour, RPO: 5 minutes. DR region runs at 50% capacity and can be scaled quickly.`,
    prerequisites: [
      'DR region running at 50% production capacity',
      'Database replication active with <5min lag',
      'Route53 health checks monitoring both regions',
      'Auto Scaling configured for rapid scale-up',
      'CloudWatch alarms and dashboards operational',
      'Load balancers healthy in both regions'
    ],
    failoverSteps: [
      {
        step: 1,
        action: 'Verify disaster and activate DR plan',
        command: '',
        expectedOutcome: 'Incident confirmed, team mobilized',
        estimatedDuration: '5 minutes'
      },
      {
        step: 2,
        action: 'Check current DR region health',
        command: `aws elbv2 describe-target-health --target-group-arn <arn> --region ${dr}`,
        expectedOutcome: 'DR environment fully operational',
        estimatedDuration: '3 minutes'
      },
      {
        step: 3,
        action: 'Verify database replication lag',
        command: `aws cloudwatch get-metric-statistics --namespace AWS/RDS --metric-name ReplicaLag --dimensions Name=DBInstanceIdentifier,Value=prod-db-dr --start-time $(date -u -d '5 min ago' +%Y-%m-%dT%H:%M:%S) --end-time $(date -u +%Y-%m-%dT%H:%M:%S) --period 60 --statistics Average --region ${dr}`,
        expectedOutcome: 'Replication lag under 5 minutes',
        estimatedDuration: '2 minutes'
      },
      {
        step: 4,
        action: 'If replication OK, promote DR database',
        command: `aws rds promote-read-replica --db-instance-identifier prod-db-dr --region ${dr}`,
        expectedOutcome: 'Database promotion initiated',
        estimatedDuration: '2 minutes (initiation)'
      },
      {
        step: 5,
        action: 'Scale DR Auto Scaling to 100% capacity',
        command: `aws autoscaling set-desired-capacity --auto-scaling-group-name prod-asg-dr --desired-capacity 10 --region ${dr}`,
        expectedOutcome: 'Additional instances launching',
        estimatedDuration: '15-20 minutes to full capacity'
      },
      {
        step: 6,
        action: 'Monitor scaling progress',
        command: `watch -n 10 "aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names prod-asg-dr --region ${dr} --query 'AutoScalingGroups[0].[DesiredCapacity,CurrentCapacity]'"`,
        expectedOutcome: 'Capacity increasing to desired state',
        estimatedDuration: '15 minutes'
      },
      {
        step: 7,
        action: 'Verify all targets healthy',
        command: `aws elbv2 describe-target-health --target-group-arn <arn> --region ${dr} --query 'TargetHealthDescriptions[?TargetHealth.State!=\`healthy\`]'`,
        expectedOutcome: 'Empty result (all targets healthy)',
        estimatedDuration: '5 minutes'
      },
      {
        step: 8,
        action: 'Run smoke tests on DR environment',
        command: `./scripts/smoke-test.sh https://<dr-alb-endpoint>`,
        expectedOutcome: 'All critical endpoints responding correctly',
        estimatedDuration: '10 minutes'
      },
      {
        step: 9,
        action: 'Trigger Route53 automatic failover',
        command: `# Automatic based on health checks, or manual:
aws route53 change-resource-record-sets --hosted-zone-id <id> --change-batch file://failover.json`,
        expectedOutcome: 'DNS failing over to DR region',
        estimatedDuration: '2-5 minutes'
      },
      {
        step: 10,
        action: 'Monitor DNS propagation',
        command: 'watch -n 5 "dig +short yourdomain.com @8.8.8.8 @1.1.1.1"',
        expectedOutcome: 'DNS resolving to DR region ALB',
        estimatedDuration: '5-15 minutes'
      },
      {
        step: 11,
        action: 'Monitor application metrics',
        command: '',
        expectedOutcome: 'Traffic successfully serving from DR region',
        estimatedDuration: '15 minutes'
      },
      {
        step: 12,
        action: 'Validate end-user experience',
        command: '',
        expectedOutcome: 'Users able to access application normally',
        estimatedDuration: '15 minutes'
      },
      {
        step: 13,
        action: 'Update status page and communications',
        command: '',
        expectedOutcome: 'Stakeholders and users notified',
        estimatedDuration: '10 minutes'
      }
    ],
    failbackSteps: [
      {
        step: 1,
        action: 'Confirm primary region fully recovered',
        command: `aws cloudwatch describe-alarms --region ${primary} --state-value ALARM`,
        expectedOutcome: 'No active alarms in primary region',
        estimatedDuration: '20 minutes'
      },
      {
        step: 2,
        action: 'Establish reverse replication (DR to Primary)',
        command: `aws rds create-db-instance-read-replica --db-instance-identifier prod-db-primary --source-db-instance-identifier arn:aws:rds:${dr}:...`,
        expectedOutcome: 'Primary database replicating from DR',
        estimatedDuration: '60 minutes'
      },
      {
        step: 3,
        action: 'Bring primary region to warm standby',
        command: `aws autoscaling set-desired-capacity --auto-scaling-group-name prod-asg-primary --desired-capacity 5 --region ${primary}`,
        expectedOutcome: 'Primary at 50% capacity, ready for failback',
        estimatedDuration: '20 minutes'
      },
      {
        step: 4,
        action: 'Schedule planned failback window',
        command: '',
        expectedOutcome: 'Maintenance window communicated to users',
        estimatedDuration: '24-48 hours notice'
      },
      {
        step: 5,
        action: 'Execute failback during maintenance window',
        command: 'aws route53 change-resource-record-sets...',
        expectedOutcome: 'Traffic returned to primary region',
        estimatedDuration: '30 minutes'
      },
      {
        step: 6,
        action: 'Scale primary to 100%, DR back to 50%',
        command: `aws autoscaling set-desired-capacity --auto-scaling-group-name prod-asg-primary --desired-capacity 10 --region ${primary}
aws autoscaling set-desired-capacity --auto-scaling-group-name prod-asg-dr --desired-capacity 5 --region ${dr}`,
        expectedOutcome: 'Normal warm standby configuration restored',
        estimatedDuration: '20 minutes'
      }
    ],
    troubleshooting: [
      {
        issue: 'Database promotion taking too long',
        solution: 'Check for long-running transactions, verify no replication backlog, consider connection termination if critical'
      },
      {
        issue: 'Auto Scaling not reaching desired capacity',
        solution: 'Check EC2 service limits, verify instance type availability, review scaling policies, check for failed instances'
      },
      {
        issue: 'Some targets failing health checks',
        solution: 'Review application logs, check database connectivity, verify security group rules, inspect instance system logs'
      },
      {
        issue: 'High latency in DR region',
        solution: 'Check CloudWatch metrics, verify database connection pooling, review cache hit rates, inspect network path'
      }
    ],
    contacts: [
      {
        role: 'Incident Commander',
        responsibility: 'DR execution oversight and stakeholder communication'
      },
      {
        role: 'Database Administrator',
        responsibility: 'Database failover and data integrity validation'
      },
      {
        role: 'SRE Lead',
        responsibility: 'Infrastructure scaling and monitoring'
      },
      {
        role: 'Application Team Lead',
        responsibility: 'Application validation and user impact assessment'
      }
    ]
  };
}

function generateMultiSiteRunbook(primary: string, dr: string): Runbook {
  return {
    title: 'Disaster Recovery Runbook - Multi-Site Active-Active Strategy',
    overview: `Traffic management procedures for Multi-Site Active-Active between ${primary} and ${dr}. Expected RTO: ~0 (automatic), RPO: ~0. Both regions serve production traffic.`,
    prerequisites: [
      'Both regions at 100% production capacity',
      'Aurora Global Database with sub-second replication',
      'DynamoDB Global Tables operational',
      'AWS Global Accelerator routing traffic',
      'Route53 latency-based routing configured',
      'CloudWatch cross-region dashboards active',
      'X-Ray distributed tracing enabled'
    ],
    failoverSteps: [
      {
        step: 1,
        action: 'Detect regional degradation',
        command: '',
        expectedOutcome: 'Automated alarms detect issue in primary region',
        estimatedDuration: '1-2 minutes (automatic)'
      },
      {
        step: 2,
        action: 'Verify automatic failover occurred',
        command: `aws globalaccelerator describe-accelerator --accelerator-arn <arn> --query 'Accelerator.IpSets[*].IpFamily'`,
        expectedOutcome: 'Global Accelerator routing traffic away from degraded region',
        estimatedDuration: '30 seconds (automatic)'
      },
      {
        step: 3,
        action: 'Confirm traffic shift in CloudWatch',
        command: `aws cloudwatch get-metric-statistics --namespace AWS/ApplicationELB --metric-name RequestCount --dimensions Name=LoadBalancer,Value=app/${dr}-alb/* --region ${dr} --statistics Sum --period 60 --start-time $(date -u -d '10 min ago' +%Y-%m-%dT%H:%M:%S) --end-time $(date -u +%Y-%m-%dT%H:%M:%S)`,
        expectedOutcome: 'Request count increased in healthy region',
        estimatedDuration: '2 minutes'
      },
      {
        step: 4,
        action: 'Verify Aurora Global Database status',
        command: `aws rds describe-global-clusters --global-cluster-identifier prod-global-cluster`,
        expectedOutcome: 'Secondary region ready for promotion if needed',
        estimatedDuration: '2 minutes'
      },
      {
        step: 5,
        action: 'Check DynamoDB Global Table replication',
        command: `aws dynamodb describe-table --table-name prod-sessions --query 'Table.Replicas[*].[RegionName,ReplicaStatus]'`,
        expectedOutcome: 'All replicas active and synchronized',
        estimatedDuration: '2 minutes'
      },
      {
        step: 6,
        action: 'Monitor application error rates',
        command: `aws cloudwatch get-metric-statistics --namespace AWS/ApplicationELB --metric-name HTTPCode_Target_5XX_Count --region ${dr} --statistics Sum --period 60 --start-time $(date -u -d '5 min ago' +%Y-%m-%dT%H:%M:%S) --end-time $(date -u +%Y-%m-%dT%H:%M:%S)`,
        expectedOutcome: 'Error rates within acceptable thresholds',
        estimatedDuration: '3 minutes'
      },
      {
        step: 7,
        action: 'Assess if manual intervention needed',
        command: '',
        expectedOutcome: 'Determine if Aurora promotion required for write operations',
        estimatedDuration: '5 minutes'
      },
      {
        step: 8,
        action: 'If needed, promote Aurora secondary to primary',
        command: `aws rds failover-global-cluster --global-cluster-identifier prod-global-cluster --target-db-cluster-identifier ${dr}-cluster`,
        expectedOutcome: 'DR region becomes primary for writes',
        rollbackProcedure: 'Reverse promotion when primary recovers',
        estimatedDuration: '60 seconds'
      },
      {
        step: 9,
        action: 'Verify write operations functioning',
        command: './scripts/test-write-operations.sh',
        expectedOutcome: 'Write operations successful in promoted region',
        estimatedDuration: '5 minutes'
      },
      {
        step: 10,
        action: 'Update status page',
        command: '',
        expectedOutcome: 'Users informed of regional failover (if noticeable)',
        estimatedDuration: '5 minutes'
      },
      {
        step: 11,
        action: 'Monitor X-Ray for latency impacts',
        command: '',
        expectedOutcome: 'Cross-region latency within acceptable ranges',
        estimatedDuration: '10 minutes'
      },
      {
        step: 12,
        action: 'Continuous monitoring and assessment',
        command: '',
        expectedOutcome: 'System stable with traffic on healthy region',
        estimatedDuration: 'Ongoing'
      }
    ],
    failbackSteps: [
      {
        step: 1,
        action: 'Verify primary region full recovery',
        command: `aws cloudwatch describe-alarms --region ${primary} --state-value ALARM --query 'MetricAlarms[*].[AlarmName,StateValue]'`,
        expectedOutcome: 'No critical alarms in primary region',
        estimatedDuration: '15 minutes'
      },
      {
        step: 2,
        action: 'Confirm Aurora cluster health in primary',
        command: `aws rds describe-db-clusters --db-cluster-identifier ${primary}-cluster --region ${primary}`,
        expectedOutcome: 'Cluster status is available',
        estimatedDuration: '5 minutes'
      },
      {
        step: 3,
        action: 'Verify replication lag is minimal',
        command: `aws rds describe-global-clusters --global-cluster-identifier prod-global-cluster --query 'GlobalClusters[0].GlobalClusterMembers[*].[DBClusterArn,IsWriter]'`,
        expectedOutcome: 'Replication synchronized across regions',
        estimatedDuration: '5 minutes'
      },
      {
        step: 4,
        action: 'Gradually shift traffic back to primary',
        command: `aws globalaccelerator update-endpoint-group --endpoint-group-arn <primary-group-arn> --traffic-dial-percentage 50`,
        expectedOutcome: '50% traffic routing to primary',
        estimatedDuration: '10 minutes'
      },
      {
        step: 5,
        action: 'Monitor primary region performance',
        command: '',
        expectedOutcome: 'Primary handling load without issues',
        estimatedDuration: '30 minutes'
      },
      {
        step: 6,
        action: 'Increase traffic to primary to 100%',
        command: `aws globalaccelerator update-endpoint-group --endpoint-group-arn <primary-group-arn> --traffic-dial-percentage 100`,
        expectedOutcome: 'Full traffic restored to primary region',
        estimatedDuration: '10 minutes'
      },
      {
        step: 7,
        action: 'Promote primary Aurora cluster if needed',
        command: `aws rds failover-global-cluster --global-cluster-identifier prod-global-cluster --target-db-cluster-identifier ${primary}-cluster`,
        expectedOutcome: 'Primary region is primary writer again',
        estimatedDuration: '60 seconds'
      },
      {
        step: 8,
        action: 'Verify normal operations restored',
        command: '',
        expectedOutcome: 'System operating in normal multi-region active-active mode',
        estimatedDuration: '30 minutes'
      }
    ],
    troubleshooting: [
      {
        issue: 'Aurora Global Database promotion fails',
        solution: 'Check cluster status, verify no pending maintenance, ensure RPO is acceptable, review replication topology, contact AWS Support if needed'
      },
      {
        issue: 'DynamoDB Global Table showing conflicts',
        solution: 'Review conflict resolution settings, check timestamp synchronization, investigate concurrent write patterns, implement application-level conflict handling'
      },
      {
        issue: 'Global Accelerator not routing correctly',
        solution: 'Verify endpoint health checks, review traffic dial settings, check endpoint group configuration, validate listener configuration'
      },
      {
        issue: 'Increased latency after failover',
        solution: 'Review CloudFront cache hit rates, check database query performance, verify connection pooling, inspect cross-region call patterns'
      },
      {
        issue: 'Write conflicts in distributed system',
        solution: 'Implement versioning, use conditional writes, employ distributed locks (DynamoDB), implement event sourcing pattern'
      }
    ],
    contacts: [
      {
        role: 'Site Reliability Engineer (On-Call)',
        responsibility: 'First response, initial assessment, escalation'
      },
      {
        role: 'Database SRE',
        responsibility: 'Aurora Global Database management, data consistency validation'
      },
      {
        role: 'Network Engineer',
        responsibility: 'Global Accelerator, Route53, cross-region connectivity'
      },
      {
        role: 'Application Architect',
        responsibility: 'Distributed system consistency, application-level failover logic'
      },
      {
        role: 'AWS TAM (Technical Account Manager)',
        responsibility: 'AWS Support escalation, service limit increases'
      }
    ]
  };
}
