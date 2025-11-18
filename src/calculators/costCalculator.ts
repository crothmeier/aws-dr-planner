import { ApplicationType, CostBreakdown, DRStrategy } from '../types';

interface CostFactors {
  instanceCount: number;
  instanceType: string;
  storageGB: number;
  databaseSize: number;
  monthlyRequests: number;
}

// Approximate AWS pricing (US East region, subject to change)
const PRICING = {
  EC2: {
    't3.medium': 0.0416, // per hour
    't3.large': 0.0832,
    'm5.large': 0.096,
    'm5.xlarge': 0.192,
    'r5.large': 0.126,
    'r5.xlarge': 0.252
  },
  RDS: {
    'db.t3.medium': 0.068, // per hour
    'db.m5.large': 0.174,
    'db.r5.large': 0.24
  },
  STORAGE: {
    s3Standard: 0.023, // per GB-month
    s3IA: 0.0125,
    ebsGP3: 0.08,
    ebsSSD: 0.10
  },
  NETWORK: {
    dataTransferOut: 0.09, // per GB
    dataTransferCrossRegion: 0.02
  },
  BACKUP: {
    s3Backup: 0.023,
    ebsSnapshot: 0.05
  }
};

function getDefaultCostFactors(appType: ApplicationType): CostFactors {
  switch (appType) {
    case ApplicationType.WEB_APP:
      return {
        instanceCount: 2,
        instanceType: 't3.large',
        storageGB: 500,
        databaseSize: 100,
        monthlyRequests: 10000000
      };
    case ApplicationType.DATABASE:
      return {
        instanceCount: 1,
        instanceType: 'r5.xlarge',
        storageGB: 1000,
        databaseSize: 500,
        monthlyRequests: 0
      };
    case ApplicationType.FILE_STORAGE:
      return {
        instanceCount: 1,
        instanceType: 't3.medium',
        storageGB: 5000,
        databaseSize: 50,
        monthlyRequests: 1000000
      };
    case ApplicationType.API_SERVICE:
      return {
        instanceCount: 3,
        instanceType: 'm5.large',
        storageGB: 200,
        databaseSize: 200,
        monthlyRequests: 50000000
      };
    case ApplicationType.MICROSERVICES:
      return {
        instanceCount: 5,
        instanceType: 't3.large',
        storageGB: 500,
        databaseSize: 300,
        monthlyRequests: 20000000
      };
    case ApplicationType.DATA_WAREHOUSE:
      return {
        instanceCount: 2,
        instanceType: 'r5.xlarge',
        storageGB: 10000,
        databaseSize: 2000,
        monthlyRequests: 0
      };
    case ApplicationType.STREAMING_APP:
      return {
        instanceCount: 4,
        instanceType: 'm5.xlarge',
        storageGB: 2000,
        databaseSize: 500,
        monthlyRequests: 100000000
      };
    case ApplicationType.MOBILE_BACKEND:
      return {
        instanceCount: 3,
        instanceType: 'm5.large',
        storageGB: 1000,
        databaseSize: 300,
        monthlyRequests: 30000000
      };
    default:
      return {
        instanceCount: 2,
        instanceType: 't3.large',
        storageGB: 500,
        databaseSize: 100,
        monthlyRequests: 10000000
      };
  }
}

export function calculateCost(
  strategy: DRStrategy,
  appType: ApplicationType
): CostBreakdown {
  const factors = getDefaultCostFactors(appType);
  const hoursPerMonth = 730;

  switch (strategy) {
    case DRStrategy.BACKUP_RESTORE:
      return calculateBackupRestoreCost(factors, hoursPerMonth);
    case DRStrategy.PILOT_LIGHT:
      return calculatePilotLightCost(factors, hoursPerMonth);
    case DRStrategy.WARM_STANDBY:
      return calculateWarmStandbyCost(factors, hoursPerMonth);
    case DRStrategy.MULTI_SITE:
      return calculateMultiSiteCost(factors, hoursPerMonth);
    default:
      throw new Error(`Unknown strategy: ${strategy}`);
  }
}

