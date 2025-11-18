import { ApplicationType, DRStrategy } from '../types';

export function generateArchitectureDiagram(
  strategy: DRStrategy,
  appType: ApplicationType,
  regions: string[]
): string {
  const primaryRegion = regions[0] || 'us-east-1';
  const drRegion = regions[1] || 'us-west-2';

  switch (strategy) {
    case DRStrategy.BACKUP_RESTORE:
      return generateBackupRestoreDiagram(primaryRegion, drRegion, appType);
    case DRStrategy.PILOT_LIGHT:
      return generatePilotLightDiagram(primaryRegion, drRegion, appType);
    case DRStrategy.WARM_STANDBY:
      return generateWarmStandbyDiagram(primaryRegion, drRegion, appType);
    case DRStrategy.MULTI_SITE:
      return generateMultiSiteDiagram(primaryRegion, drRegion, appType);
    default:
      return '```mermaid\ngraph TD\n    A[Unknown Strategy]\n```';
  }
}

function generateBackupRestoreDiagram(primary: string, dr: string, appType: ApplicationType): string {
  return `\`\`\`mermaid
graph TB
    subgraph Primary["Primary Region (${primary})"]
        Users[Users/Clients]
        Route53P[Route53 DNS]
        ALBP[Application Load Balancer]
        EC2P1[EC2 Instance 1]
        EC2P2[EC2 Instance 2]
        RDSP[(RDS Database)]
        EBSP[EBS Volumes]
        S3P[S3 Application Data]
    end

    subgraph DR["DR Region (${dr}) - Backup Only"]
        S3Backup[(S3 Backup Bucket)]
        EBSSnapshots[(EBS Snapshots)]
        RDSSnapshots[(RDS Snapshots)]
        AMIs[AMI Repository]
    end

    Users --> Route53P
    Route53P --> ALBP
    ALBP --> EC2P1
    ALBP --> EC2P2
    EC2P1 --> RDSP
    EC2P2 --> RDSP
    EC2P1 --> EBSP
    EC2P2 --> EBSP
    EC2P1 --> S3P
    EC2P2 --> S3P

    RDSP -.->|Daily Snapshots| RDSSnapshots
    EBSP -.->|Daily Snapshots| EBSSnapshots
    S3P -.->|Cross-Region Replication| S3Backup
    EC2P1 -.->|AMI Creation| AMIs

    style Primary fill:#e1f5ff
    style DR fill:#fff4e1
    style S3Backup fill:#ffd4d4
    style EBSSnapshots fill:#ffd4d4
    style RDSSnapshots fill:#ffd4d4
\`\`\`

**Recovery Process:**
1. Provision infrastructure in DR region from AMIs
2. Restore RDS from latest snapshot
3. Attach EBS volumes from snapshots
4. Restore application data from S3
5. Update Route53 to point to DR region (manual DNS update)
`;
}

function generatePilotLightDiagram(primary: string, dr: string, appType: ApplicationType): string {
  return `\`\`\`mermaid
graph TB
    subgraph Primary["Primary Region (${primary}) - Active"]
        Users[Users/Clients]
        Route53[Route53 w/ Health Checks]
        ALBP[Application Load Balancer]
        EC2P1[EC2 Instance 1]
        EC2P2[EC2 Instance 2]
        RDSP[(RDS Primary)]
        EBSP[EBS Volumes]
    end

    subgraph DR["DR Region (${dr}) - Pilot Light"]
        ALBDR[ALB - Standby]
        EC2DR[EC2 Minimal Instance]
        RDSDR[(RDS Read Replica)]
        EBSDR[EBS Volumes - Ready]
        AMIDR[Pre-configured AMIs]
        ASGDR[Auto Scaling Group - Min=0]
    end

    Users --> Route53
    Route53 -->|Primary| ALBP
    Route53 -.->|Failover| ALBDR
    ALBP --> EC2P1
    ALBP --> EC2P2
    EC2P1 --> RDSP
    EC2P2 --> RDSP

    RDSP ==>|Continuous Replication| RDSDR
    EC2DR --> RDSDR
    ALBDR -.-> EC2DR
    ASGDR -.->|Scale on failover| ALBDR

    style Primary fill:#e1f5ff
    style DR fill:#ffe1f5
    style RDSDR fill:#90EE90
    style EC2DR fill:#FFD700
\`\`\`

**Recovery Process:**
1. Promote RDS Read Replica to Primary
2. Trigger Auto Scaling to launch instances from AMIs
3. Route53 health check automatically fails over
4. Instances come online (15-30 minutes)
`;
}

