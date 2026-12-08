import type { PortfolioResponse, ProjectReference } from '../../../shared/contracts/portfolio';
import type { Portfolio, ProjectRecord } from '../reporting/repository';
import { projectBrief, summarise } from '../reporting/service';
import { countryGroup, countryResponse, grouped, rankGroups } from '../country-overview/service';

const reference = (p: ProjectRecord): ProjectReference => ({ id: p.project_id, name: p.project_name, state: p.state_name });
export function portfolioResponse(data: Portfolio): PortfolioResponse {
  const country = countryResponse(data);
  const projectMap = new Map(data.projects.map(p => [p.project_id, p]));
  const regions = [...new Set(data.projects.map(p => p.region))].sort().map(region =>
    countryGroup(region.toLowerCase().replace(/\s+/g, '-'), region, 'region', data.projects.filter(p => p.region === region)));
  const healthOrder = { 'At Risk': 0, 'To Watch': 1, 'On Track': 2 };
  return {
    context: data.context, metrics: summarise(data.projects),
    projects: [...data.projects].sort((a, b) => healthOrder[a.health] - healthOrder[b.health] || b.attention_score - a.attention_score || a.project_id.localeCompare(b.project_id)).map(projectBrief),
    programs: rankGroups(grouped(data.projects, 'program_id', 'program_name', 'program')),
    schemes: rankGroups(grouped(data.projects, 'scheme_id', 'scheme_name', 'scheme')),
    categories: country.flagshipCategories, regions,
    states: country.states.map(state => ({ ...state, region: data.projects.find(p => p.state_code === state.id)?.region ?? '' })),
    meetings: [...data.meetings].sort((a, b) => Number(b.status === 'Scheduled') - Number(a.status === 'Scheduled') || (a.status === 'Scheduled' ? a.scheduled_at.localeCompare(b.scheduled_at) : b.scheduled_at.localeCompare(a.scheduled_at))).map(meeting => ({
      id: meeting.meeting_id, title: meeting.title, scheduledAt: meeting.scheduled_at, status: meeting.status,
      chairRole: meeting.chair_role ?? 'Not specified', agenda: meeting.agenda,
      projects: [...new Set((meeting.project_ids ?? '').split(',').filter(Boolean))].flatMap(id => { const p = projectMap.get(id); return p ? [reference(p)] : []; }),
    })),
    directives: data.directives.map(directive => ({
      id: directive.directive_id, title: directive.title, ownerOffice: directive.owner_office,
      issuedOn: directive.issued_on, dueDate: directive.due_date, status: directive.status,
      priority: directive.priority ?? 'Not specified', closedOn: directive.closed_on ?? null,
      overdueDays: directive.status !== 'Closed' && directive.due_date < data.context.reportingDate
        ? Math.round((Date.parse(`${data.context.reportingDate}T00:00:00Z`) - Date.parse(`${directive.due_date}T00:00:00Z`)) / 86400000) : 0,
      project: projectMap.has(directive.project_id) ? reference(projectMap.get(directive.project_id)!) : null,
    })),
  };
}