function calculateBackupRestoreCost(factors: CostFactors, hours: number): CostBreakdown {
  // Primary region runs normally, DR region only has backups
  const computePrimary = PRICING.EC2[factors.instanceType as keyof typeof PRICING.EC2] * factors.instanceCount * hours;
  const storagePrimary = factors.storageGB * PRICING.STORAGE.ebsGP3;
  const databasePrimary = PRICING.RDS['db.m5.large'] * hours;

  // DR costs - only backups and snapshots
  const backupStorage = (factors.storageGB + factors.databaseSize) * PRICING.BACKUP.s3Backup;
  const crossRegionTransfer = factors.databaseSize * PRICING.NETWORK.dataTransferCrossRegion;
  const snapshots = factors.storageGB * PRICING.BACKUP.ebsSnapshot * 0.5; // Daily snapshots

  const breakdown = [
    { service: 'EC2 Instances (Primary)', cost: computePrimary, description: `${factors.instanceCount}x ${factors.instanceType}` },
    { service: 'EBS Storage (Primary)', cost: storagePrimary, description: `${factors.storageGB}GB GP3` },
    { service: 'RDS Database (Primary)', cost: databasePrimary, description: 'db.m5.large' },
    { service: 'S3 Backup Storage', cost: backupStorage, description: `${factors.storageGB + factors.databaseSize}GB backups` },
    { service: 'EBS Snapshots', cost: snapshots, description: 'Daily snapshots' },
    { service: 'Cross-Region Transfer', cost: crossRegionTransfer, description: 'Backup replication' },
    { service: 'CloudWatch Monitoring', cost: 10, description: 'Basic monitoring' }
  ];

  const compute = computePrimary;
  const storage = storagePrimary + backupStorage + snapshots;
  const network = crossRegionTransfer;
  const database = databasePrimary;
  const backup = backupStorage + snapshots;
  const monitoring = 10;

  return {
    compute,
    storage,
    network,
    database,
    backup,
    monitoring,
    total: compute + storage + network + database + monitoring,
    breakdown
  };
}

function calculatePilotLightCost(factors: CostFactors, hours: number): CostBreakdown {
  // Primary region runs normally
  const computePrimary = PRICING.EC2[factors.instanceType as keyof typeof PRICING.EC2] * factors.instanceCount * hours;
  const storagePrimary = factors.storageGB * PRICING.STORAGE.ebsGP3;
  const databasePrimary = PRICING.RDS['db.m5.large'] * hours;

  // DR region - minimal compute, active database replica, ready infrastructure
  const computeDR = PRICING.EC2['t3.medium'] * 1 * hours; // 1 small instance for testing
  const storageDR = factors.storageGB * PRICING.STORAGE.ebsGP3;
  const databaseDR = PRICING.RDS['db.m5.large'] * hours; // Active replica
  const crossRegionReplication = factors.databaseSize * 0.1 * PRICING.NETWORK.dataTransferCrossRegion; // Continuous replication

  const breakdown = [
    { service: 'EC2 Instances (Primary)', cost: computePrimary, description: `${factors.instanceCount}x ${factors.instanceType}` },
    { service: 'EC2 Instances (DR)', cost: computeDR, description: '1x t3.medium pilot' },
    { service: 'EBS Storage (Primary)', cost: storagePrimary, description: `${factors.storageGB}GB GP3` },
    { service: 'EBS Storage (DR)', cost: storageDR, description: `${factors.storageGB}GB GP3 (ready)` },
    { service: 'RDS Database (Primary)', cost: databasePrimary, description: 'db.m5.large' },
    { service: 'RDS Read Replica (DR)', cost: databaseDR, description: 'db.m5.large replica' },
    { service: 'Cross-Region Replication', cost: crossRegionReplication, description: 'Continuous sync' },
    { service: 'Route53 Health Checks', cost: 1, description: 'Failover routing' },
    { service: 'CloudWatch Monitoring', cost: 25, description: 'Enhanced monitoring' }
  ];

  const compute = computePrimary + computeDR;
  const storage = storagePrimary + storageDR;
  const database = databasePrimary + databaseDR;
  const network = crossRegionReplication;
  const monitoring = 26;

  return {
    compute,
    storage,
    network,
    database,
    backup: 0,
    monitoring,
    total: compute + storage + network + database + monitoring,
    breakdown
  };
}

