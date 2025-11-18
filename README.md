# AWS Disaster Recovery Planner

An interactive CLI tool that generates comprehensive disaster recovery plans for AWS workloads. Get tailored DR strategies, architecture diagrams, cost estimates, IaC templates, runbooks, and testing schedules based on your specific requirements.

## Features

- **🎯 Intelligent Strategy Recommendation** - Get the optimal DR strategy based on your RTO, RPO, and budget
- **💰 Detailed Cost Analysis** - Comprehensive cost breakdowns and comparison matrices
- **🏗️ Infrastructure as Code** - Auto-generated Terraform and CloudFormation templates
- **📊 Architecture Diagrams** - Mermaid diagrams showing your DR architecture
- **📋 Implementation Checklists** - Step-by-step guides for deploying your DR solution
- **📖 Failover Runbooks** - Detailed procedures for disaster scenarios
- **🧪 Testing Schedules** - Comprehensive DR testing and validation plans
- **📚 Exam Scenarios** - AWS certification exam scenario mappings

## Supported DR Strategies

| Strategy | RTO | RPO | Use Case | Starting Cost |
|----------|-----|-----|----------|--------------|
| **Backup & Restore** | 8h | 24h | Non-critical workloads, limited budget | ~$100/mo |
| **Pilot Light** | 4h | 1h | Production workloads, moderate budget | ~$500/mo |
| **Warm Standby** | 1h | 5m | Business-critical applications | ~$2,000/mo |
| **Multi-Site Active-Active** | ~0 | ~0 | Mission-critical, zero downtime | $5,000+/mo |

## Installation

### Prerequisites

- Node.js 16+ and npm
- AWS CLI (optional, for deploying templates)
- Terraform (optional, for IaC deployment)

### Install

```bash
# Clone the repository
git clone https://github.com/yourusername/aws-dr-planner.git
cd aws-dr-planner

# Install dependencies
npm install

# Build the project
npm run build

# Run the CLI
npm start
# or
node dist/index.js
```

### Global Installation

```bash
# Install globally
npm install -g .

# Run from anywhere
aws-dr-planner
```

## Usage

### Interactive Mode

Simply run the tool and answer the prompts:

```bash
npm start
```

You'll be asked about:
1. **Application Type** - Web app, database, API service, etc.
2. **RTO Requirement** - Maximum acceptable downtime
3. **RPO Requirement** - Maximum acceptable data loss
4. **Budget** - Monthly DR budget in USD
5. **AWS Regions** - Primary and DR regions
6. **Compliance** - Any regulatory requirements

### Example Session

```
╔═══════════════════════════════════════════════════════════════╗
║           AWS Disaster Recovery Planner                      ║
╚═══════════════════════════════════════════════════════════════╝

? What would you like to do? 🎯 Generate DR Plan
? What type of application are you protecting? 🌐 Web Application
? What is your Recovery Time Objective (RTO) in hours? 4
? What is your Recovery Point Objective (RPO) in hours? 1
? What is your monthly budget for DR (in USD)? 1000
? Primary AWS region: us-east-1
? DR AWS region: us-west-2
? Do you have compliance requirements? No

📊 Analyzing requirements and generating DR plan...

💡 Recommendation: Pilot Light
   Based on your requirements (RTO: 4h, RPO: 1h, Budget: $1000/month),
   Pilot Light is the optimal choice...
```

## Generated Outputs

The tool generates comprehensive documentation and code in the `output/` directory:

### 1. Markdown Report (`dr-plan-{strategy}-{date}.md`)

Complete DR plan including:
- Executive summary
- Recommended strategy with justification
- Architecture diagrams
- Detailed cost breakdown
- Implementation checklist (with time estimates)
- Complete failover/failback runbooks
- Testing and validation schedules
- Troubleshooting guides
- Team roles and responsibilities

### 2. Terraform Template (`dr-plan-{strategy}-{date}.tf`)

Ready-to-deploy Terraform configuration featuring:
- VPC and networking setup in both regions
- Database configuration (RDS, Aurora Global Database, etc.)
- Compute resources (EC2, Auto Scaling)
- Load balancers and DNS (Route53)
- Backup and snapshot policies
- Monitoring and alerting (CloudWatch)
- IAM roles and policies
- S3 cross-region replication

### 3. CloudFormation Template (`dr-plan-{strategy}-{date}.yaml`)

Equivalent CloudFormation stack with all resources defined

### 4. Exam Scenarios Guide (`aws-dr-exam-scenarios.md`)

Study guide for AWS certifications with:
- 10+ realistic exam scenarios
- Correct answer explanations
- AWS services mapping
- Decision flow charts
- Common pitfalls to avoid

