import type { PortfolioMetrics, ProjectBrief } from '../../../shared/contracts/dashboard';
import type { Portfolio, ProjectRecord } from './repository';

export const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export function summarise(projects: ProjectRecord[]): PortfolioMetrics {
  const length = projects.reduce((sum, p) => sum + p.length_km, 0);
  return {
    projectCount: projects.length, stateCount: new Set(projects.map(p => p.state_code)).size,
    programCount: new Set(projects.map(p => p.program_id)).size,
    onTrack: projects.filter(p => p.health === 'On Track').length,
    toWatch: projects.filter(p => p.health === 'To Watch').length,
    atRisk: projects.filter(p => p.health === 'At Risk').length,
    budgetCr: round(projects.reduce((sum, p) => sum + p.budget_cr, 0)),
    spendCr: round(projects.reduce((sum, p) => sum + p.actual_spend_cr, 0)),
    forecastCr: round(projects.reduce((sum, p) => sum + p.forecast_final_cost_cr, 0)),
    plannedProgress: length ? round(projects.reduce((sum, p) => sum + p.length_km * p.planned_progress_pct, 0) / length) : 0,
    actualProgress: length ? round(projects.reduce((sum, p) => sum + p.length_km * p.actual_progress_pct, 0) / length) : 0,
  };
}
export function projectBrief(p: ProjectRecord): ProjectBrief {
  return {
    id: p.project_id, name: p.project_name, state: p.state_name, stateCode: p.state_code,
    region: p.region, program: p.program_name, scheme: p.scheme_name, category: p.category,
    health: p.health, healthReasons: p.health_reasons.split(';').map(s => s.trim()).filter(Boolean),
    safetyHold: p.safety_hold === 1, plannedProgress: p.planned_progress_pct,
    actualProgress: p.actual_progress_pct, progressGap: p.progress_gap_pp,
    budgetCr: p.budget_cr, spendCr: p.actual_spend_cr, forecastCr: p.forecast_final_cost_cr,
    lengthKm: p.length_km, overdueDays: p.overdue_days, issue: p.key_issue,
    action: p.recommended_action, owner: p.action_owner, actionDueDate: p.action_due_date,
    contractor: p.contractor, targetDate: p.target_completion, completedDate: p.completed_on,
  };
}
export function rankedAttention(projects: ProjectRecord[], limit = 5) {
  return projects.filter(p => p.health === 'At Risk').sort((a, b) =>
    b.attention_score - a.attention_score || b.overdue_days - a.overdue_days ||
    b.progress_gap_pp - a.progress_gap_pp || a.project_id.localeCompare(b.project_id)
  ).slice(0, limit);
}
export function changesSincePrevious(portfolio: Portfolio) {
  const previous = new Map(portfolio.previous.map(p => [p.project_id, p]));
  let newlyAtRisk = 0, recovered = 0, completed = 0;
  for (const current of portfolio.projects) {
    const old = previous.get(current.project_id);
    if (!old) continue;
    if (current.health === 'At Risk' && old.health !== 'At Risk') newlyAtRisk++;
    if (current.health === 'On Track' && old.health !== 'On Track') recovered++;
    if (current.actual_progress_pct === 100 && old.actual_progress_pct < 100) completed++;
  }
  return { newlyAtRisk, recovered, completed };
}