function calculateWarmStandbyCost(factors: CostFactors, hours: number): CostBreakdown {
  // Primary region runs at full capacity
  const computePrimary = PRICING.EC2[factors.instanceType as keyof typeof PRICING.EC2] * factors.instanceCount * hours;
  const storagePrimary = factors.storageGB * PRICING.STORAGE.ebsGP3;
  const databasePrimary = PRICING.RDS['db.m5.large'] * hours;

  // DR region runs at 50% capacity
  const instanceCountDR = Math.ceil(factors.instanceCount * 0.5);
  const computeDR = PRICING.EC2[factors.instanceType as keyof typeof PRICING.EC2] * instanceCountDR * hours;
  const storageDR = factors.storageGB * PRICING.STORAGE.ebsGP3;
  const databaseDR = PRICING.RDS['db.m5.large'] * hours;

  // Load balancer in both regions
  const loadBalancer = 25 * 2; // ALB cost per month per region
  const crossRegionReplication = factors.databaseSize * 0.2 * PRICING.NETWORK.dataTransferCrossRegion;

  const breakdown = [
    { service: 'EC2 Instances (Primary)', cost: computePrimary, description: `${factors.instanceCount}x ${factors.instanceType}` },
    { service: 'EC2 Instances (DR)', cost: computeDR, description: `${instanceCountDR}x ${factors.instanceType} (50% capacity)` },
    { service: 'EBS Storage (Primary)', cost: storagePrimary, description: `${factors.storageGB}GB GP3` },
    { service: 'EBS Storage (DR)', cost: storageDR, description: `${factors.storageGB}GB GP3` },
    { service: 'RDS Database (Primary)', cost: databasePrimary, description: 'db.m5.large' },
    { service: 'RDS Database (DR)', cost: databaseDR, description: 'db.m5.large active' },
    { service: 'Application Load Balancers', cost: loadBalancer, description: '2 ALBs (both regions)' },
    { service: 'Cross-Region Replication', cost: crossRegionReplication, description: 'Near real-time sync' },
    { service: 'Route53 + Health Checks', cost: 5, description: 'Active failover' },
    { service: 'CloudWatch Monitoring', cost: 50, description: 'Full monitoring both regions' },
    { service: 'Auto Scaling', cost: 10, description: 'ASG in both regions' }
  ];

  const compute = computePrimary + computeDR;
  const storage = storagePrimary + storageDR;
  const database = databasePrimary + databaseDR;
  const network = crossRegionReplication + loadBalancer;
  const monitoring = 65;

  return {
    compute,
    storage,
    network,
    database,
    backup: 0,
    monitoring,
    total: compute + storage + network + database + monitoring,
    breakdown
  };
}

