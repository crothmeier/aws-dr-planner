import { ChecklistItem, DRStrategy } from '../types';

export function generateImplementationChecklist(strategy: DRStrategy): ChecklistItem[] {
  switch (strategy) {
    case DRStrategy.BACKUP_RESTORE:
      return backupRestoreChecklist();
    case DRStrategy.PILOT_LIGHT:
      return pilotLightChecklist();
    case DRStrategy.WARM_STANDBY:
      return warmStandbyChecklist();
    case DRStrategy.MULTI_SITE:
      return multiSiteChecklist();
    default:
      return [];
  }
}

function backupRestoreChecklist(): ChecklistItem[] {
  return [
    {
      phase: 'Phase 1: Planning',
      task: 'Define RTO/RPO requirements',
      description: 'Document business requirements for recovery time and recovery point objectives',
      estimatedTime: '2-4 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 1: Planning',
      task: 'Select DR region',
      description: 'Choose secondary AWS region considering latency, compliance, and data residency',
      estimatedTime: '1-2 hours',
      awsServices: ['AWS Regions']
    },
    {
      phase: 'Phase 2: Backup Configuration',
      task: 'Configure RDS automated backups',
      description: 'Enable automated backups with appropriate retention period (7-35 days)',
      estimatedTime: '1 hour',
      awsServices: ['RDS']
    },
    {
      phase: 'Phase 2: Backup Configuration',
      task: 'Setup cross-region RDS snapshot copy',
      description: 'Configure automated snapshot copying to DR region',
      estimatedTime: '2 hours',
      awsServices: ['RDS', 'AWS Backup']
    },
    {
      phase: 'Phase 2: Backup Configuration',
      task: 'Configure EBS snapshot lifecycle',
      description: 'Create Data Lifecycle Manager policies for EBS volume snapshots',
      estimatedTime: '2 hours',
      awsServices: ['EBS', 'DLM']
    },
    {
      phase: 'Phase 2: Backup Configuration',
      task: 'Setup S3 cross-region replication',
      description: 'Enable CRR for application data and static assets',
      estimatedTime: '2-3 hours',
      awsServices: ['S3']
    },
    {
      phase: 'Phase 3: AMI Management',
      task: 'Create golden AMIs',
      description: 'Build and test AMIs with pre-configured application stack',
      estimatedTime: '4-6 hours',
      awsServices: ['EC2']
    },
    {
      phase: 'Phase 3: AMI Management',
      task: 'Setup AMI replication',
      description: 'Copy AMIs to DR region and establish automated copying process',
      estimatedTime: '2 hours',
      awsServices: ['EC2']
    },
    {
      phase: 'Phase 4: Infrastructure as Code',
      task: 'Create IaC templates',
      description: 'Develop Terraform/CloudFormation templates for DR infrastructure',
      estimatedTime: '8-16 hours',
      awsServices: ['CloudFormation', 'Terraform']
    },
    {
      phase: 'Phase 4: Infrastructure as Code',
      task: 'Document recovery procedures',
      description: 'Create detailed runbook for disaster recovery execution',
      estimatedTime: '4-6 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 5: Testing',
      task: 'Perform test recovery',
      description: 'Execute full DR drill in isolated environment',
      estimatedTime: '4-8 hours',
      awsServices: ['All']
    },
    {
      phase: 'Phase 5: Testing',
      task: 'Validate RTO/RPO',
      description: 'Measure actual recovery times and data loss',
      estimatedTime: '2-4 hours',
      awsServices: ['CloudWatch']
    },
    {
      phase: 'Phase 6: Monitoring',
      task: 'Setup backup monitoring',
      description: 'Configure CloudWatch alarms for backup failures',
      estimatedTime: '2-3 hours',
      awsServices: ['CloudWatch', 'SNS']
    },
    {
      phase: 'Phase 6: Monitoring',
      task: 'Create operational dashboard',
      description: 'Build dashboard showing backup status and DR readiness',
      estimatedTime: '3-4 hours',
      awsServices: ['CloudWatch']
    }
  ];
}

