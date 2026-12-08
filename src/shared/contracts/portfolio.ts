import type { CountryGroup, CountryState } from './country';
import type { PortfolioMetrics, ProjectBrief, ReportingContext } from './dashboard';

export interface ProjectReference { id: string; name: string; state: string }
export interface PortfolioMeeting {
  id: string; title: string; scheduledAt: string; status: string;
  chairRole: string; agenda: string; projects: ProjectReference[];
}
export interface PortfolioDirective {
  id: string; title: string; ownerOffice: string; issuedOn: string; dueDate: string;
  status: string; priority: string; closedOn: string | null; overdueDays: number;
  project: ProjectReference | null;
}
export interface PortfolioResponse {
  context: ReportingContext; metrics: PortfolioMetrics; projects: ProjectBrief[];
  programs: CountryGroup[]; schemes: CountryGroup[]; categories: CountryGroup[];
  states: Array<CountryState & { region: string }>; regions: CountryGroup[];
  meetings: PortfolioMeeting[]; directives: PortfolioDirective[];
}
