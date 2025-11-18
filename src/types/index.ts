export enum ApplicationType {
  WEB_APP = 'web_app',
  DATABASE = 'database',
  FILE_STORAGE = 'file_storage',
  API_SERVICE = 'api_service',
  MICROSERVICES = 'microservices',
  DATA_WAREHOUSE = 'data_warehouse',
  STREAMING_APP = 'streaming_app',
  MOBILE_BACKEND = 'mobile_backend'
}

export enum DRStrategy {
  BACKUP_RESTORE = 'backup_restore',
  PILOT_LIGHT = 'pilot_light',
  WARM_STANDBY = 'warm_standby',
  MULTI_SITE = 'multi_site'
}

export interface DRRequirements {
  applicationType: ApplicationType;
  rto: number; // Recovery Time Objective in hours
  rpo: number; // Recovery Point Objective in hours
  budget: number; // Monthly budget in USD
  regions: string[]; // AWS regions (primary and DR)
  complianceRequirements?: string[];
}

export interface DRPattern {
  strategy: DRStrategy;
  name: string;
  description: string;
  rpo: number; // hours
  rto: number; // hours
  minBudget: number; // $/month
  complexityLevel: 'Low' | 'Medium' | 'High' | 'Very High';
  features: string[];
}

export interface CostBreakdown {
  compute: number;
  storage: number;
  network: number;
  database: number;
  backup: number;
  monitoring: number;
  total: number;
  breakdown: {
    service: string;
    cost: number;
    description: string;
  }[];
}

export interface DRPlan {
  requirements: DRRequirements;
  recommendedStrategy: DRPattern;
  alternativeStrategies: DRPattern[];
  architecture: string; // Mermaid diagram
  costBreakdown: CostBreakdown;
  implementationChecklist: ChecklistItem[];
  terraformTemplate: string;
  cloudFormationTemplate: string;
  runbook: Runbook;
  testingSchedule: TestingSchedule;
}

export interface ChecklistItem {
  phase: string;
  task: string;
  description: string;
  estimatedTime: string;
  dependencies?: string[];
  awsServices: string[];
}

export interface RunbookStep {
  step: number;
  action: string;
  command?: string;
  expectedOutcome: string;
  rollbackProcedure?: string;
  estimatedDuration: string;
}

export interface Runbook {
  title: string;
  overview: string;
  prerequisites: string[];
  failoverSteps: RunbookStep[];
  failbackSteps: RunbookStep[];
  troubleshooting: {
    issue: string;
    solution: string;
  }[];
  contacts: {
    role: string;
    responsibility: string;
  }[];
}

export interface TestingSchedule {
  strategy: DRStrategy;
  tests: {
    type: string;
    frequency: string;
    duration: string;
    participants: string[];
    successCriteria: string[];
    documentation: string;
  }[];
}

export interface ExamScenario {
  scenario: string;
  requirements: {
    rto?: string;
    rpo?: string;
    constraint?: string;
  };
  correctStrategy: DRStrategy;
  explanation: string;
  awsServicesUsed: string[];
}