function generateWarmStandbyDiagram(primary: string, dr: string, appType: ApplicationType): string {
  return `\`\`\`mermaid
graph TB
    subgraph Internet[Internet Layer]
        Users[Users/Clients]
        Route53[Route53 Latency/Failover Routing]
    end

    subgraph Primary["Primary Region (${primary}) - Active 100%"]
        ALBP[Application Load Balancer]
        ASGP[Auto Scaling Group]
        EC2P1[EC2 Instance 1]
        EC2P2[EC2 Instance 2]
        EC2P3[EC2 Instance 3]
        RDSP[(RDS Primary)]
        CWP[CloudWatch Alarms]
    end

    subgraph DR["DR Region (${dr}) - Warm Standby 50%"]
        ALBDR[Application Load Balancer]
        ASGDR[Auto Scaling Group]
        EC2DR1[EC2 Instance 1]
        EC2DR2[EC2 Instance 2]
        RDSDR[(RDS Standby - Active)]
        CWDR[CloudWatch Alarms]
    end

    Users --> Route53
    Route53 -->|Primary Traffic| ALBP
    Route53 -.->|Health Check Failover| ALBDR

    ALBP --> ASGP
    ASGP --> EC2P1
    ASGP --> EC2P2
    ASGP --> EC2P3
    EC2P1 --> RDSP
    EC2P2 --> RDSP
    EC2P3 --> RDSP

    ALBDR --> ASGDR
    ASGDR --> EC2DR1
    ASGDR --> EC2DR2
    EC2DR1 --> RDSDR
    EC2DR2 --> RDSDR

    RDSP <==>|Multi-AZ + Read Replica| RDSDR
    CWP -.->|Monitoring| ASGP
    CWDR -.->|Monitoring + Auto-Scale on Failover| ASGDR

    style Primary fill:#90EE90
    style DR fill:#FFD700
    style Route53 fill:#FF6B6B
\`\`\`

**Recovery Process:**
1. Route53 health checks detect primary failure
2. DNS automatically routes to DR region
3. Auto Scaling scales DR instances to 100%
4. Full capacity available within 15-30 minutes
5. Database already synchronized and ready
`;
}

function generateMultiSiteDiagram(primary: string, dr: string, appType: ApplicationType): string {
  return `\`\`\`mermaid
graph TB
    subgraph Internet[Global Internet Layer]
        Users[Global Users]
        GA[AWS Global Accelerator]
        Route53[Route53 Geo/Latency Routing]
    end

    subgraph Region1["Region 1 (${primary}) - Active 100%"]
        ALB1[Application Load Balancer]
        ASG1[Auto Scaling Group]
        EC2_1_1[EC2 Instance 1]
        EC2_1_2[EC2 Instance 2]
        EC2_1_3[EC2 Instance 3]
        RDS1[(RDS Primary)]
        DDB1[(DynamoDB Table)]
        Cache1[ElastiCache]
        CW1[CloudWatch]
    end

    subgraph Region2["Region 2 (${dr}) - Active 100%"]
        ALB2[Application Load Balancer]
        ASG2[Auto Scaling Group]
        EC2_2_1[EC2 Instance 1]
        EC2_2_2[EC2 Instance 2]
        EC2_2_3[EC2 Instance 3]
        RDS2[(RDS Primary)]
        DDB2[(DynamoDB Table)]
        Cache2[ElastiCache]
        CW2[CloudWatch]
    end

    subgraph Global[Global Services]
        DDBGlobal[DynamoDB Global Tables]
        S3Global[S3 Cross-Region Replication]
        CF[CloudFront CDN]
    end

    Users --> CF
    Users --> GA
    GA --> Route53
    Route53 -->|Low Latency| ALB1
    Route53 -->|Low Latency| ALB2

    ALB1 --> ASG1
    ASG1 --> EC2_1_1
    ASG1 --> EC2_1_2
    ASG1 --> EC2_1_3
    EC2_1_1 --> RDS1
    EC2_1_1 --> DDB1
    EC2_1_1 --> Cache1

    ALB2 --> ASG2
    ASG2 --> EC2_2_1
    ASG2 --> EC2_2_2
    ASG2 --> EC2_2_3
    EC2_2_1 --> RDS2
    EC2_2_1 --> DDB2
    EC2_2_1 --> Cache2

    RDS1 <==>|Aurora Global Database| RDS2
    DDB1 <==>|Global Tables| DDB2
    DDB1 -.-> DDBGlobal
    DDB2 -.-> DDBGlobal

    CF -.->|Cache| ALB1
    CF -.->|Cache| ALB2

    style Region1 fill:#90EE90
    style Region2 fill:#90EE90
    style Global fill:#FF6B6B
    style GA fill:#FFD700
\`\`\`

**Active-Active Benefits:**
- Both regions serve traffic simultaneously
- Automatic failover (no manual intervention)
- Geographic load distribution
- Zero RPO with Aurora Global Database
- Sub-second RTO with Global Accelerator
- Read-local, write-global architecture
`;
}
