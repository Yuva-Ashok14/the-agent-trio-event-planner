export const REQUIRED_BUDGET_CATEGORIES = [
  'Venue',
  'Food and Catering',
  'Decoration',
  'Entertainment',
  'Logistics',
  'Miscellaneous',
] as const;

export type BudgetCategoryName = (typeof REQUIRED_BUDGET_CATEGORIES)[number];

export type AgentId = 'mastermind' | 'workhorse' | 'devils_advocate';

export type AgentStatus =
  | 'Waiting'
  | 'Planning'
  | 'Executing'
  | 'Reviewing'
  | 'Needs Revision'
  | 'Approved'
  | 'Error';

export type FinalPlanStatus =
  | 'APPROVED'
  | 'APPROVED WITH WARNINGS'
  | 'NEEDS REVISION';

export type RiskLevel = 'Low' | 'Medium' | 'High';

export type WorkflowStage =
  | 'idle'
  | 'mastermind'
  | 'workhorse'
  | 'devils_advocate'
  | 'revision'
  | 'validating'
  | 'complete'
  | 'error';

export interface EventInput {
  eventType: string;
  eventDate: string;
  totalBudget: number;
  guestCount: number;
  notes?: string;
}

export interface WorkstreamItem {
  phase: string;
  objective: string;
  targetWindow: string;
  keyDeliverables: string[];
}

export interface MastermindOutput {
  executiveSummary: string;
  eventConcept: string;
  strategicPriorities: string[];
  majorWorkstreams: WorkstreamItem[];
  suggestedTimelineOverview: string;
  budgetStrategy: string;
}

export interface RawBudgetCategoryItem {
  category: string;
  allocatedAmount: number;
  rationale: string;
  keyInclusions: string[];
}

export interface BudgetCategoryItem {
  category: BudgetCategoryName;
  allocatedAmount: number;
  percentageOfBudget: number;
  costPerGuest: number;
  rationale: string;
  keyInclusions: string[];
}

export interface ScheduleItem {
  time: string;
  activity: string;
  description: string;
  duration: string;
  durationMinutes: number;
  owner: string;
}

export interface ChecklistItem {
  id: string;
  task: string;
  category: string;
  priority: 'High' | 'Medium' | 'Low';
  dueWindow: string;
  completed: boolean;
}

export interface RawWorkhorseOutput {
  executionSummary: string;
  budgetBreakdown: RawBudgetCategoryItem[];
  schedule: ScheduleItem[];
  checklist: Array<{
    task: string;
    category: string;
    priority: 'High' | 'Medium' | 'Low';
    dueWindow: string;
  }>;
  executionRecommendations: string[];
}

export interface WorkhorseOutput {
  executionSummary: string;
  budgetBreakdown: BudgetCategoryItem[];
  schedule: ScheduleItem[];
  checklist: ChecklistItem[];
  executionRecommendations: string[];
}

export interface ReviewIssue {
  area: 'Budget' | 'Schedule' | 'Tasks' | 'Logistics' | 'Risk';
  severity: 'Low' | 'Medium' | 'High';
  description: string;
}

export interface RiskItem {
  title: string;
  severity: 'Low' | 'Medium' | 'High';
  impact: string;
  mitigation: string;
}

export interface DevilsAdvocateOutput {
  reviewSummary: string;
  riskLevel: RiskLevel;
  issuesDetected: ReviewIssue[];
  missingTasks: string[];
  risks: RiskItem[];
  correctiveRecommendations: string[];
  targetAgentForRevision: 'Mastermind' | 'Workhorse' | 'Both' | 'None';
  passedReview: boolean;
}

export interface DeterministicAudit {
  userBudget: number;
  rawAllocatedTotal: number;
  finalAllocatedTotal: number;
  remainingBudget: number;
  costPerGuest: number;
  utilizationPercent: number;
  budgetWasOverLimit: boolean;
  budgetNormalizedToCap: boolean;
  missingCategories: string[];
  hardErrors: string[];
  warnings: string[];
}

export interface RevisionRecord {
  round: number;
  triggeredBy: string;
  targetAgent: 'Mastermind' | 'Workhorse' | 'Both';
  issuesAddressed: string[];
  outcomeSummary: string;
}

export interface CompleteEventPlan {
  id: string;
  generatedAt: string;
  input: EventInput;
  finalStatus: FinalPlanStatus;
  finalStatusReason: string;
  correctionRoundsUsed: number;
  maxCorrectionRounds: number;
  mastermind: MastermindOutput;
  workhorse: WorkhorseOutput;
  devilsAdvocate: DevilsAdvocateOutput;
  audit: DeterministicAudit;
  revisionHistory: RevisionRecord[];
}

export type WorkflowStreamEvent =
  | { type: 'stage'; stage: WorkflowStage; round: number; message: string }
  | {
      type: 'agent_status';
      agent: AgentId;
      status: AgentStatus;
      detail?: string;
      round: number;
    }
  | { type: 'mastermind_output'; output: MastermindOutput; round: number }
  | {
      type: 'workhorse_output';
      output: WorkhorseOutput;
      audit: DeterministicAudit;
      round: number;
    }
  | {
      type: 'devils_advocate_output';
      output: DevilsAdvocateOutput;
      round: number;
    }
  | { type: 'revision_triggered'; record: RevisionRecord }
  | { type: 'complete'; plan: CompleteEventPlan }
  | { type: 'error'; message: string; code?: string };
