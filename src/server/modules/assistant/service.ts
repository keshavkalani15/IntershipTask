import type { AssistantChatRequest, AssistantChatResponse, AssistantSelection } from '../../../shared/contracts/assistant';
import type { AssistantResponse } from '../../../shared/contracts/dashboard';
import type { Portfolio, ProjectRecord } from '../reporting/repository';
import { rankedAttention, round, summarise } from '../reporting/service';
import { countryAssistant, FLAGSHIP_CATEGORIES } from '../country-overview/service';
import { demoAssistant } from '../secretary-home/service';

interface Selection extends AssistantSelection { label: string; projects: ProjectRecord[] }
const normalise = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const contains = (query: string, phrase: string) => ` ${query} `.includes(` ${normalise(phrase)} `);
const money = (value: number) => `INR ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value)} crore`;
const note = 'Demo assistant · calculated from the sample reporting database. No external AI service is connected.';

function selections(data: Portfolio): Selection[] {
  const result: Selection[] = [];
  for (const [kind, key, labelKey] of [
    ['state', 'state_code', 'state_name'], ['program', 'program_id', 'program_name'], ['scheme', 'scheme_id', 'scheme_name'],
  ] as const) {
    const groups = new Map<string, ProjectRecord[]>();
    for (const project of data.projects) groups.set(project[key], [...(groups.get(project[key]) ?? []), project]);
    for (const [id, projects] of groups) result.push({ kind, id, label: projects[0][labelKey], projects });
  }
  for (const category of FLAGSHIP_CATEGORIES) result.push({ kind: 'category', id: category.id, label: category.label, projects: data.projects.filter(p => p.category === category.category) });
  result.push({ kind: 'region', id: 'north-east', label: 'North-East', projects: data.projects.filter(p => p.region === 'North-East') });
  return result;
}

