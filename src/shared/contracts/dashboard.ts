export const MODULE_IDS = ['country', 'programs', 'regions', 'projects', 'finance', 'meetings'] as const;
export type ModuleId = typeof MODULE_IDS[number];
export const ASSISTANT_INTENTS = ['priorities', 'rajasthan', 'costs', 'briefing', 'country-overall', 'country-flagship', 'country-regional'] as const;
export type AssistantIntent = typeof ASSISTANT_INTENTS[number];
export type ProjectHealth = 'On Track' | 'To Watch' | 'At Risk';

export interface ReportingContext {
  reportingDate: string;
  previousReportingDate: string;
  isFictional: boolean;
}

export interface ProjectBrief {
  id: string; name: string; state: string; stateCode: string;
  region: string; program: string; scheme: string; category: string;
  health: ProjectHealth; healthReasons: string[]; safetyHold: boolean;
  plannedProgress: number; actualProgress: number; progressGap: number;
  budgetCr: number; spendCr: number; forecastCr: number; lengthKm: number;
  overdueDays: number; issue: string; action: string | null;
  owner: string | null; actionDueDate: string | null;
  contractor: string; targetDate: string; completedDate: string | null;
}

export interface PortfolioMetrics {
  projectCount: number; stateCount: number; programCount: number;
  onTrack: number; toWatch: number; atRisk: number;
  budgetCr: number; spendCr: number; forecastCr: number;
  plannedProgress: number; actualProgress: number;
}
export interface ModuleMetric { id: ModuleId; value: number; label: string; unit?: 'crore' }
export interface ProjectUpdate {
  id: string; projectId: string; date: string; type: string; summary: string;
}
export interface HomeResponse {
  context: ReportingContext;
  metrics: PortfolioMetrics;
  changes: { newlyAtRisk: number; recovered: number; completed: number };
  attention: ProjectBrief[];
  modules: ModuleMetric[];
  updates: ProjectUpdate[];
}
export interface ProjectResponse { context: ReportingContext; project: ProjectBrief }
export interface PreviewRow { id: string; title: string; detail: string; value: string; projectId?: string }
export interface ModuleResponse {
  context: ReportingContext; id: ModuleId; title: string;
  description: string; rows: PreviewRow[]; note: string;
}
export interface AssistantResponse {
  context: ReportingContext; intent: AssistantIntent; title: string;
  introduction: string; facts: string[];
  projects: Array<{ id: string; name: string; state: string }>;
  note: string;
}