function pilotLightChecklist(): ChecklistItem[] {
  return [
    {
      phase: 'Phase 1: Planning',
      task: 'Architecture design review',
      description: 'Design pilot light architecture with core components identified',
      estimatedTime: '4-8 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 1: Planning',
      task: 'Determine core vs non-core components',
      description: 'Identify which components must run continuously in DR region',
      estimatedTime: '2-4 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 2: Database Replication',
      task: 'Setup RDS Read Replica',
      description: 'Create cross-region read replica for primary database',
      estimatedTime: '2-4 hours',
      dependencies: ['Database backup configured'],
      awsServices: ['RDS']
    },
    {
      phase: 'Phase 2: Database Replication',
      task: 'Configure replication monitoring',
      description: 'Setup CloudWatch alarms for replication lag',
      estimatedTime: '2 hours',
      awsServices: ['RDS', 'CloudWatch']
    },
    {
      phase: 'Phase 3: Core Infrastructure',
      task: 'Deploy minimal EC2 instance',
      description: 'Launch small instance in DR region for testing',
      estimatedTime: '1-2 hours',
      awsServices: ['EC2', 'VPC']
    },
    {
      phase: 'Phase 3: Core Infrastructure',
      task: 'Setup VPC in DR region',
      description: 'Create VPC with same network architecture as primary',
      estimatedTime: '3-4 hours',
      awsServices: ['VPC']
    },
    {
      phase: 'Phase 3: Core Infrastructure',
      task: 'Configure security groups',
      description: 'Replicate security group rules to DR region',
      estimatedTime: '2-3 hours',
      awsServices: ['VPC', 'Security Groups']
    },
    {
      phase: 'Phase 4: Auto Scaling Setup',
      task: 'Create launch templates',
      description: 'Define launch templates with latest AMI references',
      estimatedTime: '2-3 hours',
      awsServices: ['EC2']
    },
    {
      phase: 'Phase 4: Auto Scaling Setup',
      task: 'Configure Auto Scaling Groups',
      description: 'Setup ASGs with min=0, ready to scale on failover',
      estimatedTime: '3-4 hours',
      awsServices: ['Auto Scaling']
    },
    {
      phase: 'Phase 5: DNS and Load Balancing',
      task: 'Setup Route53 health checks',
      description: 'Configure health checks for primary region endpoints',
      estimatedTime: '2 hours',
      awsServices: ['Route53']
    },
    {
      phase: 'Phase 5: DNS and Load Balancing',
      task: 'Configure failover routing',
      description: 'Setup Route53 failover routing policy',
      estimatedTime: '2-3 hours',
      dependencies: ['Health checks configured'],
      awsServices: ['Route53']
    },
    {
      phase: 'Phase 5: DNS and Load Balancing',
      task: 'Deploy Application Load Balancer',
      description: 'Create ALB in DR region (can be in stopped state)',
      estimatedTime: '2 hours',
      awsServices: ['ALB']
    },
    {
      phase: 'Phase 6: Data Sync',
      task: 'Configure S3 replication',
      description: 'Enable CRR for all application data buckets',
      estimatedTime: '2-3 hours',
      awsServices: ['S3']
    },
    {
      phase: 'Phase 6: Data Sync',
      task: 'Setup EBS volume preparation',
      description: 'Pre-create and maintain EBS volumes from snapshots',
      estimatedTime: '3-4 hours',
      awsServices: ['EBS']
    },
    {
      phase: 'Phase 7: Automation',
      task: 'Create failover automation scripts',
      description: 'Develop scripts to automate failover process',
      estimatedTime: '8-12 hours',
      awsServices: ['Lambda', 'Systems Manager']
    },
    {
      phase: 'Phase 7: Automation',
      task: 'Build failover runbook',
      description: 'Document step-by-step failover and failback procedures',
      estimatedTime: '4-6 hours',
      awsServices: ['Systems Manager']
    },
    {
      phase: 'Phase 8: Testing',
      task: 'Perform failover drill',
      description: 'Execute controlled failover to DR region',
      estimatedTime: '4-6 hours',
      awsServices: ['All']
    },
    {
      phase: 'Phase 8: Testing',
      task: 'Test scaling capabilities',
      description: 'Verify Auto Scaling can reach full capacity',
      estimatedTime: '2-4 hours',
      awsServices: ['Auto Scaling', 'CloudWatch']
    },
    {
      phase: 'Phase 8: Testing',
      task: 'Validate failback procedures',
      description: 'Test returning to primary region after recovery',
      estimatedTime: '4-6 hours',
      awsServices: ['All']
    }
  ];
}