function calculateMultiSiteCost(factors: CostFactors, hours: number): CostBreakdown {
  // Both regions run at 100% capacity
  const computePrimary = PRICING.EC2[factors.instanceType as keyof typeof PRICING.EC2] * factors.instanceCount * hours;
  const computeSecondary = PRICING.EC2[factors.instanceType as keyof typeof PRICING.EC2] * factors.instanceCount * hours;

  const storagePrimary = factors.storageGB * PRICING.STORAGE.ebsGP3;
  const storageSecondary = factors.storageGB * PRICING.STORAGE.ebsGP3;

  const databasePrimary = PRICING.RDS['db.m5.large'] * hours;
  const databaseSecondary = PRICING.RDS['db.m5.large'] * hours;

  // Active-active requires more sophisticated setup
  const loadBalancer = 25 * 2;
  const globalAccelerator = 35; // AWS Global Accelerator
  const crossRegionReplication = factors.databaseSize * 0.5 * PRICING.NETWORK.dataTransferCrossRegion; // Bi-directional
  const dynamoDBGlobalTables = 100; // For session/state management

  const breakdown = [
    { service: 'EC2 Instances (Primary)', cost: computePrimary, description: `${factors.instanceCount}x ${factors.instanceType}` },
    { service: 'EC2 Instances (Secondary)', cost: computeSecondary, description: `${factors.instanceCount}x ${factors.instanceType}` },
    { service: 'EBS Storage (Primary)', cost: storagePrimary, description: `${factors.storageGB}GB GP3` },
    { service: 'EBS Storage (Secondary)', cost: storageSecondary, description: `${factors.storageGB}GB GP3` },
    { service: 'RDS Database (Primary)', cost: databasePrimary, description: 'db.m5.large' },
    { service: 'RDS Database (Secondary)', cost: databaseSecondary, description: 'db.m5.large' },
    { service: 'Application Load Balancers', cost: loadBalancer, description: '2 ALBs' },
    { service: 'AWS Global Accelerator', cost: globalAccelerator, description: 'Global traffic routing' },
    { service: 'DynamoDB Global Tables', cost: dynamoDBGlobalTables, description: 'Session/state replication' },
    { service: 'Cross-Region Replication', cost: crossRegionReplication, description: 'Bi-directional sync' },
    { service: 'Route53 Latency Routing', cost: 10, description: 'Geo-routing policies' },
    { service: 'CloudWatch + X-Ray', cost: 100, description: 'Full observability' },
    { service: 'Auto Scaling', cost: 20, description: 'ASG in both regions' }
  ];

  const compute = computePrimary + computeSecondary;
  const storage = storagePrimary + storageSecondary;
  const database = databasePrimary + databaseSecondary + dynamoDBGlobalTables;
  const network = crossRegionReplication + loadBalancer + globalAccelerator;
  const monitoring = 130;

  return {
    compute,
    storage,
    network,
    database,
    backup: 0,
    monitoring,
    total: compute + storage + network + database + monitoring,
    breakdown
  };
}

export function generateCostComparisonMatrix(appType: ApplicationType): string {
  const strategies = [
    DRStrategy.BACKUP_RESTORE,
    DRStrategy.PILOT_LIGHT,
    DRStrategy.WARM_STANDBY,
    DRStrategy.MULTI_SITE
  ];

  let matrix = '\n## Cost Comparison Matrix\n\n';
  matrix += '| Strategy | Monthly Cost | RTO | RPO | Complexity | Best For |\n';
  matrix += '|----------|--------------|-----|-----|------------|----------|\n';

  strategies.forEach(strategy => {
    const cost = calculateCost(strategy, appType);
    const strategyMap = {
      [DRStrategy.BACKUP_RESTORE]: { rto: '8h', rpo: '24h', complexity: 'Low', bestFor: 'Non-critical workloads' },
      [DRStrategy.PILOT_LIGHT]: { rto: '4h', rpo: '1h', complexity: 'Medium', bestFor: 'Production workloads' },
      [DRStrategy.WARM_STANDBY]: { rto: '1h', rpo: '5m', complexity: 'High', bestFor: 'Business-critical apps' },
      [DRStrategy.MULTI_SITE]: { rto: '~0', rpo: '~0', complexity: 'Very High', bestFor: 'Mission-critical systems' }
    };

    const info = strategyMap[strategy];
    matrix += `| ${strategy.replace(/_/g, ' ').toUpperCase()} | $${cost.total.toFixed(2)} | ${info.rto} | ${info.rpo} | ${info.complexity} | ${info.bestFor} |\n`;
  });

  matrix += '\n### Cost Breakdown by Category\n\n';
  matrix += '| Strategy | Compute | Storage | Network | Database | Monitoring |\n';
  matrix += '|----------|---------|---------|---------|----------|------------|\n';

  strategies.forEach(strategy => {
    const cost = calculateCost(strategy, appType);
    matrix += `| ${strategy.replace(/_/g, ' ').toUpperCase()} | $${cost.compute.toFixed(2)} | $${cost.storage.toFixed(2)} | $${cost.network.toFixed(2)} | $${cost.database.toFixed(2)} | $${cost.monitoring.toFixed(2)} |\n`;
  });

  return matrix;
}
