import { DRPlan } from '../types';
import { generateCostComparisonMatrix } from '../calculators/costCalculator';

export function generateMarkdownReport(plan: DRPlan): string {
  const { requirements, recommendedStrategy, alternativeStrategies, architecture, costBreakdown } = plan;

  let report = `# AWS Disaster Recovery Plan
## ${recommendedStrategy.name}

**Generated:** ${new Date().toLocaleString()}

---

## Executive Summary

This disaster recovery plan was generated based on your specific requirements and recommends the **${recommendedStrategy.name}** strategy. This approach provides:

- **Recovery Time Objective (RTO):** ${recommendedStrategy.rto} hours
- **Recovery Point Objective (RPO):** ${recommendedStrategy.rpo} hours
- **Estimated Monthly Cost:** $${costBreakdown.total.toFixed(2)}
- **Complexity Level:** ${recommendedStrategy.complexityLevel}

`;

  // Requirements Section
  report += `## Your Requirements

| Requirement | Specified Value |
|-------------|----------------|
| **Application Type** | ${requirements.applicationType.replace(/_/g, ' ').toUpperCase()} |
| **RTO Requirement** | ${requirements.rto} hours |
| **RPO Requirement** | ${requirements.rpo} hours |
| **Monthly Budget** | $${requirements.budget} |
| **Primary Region** | ${requirements.regions[0] || 'Not specified'} |
| **DR Region** | ${requirements.regions[1] || 'Not specified'} |
`;

  if (requirements.complianceRequirements && requirements.complianceRequirements.length > 0) {
    report += `| **Compliance** | ${requirements.complianceRequirements.join(', ')} |\n`;
  }

  report += '\n';

  // Strategy Overview
  report += `## Recommended Strategy: ${recommendedStrategy.name}\n\n`;
  report += `${recommendedStrategy.description}\n\n`;
  report += `### Key Features\n\n`;
  recommendedStrategy.features.forEach(feature => {
    report += `- ${feature}\n`;
  });
  report += '\n';

  // Alternative Strategies
  if (alternativeStrategies.length > 0) {
    report += `## Alternative Strategies Considered\n\n`;
    alternativeStrategies.forEach(alt => {
      report += `### ${alt.name}\n`;
      report += `- **RTO:** ${alt.rto} hours | **RPO:** ${alt.rpo} hours\n`;
      report += `- **Estimated Cost:** $${alt.minBudget}+/month\n`;
      report += `- **Complexity:** ${alt.complexityLevel}\n`;
      report += `- **Best For:** ${alt.description}\n\n`;
    });
  }

  // Architecture Diagram
  report += `## Architecture Diagram\n\n`;
  report += `${architecture}\n\n`;

  // Cost Breakdown
  report += `## Cost Analysis\n\n`;
  report += `### Monthly Cost Breakdown\n\n`;
  report += `| Category | Monthly Cost | Percentage |\n`;
  report += `|----------|--------------|------------|\n`;
  report += `| Compute | $${costBreakdown.compute.toFixed(2)} | ${((costBreakdown.compute / costBreakdown.total) * 100).toFixed(1)}% |\n`;
  report += `| Storage | $${costBreakdown.storage.toFixed(2)} | ${((costBreakdown.storage / costBreakdown.total) * 100).toFixed(1)}% |\n`;
  report += `| Network | $${costBreakdown.network.toFixed(2)} | ${((costBreakdown.network / costBreakdown.total) * 100).toFixed(1)}% |\n`;
  report += `| Database | $${costBreakdown.database.toFixed(2)} | ${((costBreakdown.database / costBreakdown.total) * 100).toFixed(1)}% |\n`;
  if (costBreakdown.backup > 0) {
    report += `| Backup | $${costBreakdown.backup.toFixed(2)} | ${((costBreakdown.backup / costBreakdown.total) * 100).toFixed(1)}% |\n`;
  }
  report += `| Monitoring | $${costBreakdown.monitoring.toFixed(2)} | ${((costBreakdown.monitoring / costBreakdown.total) * 100).toFixed(1)}% |\n`;
  report += `| **Total** | **$${costBreakdown.total.toFixed(2)}** | **100%** |\n\n`;

  report += `### Detailed Service Costs\n\n`;
  report += `| AWS Service | Monthly Cost | Description |\n`;
  report += `|-------------|--------------|-------------|\n`;
  costBreakdown.breakdown.forEach(item => {
    report += `| ${item.service} | $${item.cost.toFixed(2)} | ${item.description} |\n`;
  });
  report += '\n';

  // Cost Comparison Matrix
  report += generateCostComparisonMatrix(requirements.applicationType);
  report += '\n';

  // Implementation Checklist
  report += `## Implementation Checklist\n\n`;
  const phases = [...new Set(plan.implementationChecklist.map(item => item.phase))];

  phases.forEach(phase => {
    report += `### ${phase}\n\n`;
    const phaseTasks = plan.implementationChecklist.filter(item => item.phase === phase);

    phaseTasks.forEach((task, index) => {
      report += `#### ${index + 1}. ${task.task}\n\n`;
      report += `${task.description}\n\n`;
      report += `- **Estimated Time:** ${task.estimatedTime}\n`;
      report += `- **AWS Services:** ${task.awsServices.join(', ')}\n`;
      if (task.dependencies && task.dependencies.length > 0) {
        report += `- **Dependencies:** ${task.dependencies.join(', ')}\n`;
      }
      report += '\n';
    });
  });

  // Runbook
  report += `## ${plan.runbook.title}\n\n`;
  report += `${plan.runbook.overview}\n\n`;

  report += `### Prerequisites\n\n`;
  plan.runbook.prerequisites.forEach(prereq => {
    report += `- ${prereq}\n`;
  });
  report += '\n';

  report += `### Failover Procedure\n\n`;
  plan.runbook.failoverSteps.forEach(step => {
    report += `#### Step ${step.step}: ${step.action}\n\n`;
    report += `**Expected Outcome:** ${step.expectedOutcome}\n\n`;
    report += `**Estimated Duration:** ${step.estimatedDuration}\n\n`;
    if (step.command) {
      report += `**Command:**\n\`\`\`bash\n${step.command}\n\`\`\`\n\n`;
    }
    if (step.rollbackProcedure) {
      report += `**Rollback:** ${step.rollbackProcedure}\n\n`;
    }
  });

  report += `### Failback Procedure\n\n`;
  plan.runbook.failbackSteps.forEach(step => {
    report += `#### Step ${step.step}: ${step.action}\n\n`;
    report += `**Expected Outcome:** ${step.expectedOutcome}\n\n`;
    report += `**Estimated Duration:** ${step.estimatedDuration}\n\n`;
    if (step.command) {
      report += `**Command:**\n\`\`\`bash\n${step.command}\n\`\`\`\n\n`;
    }
  });

  report += `### Troubleshooting Guide\n\n`;
  report += `| Issue | Solution |\n`;
  report += `|-------|----------|\n`;
  plan.runbook.troubleshooting.forEach(item => {
    report += `| ${item.issue} | ${item.solution} |\n`;
  });
  report += '\n';

  report += `### Team Contacts and Responsibilities\n\n`;
  report += `| Role | Responsibility |\n`;
  report += `|------|----------------|\n`;
  plan.runbook.contacts.forEach(contact => {
    report += `| ${contact.role} | ${contact.responsibility} |\n`;
  });
  report += '\n';

  // Testing Schedule
  report += `## Testing and Validation Schedule\n\n`;
  plan.testingSchedule.tests.forEach(test => {
    report += `### ${test.type}\n\n`;
    report += `- **Frequency:** ${test.frequency}\n`;
    report += `- **Duration:** ${test.duration}\n`;
    report += `- **Participants:** ${test.participants.join(', ')}\n\n`;
    report += `**Success Criteria:**\n`;
    test.successCriteria.forEach(criteria => {
      report += `- ${criteria}\n`;
    });
    report += `\n**Documentation:** ${test.documentation}\n\n`;
    report += '---\n\n';
  });

  // Infrastructure as Code
  report += `## Infrastructure as Code Templates\n\n`;
  report += `The following IaC templates have been generated for your DR strategy:\n\n`;
  report += `### Terraform Template\n\n`;
  report += `A complete Terraform configuration has been generated. Key resources include:\n\n`;
  report += `- VPC and networking configuration for both regions\n`;
  report += `- Database setup with appropriate replication\n`;
  report += `- Compute resources (EC2, Auto Scaling)\n`;
  report += `- Load balancers and DNS configuration\n`;
  report += `- Backup and monitoring setup\n\n`;
  report += `The Terraform template is available in the generated files.\n\n`;

  report += `### CloudFormation Template\n\n`;
  report += `A CloudFormation stack template has been generated with similar resources.\n\n`;

  // Best Practices
  report += `## Best Practices and Recommendations\n\n`;
  report += `### General Recommendations\n\n`;
  report += `1. **Regular Testing:** Execute DR drills according to the testing schedule\n`;
  report += `2. **Documentation:** Keep runbooks updated with any infrastructure changes\n`;
  report += `3. **Automation:** Automate as much of the failover process as possible\n`;
  report += `4. **Monitoring:** Set up comprehensive monitoring and alerting\n`;
  report += `5. **Team Training:** Ensure all team members are familiar with DR procedures\n`;
  report += `6. **Cost Optimization:** Regularly review costs and optimize where possible\n`;
  report += `7. **Compliance:** Maintain compliance with relevant regulations (GDPR, HIPAA, etc.)\n\n`;

  // Next Steps
  report += `## Next Steps\n\n`;
  report += `1. **Review this plan** with stakeholders and technical teams\n`;
  report += `2. **Obtain approval** and budget allocation\n`;
  report += `3. **Begin Phase 1** of the implementation checklist\n`;
  report += `4. **Schedule your first DR drill** within 30 days of implementation\n`;
  report += `5. **Set up monitoring dashboards** to track DR readiness\n`;
  report += `6. **Document any customizations** specific to your environment\n\n`;

  // Appendix
  report += `## Appendix\n\n`;
  report += `### Glossary\n\n`;
  report += `- **RTO (Recovery Time Objective):** Maximum acceptable time to restore service after a disaster\n`;
  report += `- **RPO (Recovery Point Objective):** Maximum acceptable amount of data loss measured in time\n`;
  report += `- **Failover:** Process of switching from primary to DR environment\n`;
  report += `- **Failback:** Process of returning to primary environment after recovery\n`;
  report += `- **CRR (Cross-Region Replication):** Automatic replication of data between AWS regions\n`;
  report += `- **AMI (Amazon Machine Image):** Pre-configured server image for quick instance launch\n\n`;

  report += `### Additional Resources\n\n`;
  report += `- [AWS Disaster Recovery Whitepaper](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html)\n`;
  report += `- [AWS Well-Architected Framework - Reliability Pillar](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html)\n`;
  report += `- [AWS Backup Documentation](https://docs.aws.amazon.com/aws-backup/)\n`;
  report += `- [Amazon RDS Backup and Restore](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_CommonTasks.BackupRestore.html)\n\n`;

  report += `---\n\n`;
  report += `*This disaster recovery plan was generated by AWS DR Planner.*\n`;
  report += `*Last updated: ${new Date().toISOString()}*\n`;

  return report;
}

export function saveReportToFile(report: string, filename: string): void {
  const fs = require('fs');
  const path = require('path');

  // Ensure output directory exists
  const outputDir = path.join(process.cwd(), 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const filepath = path.join(outputDir, filename);
  fs.writeFileSync(filepath, report, 'utf8');
  console.log(`\n✓ Report saved to: ${filepath}`);
}
