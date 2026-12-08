import type { AssistantIntent, AssistantResponse, HomeResponse, ModuleId, ModuleResponse, PreviewRow } from '../../../shared/contracts/dashboard';
import type { Portfolio, ProjectRecord } from '../reporting/repository';
import { changesSincePrevious, projectBrief, rankedAttention, round, summarise } from '../reporting/service';

const money = (n: number) => `INR ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)} crore`;
const shortDate = (d: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(`${d.slice(0, 10)}T12:00:00+05:30`));

export function homeResponse(data: Portfolio): HomeResponse {
  const metrics = summarise(data.projects);
  return {
    context: data.context, metrics, changes: changesSincePrevious(data),
    attention: rankedAttention(data.projects).map(projectBrief),
    modules: [
      { id: 'country', value: metrics.projectCount, label: 'projects monitored' },
      { id: 'programs', value: new Set(data.projects.filter(p => p.health === 'At Risk').map(p => p.program_id)).size, label: 'programs with projects at risk' },
      { id: 'regions', value: metrics.stateCount, label: 'states in view' },
      { id: 'projects', value: metrics.atRisk, label: 'projects at risk' },
      { id: 'finance', value: round(metrics.forecastCr - metrics.budgetCr), label: 'net forecast cost increase', unit: 'crore' },
      { id: 'meetings', value: data.directives.filter(d => d.status !== 'Closed' && d.due_date < data.context.reportingDate).length, label: 'overdue open directives' },
    ],
    updates: data.events.map(e => ({ id: e.event_id, projectId: e.project_id, date: e.event_date, type: e.event_type, summary: e.summary })),
  };
}

function groupRows(projects: ProjectRecord[], key: 'program_name' | 'state_name'): PreviewRow[] {
  const groups = new Map<string, ProjectRecord[]>();
  projects.forEach(p => groups.set(p[key], [...(groups.get(p[key]) ?? []), p]));
  return [...groups].map(([title, group]) => {
    const m = summarise(group);
    return { id: title, title, detail: `${m.projectCount} projects · ${m.atRisk} at risk · ${m.actualProgress}% actual progress`, value: `${money(m.spendCr)} spent` };
  }).sort((a, b) => a.title.localeCompare(b.title));
}

export function moduleResponse(data: Portfolio, id: ModuleId): ModuleResponse {
  let title = '', description = '', rows: PreviewRow[] = [];
  if (id === 'country') {
    title = 'Country at a Glance'; description = 'A quick national brief. Open Country at a Glance in the sidebar for the full dashboard.';
    const m = summarise(data.projects);
    rows = [
      { id: 'coverage', title: 'National coverage', detail: `${m.stateCount} states · ${m.programCount} programs`, value: `${m.projectCount} projects` },
      { id: 'health', title: 'Project health', detail: `${m.onTrack} on track · ${m.toWatch} to watch`, value: `${m.atRisk} at risk` },
      { id: 'progress', title: 'Length-weighted progress', detail: `${m.plannedProgress}% planned`, value: `${m.actualProgress}% actual` },
    ];
  } else if (id === 'programs') {
    title = 'Flagship Programs'; description = 'Program performance across the sample road portfolio.';
    rows = groupRows(data.projects, 'program_name');
  } else if (id === 'regions') {
    title = 'Regional View'; description = 'State performance, including the North-East.';
    rows = groupRows(data.projects, 'state_name');
  } else if (id === 'projects') {
    title = 'Projects'; description = 'At Risk projects first. Open a project for its decision brief.';
    const order = { 'At Risk': 0, 'To Watch': 1, 'On Track': 2 };
    rows = [...data.projects].sort((a, b) => order[a.health] - order[b.health] || a.project_id.localeCompare(b.project_id)).map(p => ({ id: p.project_id, projectId: p.project_id, title: p.project_name, detail: `${p.state_name} · ${p.health}`, value: `${p.actual_progress_pct}% complete` }));
  } else if (id === 'finance') {
    title = 'Finance'; description = 'Actual expenditure and forecast final cost are different measures.';
    const m = summarise(data.projects);
    rows = [
      { id: 'budget', title: 'Approved portfolio budget', detail: 'Sum of approved project budgets', value: money(m.budgetCr) },
      { id: 'spent', title: 'Actual spend to date', detail: 'Expenditure recorded at the reporting cut-off', value: money(m.spendCr) },
      { id: 'forecast', title: 'Forecast final cost', detail: 'Expected total cost when works are complete', value: money(m.forecastCr) },
      { id: 'variance', title: 'Net forecast cost increase', detail: 'Portfolio forecast minus approved portfolio budget', value: money(round(m.forecastCr - m.budgetCr)) },
      ...[...data.projects].filter(p => p.actual_spend_cr > p.budget_cr).map(p => ({ id: p.project_id, projectId: p.project_id, title: p.project_name, detail: 'Actual spend already exceeds approved budget', value: money(round(p.actual_spend_cr - p.budget_cr)) })),
    ];
  } else {
    title = 'Meetings and Directives'; description = 'Upcoming reviews and open directives at the reporting cut-off.';
    rows = [
      ...data.directives.filter(d => d.status !== 'Closed').map(d => ({ id: d.directive_id, projectId: d.project_id, title: d.title, detail: `${d.owner_office} · ${d.status}`, value: `${d.due_date < data.context.reportingDate ? 'Overdue' : 'Due'} ${shortDate(d.due_date)}` })),
      ...data.meetings.filter(m => m.status === 'Scheduled' && m.scheduled_at.slice(0, 10) >= data.context.reportingDate).map(m => ({ id: m.meeting_id, title: m.title, detail: m.agenda, value: shortDate(m.scheduled_at) })),
    ];
  }
  return { context: data.context, id, title, description, rows, note: 'Read-only sample portfolio. Dates and values use the reporting cut-off.' };
}

