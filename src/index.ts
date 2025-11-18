#!/usr/bin/env node

import inquirer from 'inquirer';
import { ApplicationType, DRPlan, DRRequirements } from './types';
import { recommendStrategy, getPatternByStrategy } from './strategies/drPatterns';
import { calculateCost } from './calculators/costCalculator';
import { generateArchitectureDiagram } from './generators/architectureDiagram';
import { generateImplementationChecklist } from './generators/checklist';
import { generateRunbook } from './generators/runbook';
import { generateTestingSchedule } from './generators/testingSchedule';
import { generateTerraformTemplate } from './templates/terraform/generator';
import { generateCloudFormationTemplate } from './templates/cloudformation/generator';
import { generateMarkdownReport, saveReportToFile } from './generators/reportGenerator';
import { generateExamScenariosReport } from './generators/examScenarios';
import * as fs from 'fs';
import * as path from 'path';

console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║           AWS Disaster Recovery Planner                      ║
║                                                               ║
║     Generate comprehensive DR plans for AWS workloads        ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
`);

async function main() {
  try {
    // Main menu
    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'What would you like to do?',
        choices: [
          { name: '🎯 Generate DR Plan', value: 'generate' },
          { name: '📚 View Exam Scenarios', value: 'exam' },
          { name: '❌ Exit', value: 'exit' }
        ]
      }
    ]);

    if (action === 'exit') {
      console.log('\nThank you for using AWS DR Planner!\n');
      process.exit(0);
    }

    if (action === 'exam') {
      await generateExamScenarios();
      return;
    }

    // Gather requirements
    const requirements = await gatherRequirements();

    // Generate DR plan
    console.log('\n📊 Analyzing requirements and generating DR plan...\n');
    const plan = generateDRPlan(requirements);

    // Display summary
    displayPlanSummary(plan);

    // Ask what to generate
    const { outputs } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'outputs',
        message: 'What would you like to generate?',
        choices: [
          { name: '📄 Markdown Report', value: 'report', checked: true },
          { name: '🏗️  Terraform Template', value: 'terraform', checked: true },
          { name: '☁️  CloudFormation Template', value: 'cloudformation', checked: true },
          { name: '📊 Cost Comparison Matrix', value: 'costs', checked: false }
        ],
        validate: (answer) => {
          if (answer.length < 1) {
            return 'You must choose at least one output.';
          }
          return true;
        }
      }
    ]);

    // Generate outputs
    await generateOutputs(plan, requirements, outputs);

    console.log('\n✅ DR Plan generation complete!\n');

    // Ask if user wants to continue
    const { continue: shouldContinue } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'continue',
        message: 'Would you like to generate another plan?',
        default: false
      }
    ]);

    if (shouldContinue) {
      await main();
    } else {
      console.log('\nThank you for using AWS DR Planner!\n');
    }

  } catch (error) {
    if ((error as any).isTtyError) {
      console.error('Prompt couldn\'t be rendered in the current environment');
    } else {
      console.error('An error occurred:', error);
    }
    process.exit(1);
  }
}

async function gatherRequirements(): Promise<DRRequirements> {
  const answers = await inquirer.prompt([
    {
      type: 'list',
      name: 'applicationType',
      message: 'What type of application are you protecting?',
      choices: [
        { name: '🌐 Web Application', value: ApplicationType.WEB_APP },
        { name: '🗄️  Database', value: ApplicationType.DATABASE },
        { name: '📁 File Storage', value: ApplicationType.FILE_STORAGE },
        { name: '🔌 API Service', value: ApplicationType.API_SERVICE },
        { name: '🔧 Microservices', value: ApplicationType.MICROSERVICES },
        { name: '📊 Data Warehouse', value: ApplicationType.DATA_WAREHOUSE },
        { name: '📡 Streaming Application', value: ApplicationType.STREAMING_APP },
        { name: '📱 Mobile Backend', value: ApplicationType.MOBILE_BACKEND }
      ]
    },
    {
      type: 'number',
      name: 'rto',
      message: 'What is your Recovery Time Objective (RTO) in hours?',
      default: 4,
      validate: (value) => {
        if (value < 0) return 'RTO must be a positive number';
        if (value > 168) return 'RTO seems unusually high (> 1 week)';
        return true;
      }
    },
    {
      type: 'number',
      name: 'rpo',
      message: 'What is your Recovery Point Objective (RPO) in hours?',
      default: 1,
      validate: (value) => {
        if (value < 0) return 'RPO must be a positive number';
        return true;
      }
    },
    {
      type: 'number',
      name: 'budget',
      message: 'What is your monthly budget for DR (in USD)?',
      default: 1000,
      validate: (value) => {
        if (value < 0) return 'Budget must be a positive number';
        return true;
      }
    },
    {
      type: 'input',
      name: 'primaryRegion',
      message: 'Primary AWS region:',
      default: 'us-east-1'
    },
    {
      type: 'input',
      name: 'drRegion',
      message: 'DR AWS region:',
      default: 'us-west-2'
    },
    {
      type: 'confirm',
      name: 'hasCompliance',
      message: 'Do you have compliance requirements?',
      default: false
    }
  ]);

  let complianceRequirements: string[] = [];
  if (answers.hasCompliance) {
    const { compliance } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'compliance',
        message: 'Select applicable compliance requirements:',
        choices: [
          'HIPAA',
          'PCI-DSS',
          'SOC 2',
          'GDPR',
          'FedRAMP',
          'ISO 27001'
        ]
      }
    ]);
    complianceRequirements = compliance;
  }

  return {
    applicationType: answers.applicationType,
    rto: answers.rto,
    rpo: answers.rpo,
    budget: answers.budget,
    regions: [answers.primaryRegion, answers.drRegion],
    complianceRequirements
  };
}

function generateDRPlan(requirements: DRRequirements): DRPlan {
  // Get recommended strategy
  const { recommended, alternatives, reasoning } = recommendStrategy(
    requirements.rto,
    requirements.rpo,
    requirements.budget
  );

  console.log(`\n💡 Recommendation: ${recommended.name}`);
  console.log(`   ${reasoning}\n`);

  // Calculate costs
  const costBreakdown = calculateCost(recommended.strategy, requirements.applicationType);

  // Generate architecture diagram
  const architecture = generateArchitectureDiagram(
    recommended.strategy,
    requirements.applicationType,
    requirements.regions
  );

  // Generate checklist
  const implementationChecklist = generateImplementationChecklist(recommended.strategy);

  // Generate runbook
  const runbook = generateRunbook(
    recommended.strategy,
    requirements.regions[0],
    requirements.regions[1]
  );

  // Generate testing schedule
  const testingSchedule = generateTestingSchedule(recommended.strategy);

  // Generate IaC templates
  const terraformTemplate = generateTerraformTemplate(
    recommended.strategy,
    requirements.applicationType,
    requirements.regions[0],
    requirements.regions[1]
  );

  const cloudFormationTemplate = generateCloudFormationTemplate(
    recommended.strategy,
    requirements.applicationType,
    requirements.regions[0],
    requirements.regions[1]
  );

  return {
    requirements,
    recommendedStrategy: recommended,
    alternativeStrategies: alternatives,
    architecture,
    costBreakdown,
    implementationChecklist,
    terraformTemplate,
    cloudFormationTemplate,
    runbook,
    testingSchedule
  };
}

function displayPlanSummary(plan: DRPlan) {
  console.log('┌─────────────────────────────────────────────────────────────┐');
  console.log('│                    DR PLAN SUMMARY                          │');
  console.log('├─────────────────────────────────────────────────────────────┤');
  console.log(`│ Strategy:      ${plan.recommendedStrategy.name.padEnd(44)} │`);
  console.log(`│ RTO:           ${(plan.recommendedStrategy.rto + ' hours').padEnd(44)} │`);
  console.log(`│ RPO:           ${(plan.recommendedStrategy.rpo + ' hours').padEnd(44)} │`);
  console.log(`│ Monthly Cost:  $${plan.costBreakdown.total.toFixed(2).padEnd(43)} │`);
  console.log(`│ Complexity:    ${plan.recommendedStrategy.complexityLevel.padEnd(44)} │`);
  console.log('└─────────────────────────────────────────────────────────────┘');
  console.log('');
}

async function generateOutputs(plan: DRPlan, requirements: DRRequirements, outputs: string[]) {
  const outputDir = path.join(process.cwd(), 'output');

  // Create output directory
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
  const baseFilename = `dr-plan-${plan.recommendedStrategy.strategy}-${timestamp}`;

  if (outputs.includes('report')) {
    console.log('\n📝 Generating markdown report...');
    const report = generateMarkdownReport(plan);
    const reportPath = path.join(outputDir, `${baseFilename}.md`);
    fs.writeFileSync(reportPath, report, 'utf8');
    console.log(`   ✓ Saved to: ${reportPath}`);
  }

  if (outputs.includes('terraform')) {
    console.log('\n🏗️  Generating Terraform template...');
    const tfPath = path.join(outputDir, `${baseFilename}.tf`);
    fs.writeFileSync(tfPath, plan.terraformTemplate, 'utf8');
    console.log(`   ✓ Saved to: ${tfPath}`);
  }

  if (outputs.includes('cloudformation')) {
    console.log('\n☁️  Generating CloudFormation template...');
    const cfPath = path.join(outputDir, `${baseFilename}.yaml`);
    fs.writeFileSync(cfPath, plan.cloudFormationTemplate, 'utf8');
    console.log(`   ✓ Saved to: ${cfPath}`);
  }

  if (outputs.includes('costs')) {
    console.log('\n💰 Cost breakdown:');
    console.log(`   Compute:    $${plan.costBreakdown.compute.toFixed(2)}`);
    console.log(`   Storage:    $${plan.costBreakdown.storage.toFixed(2)}`);
    console.log(`   Network:    $${plan.costBreakdown.network.toFixed(2)}`);
    console.log(`   Database:   $${plan.costBreakdown.database.toFixed(2)}`);
    console.log(`   Monitoring: $${plan.costBreakdown.monitoring.toFixed(2)}`);
    console.log(`   ─────────────────────`);
    console.log(`   Total:      $${plan.costBreakdown.total.toFixed(2)}/month`);
  }
}

async function generateExamScenarios() {
  console.log('\n📚 Generating AWS exam scenario guide...\n');

  const report = generateExamScenariosReport();
  const outputDir = path.join(process.cwd(), 'output');

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const filepath = path.join(outputDir, 'aws-dr-exam-scenarios.md');
  fs.writeFileSync(filepath, report, 'utf8');

  console.log(`✓ Exam scenarios guide saved to: ${filepath}\n`);

  const { viewNow } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'viewNow',
      message: 'Would you like to view the scenarios now?',
      default: false
    }
  ]);

  if (viewNow) {
    console.log('\n' + report);
  }
}

// Start the application
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