## DR Strategies Explained

### Backup & Restore
**Best for:** Non-critical workloads, tight budgets

- Regular backups to S3
- Infrastructure provisioned on-demand during disaster
- Lowest cost, longer recovery time
- **Key Services:** S3, AWS Backup, RDS Snapshots, DLM

### Pilot Light
**Best for:** Production workloads, moderate RTO/RPO

- Core components always running in DR region
- Database continuously replicated
- Quick scale-up during disaster
- **Key Services:** RDS Read Replicas, EC2 Auto Scaling, Route53

### Warm Standby
**Best for:** Business-critical applications

- Fully functional DR environment at reduced capacity (50%)
- Near real-time replication
- Can handle load immediately, scales to 100% quickly
- **Key Services:** Multi-AZ RDS, Auto Scaling, ALB, CloudWatch

### Multi-Site Active-Active
**Best for:** Mission-critical, zero-downtime requirements

- Full production capacity in all regions
- Synchronous replication (zero data loss)
- Automatic failover
- Global traffic distribution
- **Key Services:** Aurora Global Database, DynamoDB Global Tables, Global Accelerator

## Cost Optimization Tips

1. **Right-size your DR environment** - Don't over-provision
2. **Use Reserved Instances** for always-on components
3. **Leverage S3 storage classes** - Use IA/Glacier for backups
4. **Implement lifecycle policies** - Auto-delete old backups
5. **Monitor and adjust** - Regular cost reviews
6. **Consider Savings Plans** for predictable workloads

## Testing Your DR Plan

Regular testing is critical. The tool generates testing schedules including:

- **Daily:** Backup verification, health checks
- **Weekly:** Replication validation, spot restore tests
- **Monthly:** Partial failover drills
- **Quarterly:** Full DR drills
- **Semi-annually:** Tabletop exercises, chaos engineering

## Architecture Examples

### Pilot Light Architecture

```
Primary Region (Active)          DR Region (Pilot Light)
┌─────────────────┐             ┌─────────────────┐
│  Users          │             │                 │
│      ↓          │             │                 │
│   Route53 ──────┼─────────────→  Route53        │
│      ↓          │ (Failover)  │    (Ready)      │
│    ALB          │             │                 │
│   ↙  ↘          │             │     ALB         │
│ EC2  EC2        │             │   (Ready)       │
│   ↓             │             │                 │
│  RDS ═══════════┼═════════════→  RDS Replica    │
│ (Primary)       │ (Continuous │  (Standby)      │
│                 │ Replication)│                 │
│  S3  ─ ─ ─ ─ ─ ┼ ─ ─ ─ ─ ─ ─→  S3 Backup       │
│                 │   (CRR)     │                 │
└─────────────────┘             └─────────────────┘
```

## Project Structure

```
aws-dr-planner/
├── src/
│   ├── types/              # TypeScript type definitions
│   ├── strategies/         # DR strategy patterns and recommendation engine
│   ├── calculators/        # Cost calculation logic
│   ├── generators/         # Report, checklist, runbook generators
│   ├── templates/          # IaC template generators
│   │   ├── terraform/
│   │   └── cloudformation/
│   └── index.ts           # CLI entry point
├── output/                # Generated files (created automatically)
├── package.json
├── tsconfig.json
└── README.md
```

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build
npm run build

# Run tests (if implemented)
npm test
```

## Contributing

Contributions welcome! Areas for improvement:

- Additional application types
- More granular cost calculations
- CloudFormation template enhancements
- Additional AWS services support
- CI/CD integration
- Automated testing

## License

MIT License - see LICENSE file

## Acknowledgments

Based on AWS best practices and whitepapers:
- [Disaster Recovery of Workloads on AWS](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/)
- [AWS Well-Architected Framework - Reliability Pillar](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/)

## Support

- 📧 Email: support@example.com
- 🐛 Issues: [GitHub Issues](https://github.com/yourusername/aws-dr-planner/issues)
- 📖 Docs: [Full Documentation](https://github.com/yourusername/aws-dr-planner/wiki)

## Roadmap

- [ ] Multi-cloud DR support (AWS + Azure/GCP)
- [ ] Cost forecasting with trending
- [ ] Integration with AWS Organizations
- [ ] DR plan comparison tool
- [ ] Automated DR testing orchestration
- [ ] Slack/Teams notifications
- [ ] Web UI version
- [ ] CI/CD pipeline templates

---

**Disclaimer:** Cost estimates are approximate and based on US East pricing. Actual costs may vary based on usage, region, and AWS pricing changes. Always validate with AWS Cost Calculator and your specific requirements.