/** An intentional provider boundary: real AI can replace this without changing UI contracts. */
export function demoAssistant(data: Portfolio, intent: AssistantIntent): AssistantResponse {
  const national = summarise(data.projects);
  let title = '', introduction = '', facts: string[] = [], projects: ProjectRecord[] = [];
  if (intent === 'priorities') {
    title = 'Your priority brief'; introduction = 'These five projects lead the documented attention ranking. Safety holds receive the highest individual weighting.';
    projects = rankedAttention(data.projects);
    if (!projects.length) introduction = 'No projects are currently classified At Risk at this reporting cut-off. Continue monitoring the projects marked To Watch.';
    facts = projects.map(p => `${p.state_name}: ${p.key_issue}. Recommended action: ${p.recommended_action ?? 'Review with the delivery office'}.`);
  } else if (intent === 'rajasthan') {
    title = 'Rajasthan, at a glance'; projects = data.projects.filter(p => p.state_code === 'RJ');
    const m = summarise(projects);
    introduction = `${m.projectCount} projects are recorded in Rajasthan: ${m.onTrack} on track, ${m.toWatch} to watch and ${m.atRisk} at risk.`;
    facts = [`Length-weighted progress: ${m.actualProgress}% actual against ${m.plannedProgress}% planned.`, `Approved budget: ${money(m.budgetCr)}. Actual spend: ${money(m.spendCr)}.`, ...projects.filter(p => p.health === 'At Risk').map(p => `${p.project_name}: ${p.key_issue}.`)];
  } else if (intent === 'costs') {
    title = 'Where costs need attention'; projects = [...data.projects].filter(p => p.forecast_final_cost_cr > p.budget_cr || p.actual_spend_cr > p.budget_cr).sort((a, b) => (b.forecast_final_cost_cr - b.budget_cr) - (a.forecast_final_cost_cr - a.budget_cr)).slice(0, 5);
    introduction = `The portfolio forecasts a net ${money(round(national.forecastCr - national.budgetCr))} increase over approved budgets. Forecast increases are not the same as actual spending overruns.`;
    facts = projects.map(p => `${p.project_name}: forecast ${money(p.forecast_final_cost_cr)} against ${money(p.budget_cr)} approved${p.actual_spend_cr > p.budget_cr ? `; actual spend is already ${money(round(p.actual_spend_cr - p.budget_cr))} over budget` : ''}.`);
  } else {
    title = 'Draft note for the Minister'; projects = rankedAttention(data.projects, 3);
    const changes = changesSincePrevious(data);
    introduction = 'Draft for review, based only on the sample portfolio. Suggested actions have not been recorded as approved decisions.';
    facts = [
      `Achievements: ${changes.completed} projects reached completion since ${data.context.previousReportingDate}. ${national.onTrack} projects are currently on track.`,
      `Delivery: length-weighted actual progress is ${national.actualProgress}% against ${national.plannedProgress}% planned.`,
      `Risks: ${national.atRisk} projects are At Risk; ${changes.newlyAtRisk} moved into this category since the previous cut-off.`,
      `Finance: ${money(national.spendCr)} spent against ${money(national.budgetCr)} approved; forecast final cost is ${money(national.forecastCr)}.`,
      ...projects.map(p => `Action proposed for ${p.project_name}: ${p.recommended_action ?? 'Review the reported issue'}. Responsible office: ${p.action_owner ?? 'To be confirmed'}.`),
    ];
  }
  return { context: data.context, intent, title, introduction, facts, projects: projects.map(p => ({ id: p.project_id, name: p.project_name, state: p.state_name })), note: 'Demo assistant · computed from sample D1 records. No external AI service is connected.' };
}
