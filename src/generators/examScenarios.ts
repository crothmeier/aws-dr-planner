import { ExamScenario, DRStrategy } from '../types';

export const EXAM_SCENARIOS: ExamScenario[] = [
  {
    scenario: 'A company needs to backup their production database daily with the ability to restore within 24 hours. They have a limited budget of $200/month for DR.',
    requirements: {
      rto: '24 hours',
      rpo: '24 hours',
      constraint: 'Limited budget'
    },
    correctStrategy: DRStrategy.BACKUP_RESTORE,
    explanation: 'Backup & Restore is the most cost-effective strategy for this scenario. With daily backups and 24-hour RTO/RPO requirements, this meets the business needs while staying within the limited budget. Automated snapshots to S3 provide durability and cross-region replication ensures data availability.',
    awsServicesUsed: [
      'Amazon RDS Automated Backups',
      'Amazon S3 (backup storage)',
      'AWS Backup',
      'EBS Snapshots',
      'Data Lifecycle Manager (DLM)',
      'CloudWatch (monitoring)'
    ]
  },
  {
    scenario: 'An e-commerce platform requires minimal downtime during disasters but can tolerate up to 1 hour of data loss. They need to recover within 4 hours and have a moderate budget.',
    requirements: {
      rto: '4 hours',
      rpo: '1 hour',
      constraint: 'Moderate budget, critical business hours'
    },
    correctStrategy: DRStrategy.PILOT_LIGHT,
    explanation: 'Pilot Light strategy is ideal here. The RDS Read Replica in the DR region provides continuous replication (meeting the 1-hour RPO), while the pre-configured infrastructure can be scaled up within 4 hours (meeting RTO). This is more cost-effective than Warm Standby since only core components run continuously.',
    awsServicesUsed: [
      'Amazon RDS Read Replicas (cross-region)',
      'Amazon EC2 Auto Scaling',
      'Application Load Balancer',
      'Route53 Health Checks and Failover',
      'AWS Systems Manager (automation)',
      'CloudWatch Alarms'
    ]
  },
  {
    scenario: 'A financial services application must maintain near real-time data synchronization and recover within 1 hour. Data loss cannot exceed 5 minutes. Budget is substantial.',
    requirements: {
      rto: '1 hour',
      rpo: '5 minutes',
      constraint: 'Financial compliance, high availability needs'
    },
    correctStrategy: DRStrategy.WARM_STANDBY,
    explanation: 'Warm Standby provides the right balance for this scenario. Running at reduced capacity (50%) in the DR region keeps costs reasonable while maintaining near real-time replication for the 5-minute RPO. The environment can scale to full capacity within the 1-hour RTO requirement. This is more cost-effective than Multi-Site while meeting strict compliance requirements.',
    awsServicesUsed: [
      'Amazon RDS Multi-AZ with Read Replica',
      'Amazon Aurora (with cross-region replication)',
      'Auto Scaling Groups (50% capacity in DR)',
      'Application Load Balancer (both regions)',
      'Route53 Latency-based Routing',
      'CloudWatch (comprehensive monitoring)',
      'AWS Config (compliance)'
    ]
  },
  {
    scenario: 'A global SaaS platform serves customers worldwide and cannot afford any downtime or data loss. They need automatic failover with zero manual intervention.',
    requirements: {
      rto: 'Near-zero (automatic)',
      rpo: 'Zero (no data loss)',
      constraint: 'Mission-critical, global users, highest availability'
    },
    correctStrategy: DRStrategy.MULTI_SITE,
    explanation: 'Multi-Site Active-Active is the only strategy that meets zero RTO/RPO requirements. Both regions serve production traffic simultaneously, with Aurora Global Database providing synchronous replication for zero data loss. Global Accelerator automatically routes traffic away from failed regions. This is the most expensive option but necessary for mission-critical global applications.',
    awsServicesUsed: [
      'AWS Global Accelerator',
      'Amazon Aurora Global Database',
      'DynamoDB Global Tables',
      'Application Load Balancer (all regions)',
      'Auto Scaling (100% capacity all regions)',
      'Route53 Geo-proximity Routing',
      'CloudFront (CDN)',
      'AWS X-Ray (distributed tracing)',
      'ElastiCache (multi-region)'
    ]
  },
  {
    scenario: 'A media company stores large video files (10TB+) and needs to ensure they can recover from regional disasters. Recovery can take up to a week, but data must not be lost.',
    requirements: {
      rto: '1 week',
      rpo: '24 hours',
      constraint: 'Large data volumes, archival workload'
    },
    correctStrategy: DRStrategy.BACKUP_RESTORE,
    explanation: 'For large archival data with relaxed RTO requirements, Backup & Restore is ideal. S3 Cross-Region Replication handles large volumes efficiently. The long RTO allows time for data restoration without needing expensive standby infrastructure. Consider S3 Glacier for even lower costs if RTO can be extended.',
    awsServicesUsed: [
      'Amazon S3 (with CRR)',
      'S3 Glacier (for archival)',
      'S3 Lifecycle Policies',
      'AWS DataSync (for large transfers)',
      'S3 Inventory (tracking)',
      'S3 Object Lock (compliance)'
    ]
  },
  {
    scenario: 'A healthcare application must comply with HIPAA and requires 99.9% availability. Database failover must be tested quarterly and data replication lag must be under 1 minute.',
    requirements: {
      rto: '2 hours',
      rpo: '1 minute',
      constraint: 'HIPAA compliance, regular DR testing required'
    },
    correctStrategy: DRStrategy.WARM_STANDBY,
    explanation: 'Warm Standby meets HIPAA requirements with encryption at rest and in transit, while providing sub-minute replication lag. The active DR environment enables quarterly testing without impacting production. The 2-hour RTO is achievable by scaling the standby environment to full capacity. This supports compliance auditing and regular DR drills.',
    awsServicesUsed: [
      'Amazon RDS (encrypted)',
      'Aurora with cross-region replication',
      'AWS KMS (encryption keys)',
      'VPC with private subnets',
      'CloudTrail (audit logging)',
      'AWS Config (compliance monitoring)',
      'GuardDuty (threat detection)',
      'AWS Audit Manager'
    ]
  },
  {
    scenario: 'A startup has a web application with 1000 users and wants basic DR protection. They can accept 12 hours of downtime and up to 48 hours of data loss. Budget is under $150/month.',
    requirements: {
      rto: '12 hours',
      rpo: '48 hours',
      constraint: 'Very limited budget, non-critical workload'
    },
    correctStrategy: DRStrategy.BACKUP_RESTORE,
    explanation: 'Backup & Restore is perfect for startups with budget constraints. Automated daily backups to S3 with infrequent access tier reduces costs significantly. The relaxed RTO/RPO requirements mean infrastructure can be provisioned on-demand during a disaster. Focus budget on development rather than expensive standby resources.',
    awsServicesUsed: [
      'Amazon RDS Automated Backups',
      'S3 Standard-IA (backup storage)',
      'CloudFormation (IaC for quick provisioning)',
      'Route53 (DNS management)',
      'CloudWatch (basic monitoring)'
    ]
  },
  {
    scenario: 'An online gaming platform experiences traffic spikes and needs DR that can handle variable load. They need failover within 3 hours and can tolerate 30 minutes of data loss.',
    requirements: {
      rto: '3 hours',
      rpo: '30 minutes',
      constraint: 'Variable traffic patterns, need for elasticity'
    },
    correctStrategy: DRStrategy.PILOT_LIGHT,
    explanation: 'Pilot Light with Auto Scaling is ideal for variable workloads. The read replica provides 30-minute RPO, while Auto Scaling Groups can quickly expand to handle any traffic level within the 3-hour RTO. Pre-configured scaling policies ensure the DR environment matches production capacity during failover.',
    awsServicesUsed: [
      'Amazon RDS Read Replica',
      'EC2 Auto Scaling with Target Tracking',
      'Application Load Balancer',
      'ElastiCache (for session data)',
      'DynamoDB (for game state)',
      'Lambda (for automation)',
      'EventBridge (orchestration)'
    ]
  },
  {
    scenario: 'A government agency requires data sovereignty - data must not leave specific regions. They need DR within the same geographic area with 4-hour RTO and 15-minute RPO.',
    requirements: {
      rto: '4 hours',
      rpo: '15 minutes',
      constraint: 'Data sovereignty, compliance restrictions'
    },
    correctStrategy: DRStrategy.PILOT_LIGHT,
    explanation: 'Pilot Light can be deployed within the same geographic area using different availability zones or regions within the approved jurisdiction. Read replicas provide 15-minute RPO while respecting data residency requirements. Infrastructure automation ensures 4-hour RTO. This is more cost-effective than Warm Standby while meeting compliance needs.',
    awsServicesUsed: [
      'Amazon RDS (within compliant regions)',
      'VPC (isolated networks)',
      'PrivateLink (internal connectivity)',
      'AWS Organizations (policy enforcement)',
      'S3 Block Public Access',
      'CloudTrail (compliance logging)',
      'AWS Artifact (compliance reports)'
    ]
  },
  {
    scenario: 'An IoT platform processes sensor data from millions of devices 24/7. Any data loss is acceptable, but the system must be back online within 2 hours to prevent device disconnections.',
    requirements: {
      rto: '2 hours',
      rpo: 'Flexible (data loss acceptable)',
      constraint: 'High throughput, real-time processing'
    },
    correctStrategy: DRStrategy.PILOT_LIGHT,
    explanation: 'Since data loss is acceptable, the focus is on meeting the 2-hour RTO for service restoration. Pilot Light provides quick infrastructure spin-up while avoiding the cost of Warm Standby. IoT devices can reconnect and resend data. Focus on stateless architecture and message queuing for resilience.',
    awsServicesUsed: [
      'AWS IoT Core (device connectivity)',
      'Amazon Kinesis (data streaming)',
      'Lambda (processing)',
      'DynamoDB (device state)',
      'Auto Scaling Groups',
      'Application Load Balancer',
      'SQS (message buffering)',
      'SNS (notifications)'
    ]
  }
];

