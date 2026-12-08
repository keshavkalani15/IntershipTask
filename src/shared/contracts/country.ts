import type { PortfolioMetrics, ProjectBrief, ProjectHealth, ReportingContext } from './dashboard';

export const COUNTRY_GROUP_KINDS = ['program', 'scheme', 'state', 'category', 'region'] as const;
export type CountryGroupKind = typeof COUNTRY_GROUP_KINDS[number];
export const COUNTRY_ASSISTANT_INTENTS = ['country-overall', 'country-flagship', 'country-regional'] as const;
export type CountryAssistantIntent = typeof COUNTRY_ASSISTANT_INTENTS[number];
export interface CountryGroup {
  id: string;
  label: string;
  kind: CountryGroupKind;
  metrics: PortfolioMetrics;
  health: ProjectHealth;
  needsAttention: boolean;
}
export interface CountryState extends CountryGroup { isNorthEast: boolean }
export interface CountryResponse {
  context: ReportingContext;
  metrics: PortfolioMetrics;
  totalLengthKm: number;
  overdueProjects: number;
  programs: CountryGroup[];
  flagshipCategories: CountryGroup[];
  schemes: CountryGroup[];
  states: CountryState[];
  northEast: CountryGroup;
}
export interface CountryGroupResponse {
  context: ReportingContext;
  group: CountryGroup;
  projects: ProjectBrief[];
}