function warmStandbyChecklist(): ChecklistItem[] {
  return [
    {
      phase: 'Phase 1: Planning',
      task: 'Design active-passive architecture',
      description: 'Plan warm standby with reduced capacity specifications',
      estimatedTime: '6-10 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 2: Network Infrastructure',
      task: 'Setup VPC in DR region',
      description: 'Create mirror VPC architecture with subnets, route tables',
      estimatedTime: '4-6 hours',
      awsServices: ['VPC']
    },
    {
      phase: 'Phase 2: Network Infrastructure',
      task: 'Configure VPC peering/Transit Gateway',
      description: 'Establish connectivity between regions if needed',
      estimatedTime: '3-4 hours',
      awsServices: ['VPC', 'Transit Gateway']
    },
    {
      phase: 'Phase 3: Compute Layer',
      task: 'Deploy reduced-capacity compute',
      description: 'Launch 50% capacity in DR region with Auto Scaling',
      estimatedTime: '4-6 hours',
      awsServices: ['EC2', 'Auto Scaling']
    },
    {
      phase: 'Phase 3: Compute Layer',
      task: 'Configure Application Load Balancers',
      description: 'Setup ALBs in both regions with health checks',
      estimatedTime: '3-4 hours',
      awsServices: ['ALB']
    },
    {
      phase: 'Phase 3: Compute Layer',
      task: 'Setup Auto Scaling policies',
      description: 'Configure scaling to 100% capacity on failover trigger',
      estimatedTime: '3-4 hours',
      awsServices: ['Auto Scaling', 'CloudWatch']
    },
    {
      phase: 'Phase 4: Database Layer',
      task: 'Deploy RDS Multi-AZ in DR',
      description: 'Create fully functional RDS instance in DR region',
      estimatedTime: '3-4 hours',
      awsServices: ['RDS']
    },
    {
      phase: 'Phase 4: Database Layer',
      task: 'Configure database replication',
      description: 'Setup near real-time replication (Aurora Global Database or logical replication)',
      estimatedTime: '4-6 hours',
      dependencies: ['RDS instances deployed'],
      awsServices: ['RDS', 'Aurora']
    },
    {
      phase: 'Phase 4: Database Layer',
      task: 'Test database promotion',
      description: 'Verify read replica can be promoted to primary',
      estimatedTime: '2-3 hours',
      awsServices: ['RDS']
    },
    {
      phase: 'Phase 5: Storage and Data',
      task: 'Setup S3 bi-directional replication',
      description: 'Configure two-way CRR for application data',
      estimatedTime: '2-3 hours',
      awsServices: ['S3']
    },
    {
      phase: 'Phase 5: Storage and Data',
      task: 'Configure EBS volumes',
      description: 'Maintain synchronized EBS volumes in DR region',
      estimatedTime: '3-4 hours',
      awsServices: ['EBS']
    },
    {
      phase: 'Phase 6: DNS and Traffic Management',
      task: 'Setup Route53 health checks',
      description: 'Configure comprehensive health checks for primary region',
      estimatedTime: '2-3 hours',
      awsServices: ['Route53']
    },
    {
      phase: 'Phase 6: DNS and Traffic Management',
      task: 'Configure failover routing',
      description: 'Setup automatic DNS failover with health check triggers',
      estimatedTime: '2-3 hours',
      awsServices: ['Route53']
    },
    {
      phase: 'Phase 6: DNS and Traffic Management',
      task: 'Test DNS propagation',
      description: 'Verify DNS failover timing and propagation',
      estimatedTime: '2 hours',
      awsServices: ['Route53']
    },
    {
      phase: 'Phase 7: Monitoring and Alerting',
      task: 'Deploy CloudWatch dashboards',
      description: 'Create dashboards for both regions',
      estimatedTime: '4-6 hours',
      awsServices: ['CloudWatch']
    },
    {
      phase: 'Phase 7: Monitoring and Alerting',
      task: 'Configure CloudWatch alarms',
      description: 'Setup alarms for health checks, replication lag, capacity',
      estimatedTime: '4-5 hours',
      awsServices: ['CloudWatch', 'SNS']
    },
    {
      phase: 'Phase 7: Monitoring and Alerting',
      task: 'Setup incident response workflow',
      description: 'Configure SNS topics, PagerDuty/Opsgenie integration',
      estimatedTime: '3-4 hours',
      awsServices: ['SNS', 'EventBridge']
    },
    {
      phase: 'Phase 8: Automation',
      task: 'Create failover Lambda functions',
      description: 'Build automated failover orchestration',
      estimatedTime: '12-16 hours',
      awsServices: ['Lambda', 'Step Functions']
    },
    {
      phase: 'Phase 8: Automation',
      task: 'Develop capacity scaling automation',
      description: 'Scripts to scale DR region to full capacity',
      estimatedTime: '6-8 hours',
      awsServices: ['Lambda', 'Auto Scaling']
    },
    {
      phase: 'Phase 9: Testing and Validation',
      task: 'Conduct failover drill',
      description: 'Full failover test during maintenance window',
      estimatedTime: '6-8 hours',
      awsServices: ['All']
    },
    {
      phase: 'Phase 9: Testing and Validation',
      task: 'Validate performance under load',
      description: 'Load testing in DR region at full capacity',
      estimatedTime: '4-6 hours',
      awsServices: ['CloudWatch']
    },
    {
      phase: 'Phase 9: Testing and Validation',
      task: 'Test failback procedures',
      description: 'Verify smooth transition back to primary',
      estimatedTime: '6-8 hours',
      awsServices: ['All']
    },
    {
      phase: 'Phase 10: Documentation',
      task: 'Create operational runbooks',
      description: 'Detailed procedures for failover, failback, and troubleshooting',
      estimatedTime: '8-12 hours',
      awsServices: ['Systems Manager']
    }
  ];
}