export function generateExamScenariosReport(): string {
  let report = '# AWS Disaster Recovery - Exam Scenario Mappings\n\n';
  report += 'This guide maps common AWS certification exam scenarios to the appropriate DR strategies.\n\n';
  report += '## Quick Reference Table\n\n';
  report += '| Scenario Type | RTO | RPO | Budget | Recommended Strategy |\n';
  report += '|---------------|-----|-----|--------|---------------------|\n';

  EXAM_SCENARIOS.forEach(scenario => {
    const shortScenario = scenario.scenario.substring(0, 50) + '...';
    report += `| ${shortScenario} | ${scenario.requirements.rto || 'N/A'} | ${scenario.requirements.rpo || 'N/A'} | ${scenario.requirements.constraint?.substring(0, 20) || 'N/A'} | ${scenario.correctStrategy.replace(/_/g, ' ').toUpperCase()} |\n`;
  });

  report += '\n## Detailed Scenarios\n\n';

  EXAM_SCENARIOS.forEach((scenario, index) => {
    report += `### Scenario ${index + 1}: ${scenario.correctStrategy.replace(/_/g, ' ').toUpperCase()}\n\n`;
    report += `**Question:**\n${scenario.scenario}\n\n`;
    report += `**Requirements:**\n`;
    if (scenario.requirements.rto) report += `- RTO: ${scenario.requirements.rto}\n`;
    if (scenario.requirements.rpo) report += `- RPO: ${scenario.requirements.rpo}\n`;
    if (scenario.requirements.constraint) report += `- Constraint: ${scenario.requirements.constraint}\n`;
    report += `\n**Correct Answer:** ${scenario.correctStrategy.replace(/_/g, ' ').toUpperCase()}\n\n`;
    report += `**Explanation:**\n${scenario.explanation}\n\n`;
    report += `**AWS Services Used:**\n`;
    scenario.awsServicesUsed.forEach(service => {
      report += `- ${service}\n`;
    });
    report += '\n---\n\n';
  });

  report += '## Decision Flow Chart\n\n';
  report += '```mermaid\n';
  report += `graph TD
    A[Start: DR Strategy Selection] --> B{What is RPO?}
    B -->|24h+| C[Backup & Restore]
    B -->|1-24h| D{What is RTO?}
    B -->|< 1h| E{What is RTO?}
    B -->|Near-zero| F[Multi-Site Active-Active]

    D -->|> 8h| C
    D -->|4-8h| G[Pilot Light]
    D -->|< 4h| H[Warm Standby]

    E -->|> 1h| G
    E -->|< 1h| H
    E -->|Near-zero| F

    C --> I{Budget Check}
    G --> I
    H --> I
    F --> I

    I -->|< $500/mo| C
    I -->|$500-2000/mo| G
    I -->|$2000-5000/mo| H
    I -->|> $5000/mo| F

    C --> J[Final: Backup & Restore<br/>Cost: ~$100-300/mo]
    G --> K[Final: Pilot Light<br/>Cost: ~$500-1500/mo]
    H --> L[Final: Warm Standby<br/>Cost: ~$2000-4000/mo]
    F --> M[Final: Multi-Site<br/>Cost: $5000+/mo]
\`\`\`\n\n`;

  report += '## Exam Tips\n\n';
  report += '### Keywords to Watch For:\n\n';
  report += '**Backup & Restore indicators:**\n';
  report += '- "Limited budget"\n';
  report += '- "Non-critical workload"\n';
  report += '- "Can tolerate extended downtime"\n';
  report += '- "Daily backups"\n';
  report += '- "Cost-effective solution"\n\n';

  report += '**Pilot Light indicators:**\n';
  report += '- "Core components always running"\n';
  report += '- "Quick scale-up required"\n';
  report += '- "RTO: 2-4 hours"\n';
  report += '- "Continuous data replication"\n';
  report += '- "Moderate budget"\n\n';

  report += '**Warm Standby indicators:**\n';
  report += '- "Business-critical application"\n';
  report += '- "Near real-time replication"\n';
  report += '- "RTO: < 1 hour"\n';
  report += '- "Regular DR testing required"\n';
  report += '- "Compliance requirements"\n\n';

  report += '**Multi-Site indicators:**\n';
  report += '- "Zero downtime"\n';
  report += '- "Global users"\n';
  report += '- "Automatic failover"\n';
  report += '- "No data loss acceptable"\n';
  report += '- "Mission-critical"\n';
  report += '- "99.99% availability"\n\n';

  report += '## Common Exam Mistakes\n\n';
  report += '1. **Over-engineering:** Choosing Multi-Site when Warm Standby would suffice\n';
  report += '2. **Under-budgeting:** Not accounting for cross-region data transfer costs\n';
  report += '3. **Ignoring compliance:** Not considering data residency requirements\n';
  report += '4. **RTO vs RPO confusion:** Mixing up Recovery Time vs Recovery Point\n';
  report += '5. **Missing the budget constraint:** Recommending expensive solutions when budget is limited\n\n';

  return report;
}
