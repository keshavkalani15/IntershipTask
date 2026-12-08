import type { AssistantResponse } from '../../../shared/contracts/dashboard';
import type { CountryAssistantIntent, CountryGroup, CountryGroupKind, CountryGroupResponse, CountryResponse, CountryState } from '../../../shared/contracts/country';
import type { Portfolio, ProjectRecord } from '../reporting/repository';
import { projectBrief, rankedAttention, round, summarise } from '../reporting/service';

export const FLAGSHIP_CATEGORIES = [
  { id: 'corridors', label: 'National Corridors', category: 'National Corridor' },
  { id: 'border', label: 'National Security & Border Connectivity', category: 'Border' },
  { id: 'partnership', label: 'World Bank / Global Partnerships', category: 'World Bank' },
] as const;

export function countryGroup(id: string, label: string, kind: CountryGroupKind, projects: ProjectRecord[]): CountryGroup {
  const metrics = summarise(projects);
  return { id, label, kind, metrics, health: metrics.atRisk ? 'At Risk' : metrics.toWatch ? 'To Watch' : 'On Track', needsAttention: metrics.atRisk + metrics.toWatch > 0 };
}

export function grouped(projects: ProjectRecord[], key: 'program_id' | 'scheme_id' | 'state_code', label: 'program_name' | 'scheme_name' | 'state_name', kind: CountryGroupKind): CountryGroup[] {
  const groups = new Map<string, ProjectRecord[]>();
  for (const project of projects) groups.set(project[key], [...(groups.get(project[key]) ?? []), project]);
  return [...groups].map(([id, rows]) => countryGroup(id, rows[0][label], kind, rows));
}

export function rankGroups(groups: CountryGroup[]) {
  return [...groups].sort((a, b) => b.metrics.atRisk - a.metrics.atRisk || b.metrics.budgetCr - a.metrics.budgetCr || a.label.localeCompare(b.label));
}

export function countryResponse(data: Portfolio): CountryResponse {
  const projects = data.projects;
  const states: CountryState[] = grouped(projects, 'state_code', 'state_name', 'state').map(group => ({
    ...group, isNorthEast: projects.some(p => p.state_code === group.id && p.region === 'North-East'),
  }));
  states.sort((a, b) => b.metrics.atRisk - a.metrics.atRisk ||
    (b.metrics.plannedProgress - b.metrics.actualProgress) - (a.metrics.plannedProgress - a.metrics.actualProgress) || a.label.localeCompare(b.label));
  return {
    context: data.context,
    metrics: summarise(projects),
    totalLengthKm: round(projects.reduce((sum, p) => sum + p.length_km, 0)),
    overdueProjects: projects.filter(p => p.overdue_days > 0).length,
    programs: rankGroups(grouped(projects, 'program_id', 'program_name', 'program')).slice(0, 10),
    schemes: rankGroups(grouped(projects, 'scheme_id', 'scheme_name', 'scheme')).slice(0, 5),
    flagshipCategories: FLAGSHIP_CATEGORIES.map(c => countryGroup(c.id, c.label, 'category', projects.filter(p => p.category === c.category))),
    states,
    northEast: countryGroup('north-east', 'North-East states', 'region', projects.filter(p => p.region === 'North-East')),
  };
}

export function countryGroupResponse(data: Portfolio, kind: CountryGroupKind, id: string): CountryGroupResponse | null {
  let projects: ProjectRecord[] = [], label = '';
  if (kind === 'program') { projects = data.projects.filter(p => p.program_id === id); label = projects[0]?.program_name ?? ''; }
  else if (kind === 'scheme') { projects = data.projects.filter(p => p.scheme_id === id); label = projects[0]?.scheme_name ?? ''; }
  else if (kind === 'state') { projects = data.projects.filter(p => p.state_code === id); label = projects[0]?.state_name ?? ''; }
  else if (kind === 'category') {
    const category = FLAGSHIP_CATEGORIES.find(c => c.id === id);
    if (!category) return null;
    projects = data.projects.filter(p => p.category === category.category); label = category.label;
  } else if (id === 'north-east') { projects = data.projects.filter(p => p.region === 'North-East'); label = 'North-East states'; }
  if (!label) return null;
  const order = { 'At Risk': 0, 'To Watch': 1, 'On Track': 2 };
  const sorted = [...projects].sort((a, b) => order[a.health] - order[b.health] || b.attention_score - a.attention_score || a.project_id.localeCompare(b.project_id));
  return { context: data.context, group: countryGroup(id, label, kind, projects), projects: sorted.map(projectBrief) };
}

const money = (n: number) => `INR ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)} crore`;
function groupFact(group: CountryGroup) {
  const m = group.metrics;
  return `${group.label}: ${m.projectCount} projects (${m.onTrack} On Track, ${m.toWatch} To Watch, ${m.atRisk} At Risk); progress ${m.actualProgress}% actual / ${m.plannedProgress}% planned; spend ${money(m.spendCr)} / ${money(m.budgetCr)} budget.`;
}

/** Same factual answer contract as Home; no user-supplied prompts or SQL execute. */
export function countryAssistant(data: Portfolio, intent: CountryAssistantIntent): AssistantResponse {
  const report = countryResponse(data);
  let title: string, introduction: string, facts: string[], sources: ProjectRecord[];
  if (intent === 'country-overall') {
    title = 'The national delivery picture';
    introduction = 'A concise national brief from the current reporting snapshot.';
    const m = report.metrics;
    facts = [
      `${m.projectCount} projects across ${m.stateCount} states and ${m.programCount} programs: ${m.onTrack} On Track, ${m.toWatch} To Watch and ${m.atRisk} At Risk.`,
      `Length-weighted physical progress is ${m.actualProgress}% actual against ${m.plannedProgress}% planned (${round(m.plannedProgress - m.actualProgress)} percentage points difference).`,
      `Actual spend is ${money(m.spendCr)} against ${money(m.budgetCr)} approved budget. Forecast final cost is ${money(m.forecastCr)}; a forecast is not an actual spending overrun.`,
      `${report.overdueProjects} unfinished projects are past their target date. ${data.projects.filter(p => p.safety_hold === 1).length} project(s) have a safety hold.`,
    ];
    sources = rankedAttention(data.projects);
  } else if (intent === 'country-flagship') {
    title = 'Flagship programs: delivery and exposure';
    introduction = 'Selected strategic categories and the leading schemes. Categories and schemes are overlapping views and should not be added together.';
    facts = [...report.flagshipCategories.map(groupFact), ...report.schemes.map(groupFact)];
    sources = rankedAttention(data.projects.filter(p => p.category !== 'Other'));
  } else {
    title = 'Where regional attention is needed';
    introduction = 'States are ranked by At Risk count, then progress gap. The North-East is shown separately for visibility.';
    facts = [groupFact(report.northEast), ...report.states.slice(0, 5).map(groupFact)];
    sources = rankedAttention(data.projects.filter(p => p.region === 'North-East'));
  }
  return { context: data.context, intent, title, introduction, facts, projects: sources.map(p => ({ id: p.project_id, name: p.project_name, state: p.state_name })), note: 'Demo assistant · computed from sample D1 records. Suggested actions need review; no external AI is connected.' };
}
