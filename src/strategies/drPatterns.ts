import { DRPattern, DRStrategy } from '../types';

export const DR_PATTERNS: DRPattern[] = [
  {
    strategy: DRStrategy.BACKUP_RESTORE,
    name: 'Backup & Restore',
    description: 'Data is backed up regularly to S3. In disaster, infrastructure is provisioned and data is restored from backups.',
    rpo: 24, // 24 hours
    rto: 8, // 8 hours
    minBudget: 100,
    complexityLevel: 'Low',
    features: [
      'Lowest cost option',
      'Suitable for non-critical workloads',
      'Regular snapshots and backups to S3',
      'Infrastructure provisioned on-demand during disaster',
      'Automated backup lifecycle policies',
      'Cross-region backup replication'
    ]
  },
  {
    strategy: DRStrategy.PILOT_LIGHT,
    name: 'Pilot Light',
    description: 'Core components run in DR region at minimal capacity. Can be quickly scaled up during disaster.',
    rpo: 1, // 1 hour
    rto: 4, // 4 hours
    minBudget: 500,
    complexityLevel: 'Medium',
    features: [
      'Core infrastructure always running',
      'Database replication configured',
      'Quick scale-up capabilities',
      'Continuous data replication',
      'Pre-configured AMIs and launch templates',
      'DNS failover ready'
    ]
  },
  {
    strategy: DRStrategy.WARM_STANDBY,
    name: 'Warm Standby',
    description: 'Scaled-down but fully functional version runs in DR region. Can handle reduced load immediately.',
    rpo: 0.083, // 5 minutes
    rto: 1, // 1 hour
    minBudget: 2000,
    complexityLevel: 'High',
    features: [
      'Fully functional DR environment',
      'Running at reduced capacity',
      'Near real-time data synchronization',
      'Quick scaling to full capacity',
      'Active health monitoring',
      'Automated failover capabilities',
      'Regular DR testing possible'
    ]
  },
  {
    strategy: DRStrategy.MULTI_SITE,
    name: 'Multi-Site Active-Active',
    description: 'Full production capacity runs in multiple regions simultaneously. Zero downtime failover.',
    rpo: 0, // Near-zero
    rto: 0, // Near-zero (automatic)
    minBudget: 5000,
    complexityLevel: 'Very High',
    features: [
      'Zero data loss (synchronous replication)',
      'Instant failover (automatic)',
      'Load balanced across regions',
      'Full production capacity in all regions',
      'Highest availability (99.99%+)',
      'Complex data consistency management',
      'Global traffic routing',
      'Supports read-local, write-global patterns'
    ]
  }
];

export function getPatternByStrategy(strategy: DRStrategy): DRPattern {
  const pattern = DR_PATTERNS.find(p => p.strategy === strategy);
  if (!pattern) {
    throw new Error(`Unknown DR strategy: ${strategy}`);
  }
  return pattern;
}

export function recommendStrategy(rto: number, rpo: number, budget: number): {
  recommended: DRPattern;
  alternatives: DRPattern[];
  reasoning: string;
} {
  // Filter patterns that meet RTO/RPO requirements
  const meetingRequirements = DR_PATTERNS.filter(
    pattern => pattern.rto <= rto && pattern.rpo <= rpo
  );

  // Filter by budget
  const withinBudget = meetingRequirements.filter(
    pattern => pattern.minBudget <= budget
  );

  if (withinBudget.length === 0) {
    // If no pattern meets budget, recommend the cheapest that meets RTO/RPO
    const recommended = meetingRequirements.length > 0
      ? meetingRequirements.reduce((prev, curr) =>
          prev.minBudget < curr.minBudget ? prev : curr
        )
      : DR_PATTERNS[0]; // Default to Backup & Restore

    return {
      recommended,
      alternatives: meetingRequirements.filter(p => p.strategy !== recommended.strategy),
      reasoning: `Budget of $${budget}/month is below minimum for any pattern meeting your RTO/RPO requirements. ` +
                 `Recommended pattern requires $${recommended.minBudget}/month. Consider increasing budget or relaxing requirements.`
    };
  }

  // Find the most cost-effective solution within budget
  const recommended = withinBudget.reduce((prev, curr) => {
    // Prefer lower complexity if costs are similar
    if (Math.abs(prev.minBudget - curr.minBudget) < 500) {
      const complexityOrder = { 'Low': 1, 'Medium': 2, 'High': 3, 'Very High': 4 };
      return complexityOrder[prev.complexityLevel] < complexityOrder[curr.complexityLevel] ? prev : curr;
    }
    return prev.minBudget < curr.minBudget ? prev : curr;
  });

  const alternatives = withinBudget.filter(p => p.strategy !== recommended.strategy);

  const reasoning = `Based on your requirements (RTO: ${rto}h, RPO: ${rpo}h, Budget: $${budget}/month), ` +
                   `${recommended.name} is the optimal choice. It provides ${recommended.rpo}h RPO and ${recommended.rto}h RTO ` +
                   `at approximately $${recommended.minBudget}/month base cost.`;

  return { recommended, alternatives, reasoning };
}