function multiSiteChecklist(): ChecklistItem[] {
  return [
    {
      phase: 'Phase 1: Planning and Design',
      task: 'Design multi-region architecture',
      description: 'Plan active-active architecture with data consistency strategy',
      estimatedTime: '12-20 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 1: Planning and Design',
      task: 'Define data residency requirements',
      description: 'Document compliance and data sovereignty constraints',
      estimatedTime: '4-6 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 1: Planning and Design',
      task: 'Choose consistency model',
      description: 'Decide on eventual vs strong consistency requirements',
      estimatedTime: '4-6 hours',
      awsServices: ['N/A']
    },
    {
      phase: 'Phase 2: Global Network',
      task: 'Setup AWS Global Accelerator',
      description: 'Configure global static anycast IPs for traffic routing',
      estimatedTime: '3-4 hours',
      awsServices: ['Global Accelerator']
    },
    {
      phase: 'Phase 2: Global Network',
      task: 'Deploy Transit Gateway per region',
      description: 'Create Transit Gateways for inter-region connectivity',
      estimatedTime: '4-6 hours',
      awsServices: ['Transit Gateway']
    },
    {
      phase: 'Phase 2: Global Network',
      task: 'Configure VPCs in all regions',
      description: 'Deploy identical VPC architecture across regions',
      estimatedTime: '6-8 hours',
      awsServices: ['VPC']
    },
    {
      phase: 'Phase 3: Compute Infrastructure',
      task: 'Deploy full capacity in Region 1',
      description: 'Launch production workload at 100% capacity',
      estimatedTime: '6-8 hours',
      awsServices: ['EC2', 'Auto Scaling']
    },
    {
      phase: 'Phase 3: Compute Infrastructure',
      task: 'Deploy full capacity in Region 2',
      description: 'Mirror production workload in second region',
      estimatedTime: '6-8 hours',
      awsServices: ['EC2', 'Auto Scaling']
    },
    {
      phase: 'Phase 3: Compute Infrastructure',
      task: 'Configure cross-region Auto Scaling',
      description: 'Setup coordinated scaling policies across regions',
      estimatedTime: '4-6 hours',
      awsServices: ['Auto Scaling', 'CloudWatch']
    },
    {
      phase: 'Phase 4: Database Layer',
      task: 'Deploy Aurora Global Database',
      description: 'Setup Aurora with cross-region replication (<1s lag)',
      estimatedTime: '4-6 hours',
      awsServices: ['Aurora']
    },
    {
      phase: 'Phase 4: Database Layer',
      task: 'Configure DynamoDB Global Tables',
      description: 'Setup multi-region DynamoDB for session/state management',
      estimatedTime: '3-4 hours',
      awsServices: ['DynamoDB']
    },
    {
      phase: 'Phase 4: Database Layer',
      task: 'Implement write conflict resolution',
      description: 'Setup conflict resolution for concurrent writes',
      estimatedTime: '8-12 hours',
      awsServices: ['DynamoDB', 'Lambda']
    },
    {
      phase: 'Phase 5: Caching Layer',
      task: 'Deploy ElastiCache in both regions',
      description: 'Setup Redis/Memcached clusters per region',
      estimatedTime: '4-6 hours',
      awsServices: ['ElastiCache']
    },
    {
      phase: 'Phase 5: Caching Layer',
      task: 'Configure cache synchronization',
      description: 'Implement cache invalidation across regions',
      estimatedTime: '6-8 hours',
      awsServices: ['ElastiCache', 'Lambda']
    },
    {
      phase: 'Phase 6: Storage and CDN',
      task: 'Setup S3 with CRR',
      description: 'Configure bi-directional cross-region replication',
      estimatedTime: '3-4 hours',
      awsServices: ['S3']
    },
    {
      phase: 'Phase 6: Storage and CDN',
      task: 'Deploy CloudFront distribution',
      description: 'Setup global CDN with multi-origin configuration',
      estimatedTime: '4-6 hours',
      awsServices: ['CloudFront']
    },
    {
      phase: 'Phase 7: Traffic Management',
      task: 'Configure Route53 latency routing',
      description: 'Setup geo-proximity and latency-based routing',
      estimatedTime: '3-4 hours',
      awsServices: ['Route53']
    },
    {
      phase: 'Phase 7: Traffic Management',
      task: 'Setup health checks per region',
      description: 'Configure comprehensive health monitoring',
      estimatedTime: '3-4 hours',
      awsServices: ['Route53', 'CloudWatch']
    },
    {
      phase: 'Phase 7: Traffic Management',
      task: 'Configure Application Load Balancers',
      description: 'Deploy ALBs in all regions with cross-zone enabled',
      estimatedTime: '4-5 hours',
      awsServices: ['ALB']
    },
    {
      phase: 'Phase 8: Observability',
      task: 'Deploy centralized logging',
      description: 'Setup CloudWatch Logs aggregation across regions',
      estimatedTime: '6-8 hours',
      awsServices: ['CloudWatch Logs']
    },
    {
      phase: 'Phase 8: Observability',
      task: 'Configure distributed tracing',
      description: 'Implement X-Ray for cross-region request tracing',
      estimatedTime: '6-8 hours',
      awsServices: ['X-Ray']
    },
    {
      phase: 'Phase 8: Observability',
      task: 'Build global dashboards',
      description: 'Create unified view of all regions',
      estimatedTime: '8-10 hours',
      awsServices: ['CloudWatch', 'Grafana']
    },
    {
      phase: 'Phase 9: Data Consistency',
      task: 'Implement distributed transactions',
      description: 'Handle multi-region write consistency',
      estimatedTime: '16-24 hours',
      awsServices: ['Step Functions', 'Lambda']
    },
    {
      phase: 'Phase 9: Data Consistency',
      task: 'Setup event sourcing',
      description: 'Implement event-driven architecture for data sync',
      estimatedTime: '16-24 hours',
      awsServices: ['EventBridge', 'Kinesis', 'SQS']
    },
    {
      phase: 'Phase 10: Testing',
      task: 'Chaos engineering tests',
      description: 'Simulate regional failures and validate failover',
      estimatedTime: '12-16 hours',
      awsServices: ['FIS - Fault Injection Simulator']
    },
    {
      phase: 'Phase 10: Testing',
      task: 'Load testing across regions',
      description: 'Validate performance under global load distribution',
      estimatedTime: '8-12 hours',
      awsServices: ['CloudWatch']
    },
    {
      phase: 'Phase 10: Testing',
      task: 'Data consistency validation',
      description: 'Verify data integrity across all regions',
      estimatedTime: '8-12 hours',
      awsServices: ['DynamoDB', 'Aurora']
    },
    {
      phase: 'Phase 11: Operations',
      task: 'Create operational runbooks',
      description: 'Document procedures for all operational scenarios',
      estimatedTime: '16-24 hours',
      awsServices: ['Systems Manager']
    },
    {
      phase: 'Phase 11: Operations',
      task: 'Setup automated remediation',
      description: 'Implement self-healing and auto-remediation',
      estimatedTime: '12-16 hours',
      awsServices: ['Lambda', 'Systems Manager', 'EventBridge']
    }
  ];
}
