# AWS DR Planner - Usage Examples

## Example 1: Small Web Application

### Input Requirements:
- **Application Type:** Web Application
- **RTO:** 12 hours
- **RPO:** 24 hours
- **Budget:** $200/month
- **Primary Region:** us-east-1
- **DR Region:** us-west-2

### Recommended Strategy:
**Backup & Restore**

### Why:
With relaxed RTO/RPO requirements and a limited budget, Backup & Restore provides the most cost-effective solution. Daily backups to S3 with cross-region replication ensure data safety without expensive standby infrastructure.

### Generated Outputs:
- RDS automated backups with 35-day retention
- S3 cross-region replication configuration
- EBS snapshot lifecycle policies
- Terraform template for on-demand DR infrastructure
- Restore runbook with 8-hour recovery procedure

---

## Example 2: E-commerce Platform

### Input Requirements:
- **Application Type:** Web Application
- **RTO:** 4 hours
- **RPO:** 1 hour
- **Budget:** $1,500/month
- **Primary Region:** us-east-1
- **DR Region:** us-west-2

### Recommended Strategy:
**Pilot Light**

### Why:
The moderate RTO/RPO requirements align perfectly with Pilot Light. Continuous database replication via RDS Read Replica provides 1-hour RPO, while pre-configured Auto Scaling Groups can expand to full capacity within the 4-hour RTO.

### Generated Outputs:
- RDS Read Replica in DR region with continuous replication
- Auto Scaling Groups configured with min=0, ready to scale
- Route53 health checks and failover routing
- Pre-baked AMIs with application code
- Detailed failover runbook with AWS CLI commands

---

## Example 3: Financial Trading Platform

### Input Requirements:
- **Application Type:** API Service
- **RTO:** 1 hour
- **RPO:** 5 minutes
- **Budget:** $3,500/month
- **Primary Region:** us-east-1
- **DR Region:** us-west-2
- **Compliance:** SOC 2, PCI-DSS

### Recommended Strategy:
**Warm Standby**

### Why:
Financial services require stringent RTO/RPO with compliance oversight. Warm Standby running at 50% capacity in DR region provides near real-time replication (5-minute RPO) and can scale to full production within 1 hour. Regular testing is built-in for compliance.

### Generated Outputs:
- Multi-AZ RDS with cross-region read replica
- Active DR environment at 50% capacity
- Auto Scaling policies to reach 100% quickly
- CloudWatch dashboards for both regions
- Compliance-ready testing schedule (quarterly drills)
- Encryption at rest and in transit configurations

---

## Example 4: Global SaaS Application

### Input Requirements:
- **Application Type:** Microservices
- **RTO:** Near-zero (automatic failover)
- **RPO:** Zero (no data loss)
- **Budget:** $8,000/month
- **Primary Region:** us-east-1
- **DR Region:** eu-west-1

### Recommended Strategy:
**Multi-Site Active-Active**

### Why:
Global users demand 24/7 availability with zero tolerance for downtime or data loss. Multi-Site Active-Active provides simultaneous production traffic in both regions with Aurora Global Database for synchronous replication and AWS Global Accelerator for automatic traffic routing.

### Generated Outputs:
- Aurora Global Database spanning both regions
- DynamoDB Global Tables for session management
- AWS Global Accelerator configuration
- Full production capacity in both regions (100%)
- CloudFront CDN integration
- X-Ray distributed tracing setup
- Continuous monitoring and chaos engineering test schedule

---

## Example 5: Healthcare Records System

### Input Requirements:
- **Application Type:** Database
- **RTO:** 4 hours
- **RPO:** 15 minutes
- **Budget:** $2,000/month
- **Primary Region:** us-east-1
- **DR Region:** us-east-2 (same geographic region for data sovereignty)
- **Compliance:** HIPAA

### Recommended Strategy:
**Pilot Light** (with enhanced security)

### Why:
HIPAA compliance requires data encryption, audit logging, and controlled access. Pilot Light provides the necessary replication for 15-minute RPO while meeting the 4-hour RTO. Staying within the same geographic region ensures data sovereignty.

### Generated Outputs:
- RDS with encryption at rest (KMS)
- VPC with private subnets only
- CloudTrail logging enabled
- AWS Config for compliance monitoring
- Backup encryption and secure key management
- Detailed audit procedures in runbook
- HIPAA compliance checklist

---

## Cost Comparison by Strategy

| Strategy | Example Use Case | Monthly Cost Range |
|----------|------------------|-------------------|
| **Backup & Restore** | Small blog, internal tools | $100 - $300 |
| **Pilot Light** | E-commerce, API services | $500 - $1,500 |
| **Warm Standby** | Banking apps, critical SaaS | $2,000 - $4,000 |
| **Multi-Site** | Global platforms, fintech | $5,000 - $15,000+ |

---

## How to Run These Examples

### Interactive Mode:
```bash
npm start
# Follow the prompts with values from any example above
```

### Generate Exam Scenarios:
```bash
npm start
# Select "View Exam Scenarios" from the menu
```

---

## Sample Output Structure

After running the tool, you'll find these files in `output/`:

```
output/
├── dr-plan-pilot_light-2024-01-15.md      # Complete DR plan
├── dr-plan-pilot_light-2024-01-15.tf      # Terraform template
├── dr-plan-pilot_light-2024-01-15.yaml    # CloudFormation template
└── aws-dr-exam-scenarios.md               # Exam prep guide
```

---

## Next Steps After Generation

1. **Review the plan** with your team
2. **Customize Terraform/CloudFormation** templates for your environment
3. **Test in a sandbox** environment first
4. **Execute the implementation checklist** phase by phase
5. **Schedule your first DR drill** within 30 days
6. **Set up monitoring** dashboards
7. **Document any customizations** made

---

## Tips for Best Results

- Be realistic about RTO/RPO requirements - don't over-engineer
- Consider your actual traffic patterns when estimating costs
- Factor in data transfer costs if you have large datasets
- Test, test, test - regular DR drills are essential
- Keep runbooks updated as your infrastructure evolves
- Review and optimize costs quarterly