/** A bounded, deterministic demo. Questions never become SQL, instructions or external requests. */
export function answerChat(data: Portfolio, request: AssistantChatRequest): AssistantChatResponse {
  const query = normalise(request.question);
  const groups = selections(data);
  const projectId = request.question.match(/\bPRJ-\d{3}\b/i)?.[0].toUpperCase();
  const explicitProject = data.projects.find(p => p.project_id === projectId || contains(query, p.project_name));
  const matches = groups.filter(group => contains(query, group.label) || (group.kind !== 'state' && contains(query, group.id)) ||
    (group.id === 'north-east' && contains(query, 'northeast')) ||
    (group.id === 'border' && contains(query, 'border connectivity')) ||
    (group.id === 'partnership' && (contains(query, 'world bank') || contains(query, 'global partnerships'))));
  const explicit = explicitProject ? { kind: 'project' as const, id: explicitProject.project_id, label: explicitProject.project_name, projects: [explicitProject] } : matches[0];
  const national = /\b(national|country|overall|entire portfolio|whole portfolio|all projects)\b/.test(query) && !explicit;
  const previous = request.selection?.kind === 'project'
    ? data.projects.filter(p => p.project_id === request.selection?.id).map(p => ({ kind: 'project' as const, id: p.project_id, label: p.project_name, projects: [p] }))[0]
    : groups.find(g => g.kind === request.selection?.kind && g.id === request.selection?.id);
  const selected = explicit ?? (national ? undefined : previous);
  const selection = selected ? { kind: selected.kind, id: selected.id } : null;
  const make = (title: string, introduction: string, facts: string[], projects: ProjectRecord[], supported = true): AssistantChatResponse => ({
    selection, supported, answer: { context: data.context, intent: request.intent, title, introduction, facts,
      projects: projects.slice(0, 5).map(p => ({ id: p.project_id, name: p.project_name, state: p.state_name })), note },
  });

  if (!explicitProject && matches.length > 1) return { ...make('Choose one selection', 'This demo can explain one state, program, scheme or region at a time.', matches.slice(0, 5).map(g => `Ask about ${g.label}.`), [], false), selection: null };
  if ((projectId && !explicitProject) || (request.selection && !previous && !explicit && !national)) return { ...make('Selection is not available', 'That selection has no records in the current reporting snapshot.', ['Ask about the national portfolio or a state shown in Country at a Glance.'], [], false), selection: null };
  const namedTarget = query.match(/\b(?:summarise|summarize|tell me about|budget for|progress in|spending in|risks in)\s+(.+)$/)?.[1];
  if (!explicit && !national && namedTarget && !/^(the )?(portfolio|country|programs|schemes|states|regions|it|this|that|its projects)$/.test(namedTarget)) {
    return make('Choose a selection from the dashboard', 'I could not identify that state, program, scheme or project in the reporting snapshot.', ['Use a name shown on the dashboard, or ask about the national portfolio.'], [], false);
  }

  const finance = /\b(budget|budgets|cost|costs|spend|spending|spent|expenditure|finance|financial|forecast|overrun|overruns|money)\b/.test(query);
  const progress = /\b(progress|progressing|planned|actual|completion|completed|delay|delays|delayed|behind|schedule|overdue|timeline)\b/.test(query);
  const risks = /\b(risk|risks|risky|priority|priorities|attention|watch|issue|issues|blocker|blockers|why|actions|action|hold|concerns|urgent)\b/.test(query);
  const overview = /\b(summary|summarise|summarize|overview|status|health|details|more|hello|hi|help|how many|how is|how are|tell me about|performance)\b/.test(query) || Boolean(explicit && contains(normalise(explicit.label), query));
  if (!finance && !progress && !risks && !overview && !/\b(programs|schemes|flagship|regions|regional|states|briefing|minister|national|country|portfolio)\b/.test(query)) {
    return make('What would you like to explore?', 'I can answer supported questions about this sample portfolio; I cannot answer unrelated or open-ended requests.', ['Try “Why are projects at risk?”', 'Try “What is the budget for Assam?”', 'Try “How is the North-East progressing?”'], [], false);
  }
  const projects = selected?.projects ?? data.projects;
  const label = selected?.label ?? 'National portfolio';
  const metrics = summarise(projects);
  const sources = rankedAttention(projects);
  const relevantSources = sources.length ? sources : projects.slice(0, 5);
  const introduction = `${label} · ${metrics.projectCount} project${metrics.projectCount === 1 ? '' : 's'} in the ${data.context.reportingDate} reporting snapshot.`;
  if (!selected && !finance && !progress && /\b(programs|schemes|flagship|states|regions|regional)\b/.test(query)) {
    return { answer: countryAssistant(data, /\b(programs|schemes|flagship)\b/.test(query) ? 'country-flagship' : 'country-regional'), selection: null, supported: true };
  }
  if (finance) {
    const overBudget = projects.filter(p => p.actual_spend_cr > p.budget_cr);
    const forecastIncrease = round(metrics.forecastCr - metrics.budgetCr);
    return make(`Budget & spending · ${label}`, introduction, [
      `Approved budget: ${money(metrics.budgetCr)}. Actual spend to date: ${money(metrics.spendCr)}.`,
      `Forecast final cost: ${money(metrics.forecastCr)} (${money(Math.abs(forecastIncrease))} ${forecastIncrease >= 0 ? 'above' : 'below'} budget). This is a forecast, not actual expenditure.`,
      `${overBudget.length} project(s) have already spent more than their approved budget.`,
      ...[...projects].sort((a, b) => (b.forecast_final_cost_cr - b.budget_cr) - (a.forecast_final_cost_cr - a.budget_cr)).filter(p => p.forecast_final_cost_cr > p.budget_cr).slice(0, 3).map(p => `${p.project_name}: forecast ${money(p.forecast_final_cost_cr)} against ${money(p.budget_cr)} approved.`),
    ], overBudget.length ? overBudget : relevantSources);
  }
  if (progress) return make(`Progress & schedule · ${label}`, introduction, [
    `Length-weighted progress: ${metrics.actualProgress}% actual against ${metrics.plannedProgress}% planned.`,
    `Progress is ${Math.abs(round(metrics.plannedProgress - metrics.actualProgress))} percentage points ${metrics.actualProgress < metrics.plannedProgress ? 'behind' : 'ahead of'} plan.`,
    `${projects.filter(p => p.actual_progress_pct === 100).length} project(s) are complete. ${projects.filter(p => p.overdue_days > 0).length} unfinished project(s) are past their target date.`,
    ...[...projects].filter(p => p.progress_gap_pp > 0).sort((a, b) => b.progress_gap_pp - a.progress_gap_pp || a.project_id.localeCompare(b.project_id)).slice(0, 3).map(p => `${p.project_name}: ${p.actual_progress_pct}% actual / ${p.planned_progress_pct}% planned; ${p.key_issue}`),
  ], relevantSources);
  if (risks) return make(`Risks & attention · ${label}`, introduction, [
    `${metrics.onTrack} On Track, ${metrics.toWatch} To Watch and ${metrics.atRisk} At Risk.`,
    `${projects.filter(p => p.safety_hold === 1).length} project(s) have a safety hold.`,
    ...(sources.length ? sources.map(p => `${p.project_name}: ${p.health_reasons || p.key_issue}. ${p.recommended_action ? `Suggested action: ${p.recommended_action}.` : ''}${p.action_owner ? ` Responsible office: ${p.action_owner}.` : ''}`) : ['No projects in this selection are classified At Risk in this snapshot. Review To Watch projects for emerging issues.']),
  ], relevantSources);
  if (selected) return make(`Portfolio summary · ${label}`, introduction, [
    `${metrics.onTrack} On Track, ${metrics.toWatch} To Watch and ${metrics.atRisk} At Risk.`,
    `${metrics.actualProgress}% actual progress against ${metrics.plannedProgress}% planned (length-weighted).`,
    `${money(metrics.spendCr)} spent against ${money(metrics.budgetCr)} approved; forecast final cost ${money(metrics.forecastCr)}.`,
  ], relevantSources);
  let answer: AssistantResponse;
  if (/\b(briefing|minister)\b/.test(query)) answer = demoAssistant(data, 'briefing');
  else if (/\b(programs|schemes|flagship)\b/.test(query)) answer = countryAssistant(data, 'country-flagship');
  else if (/\b(states|regions|regional)\b/.test(query)) answer = countryAssistant(data, 'country-regional');
  else answer = countryAssistant(data, 'country-overall');
  return { answer, selection: null, supported: true };
}
