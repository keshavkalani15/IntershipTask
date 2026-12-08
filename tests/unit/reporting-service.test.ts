import { describe, expect, it } from 'vitest';
import { changesSincePrevious, rankedAttention, summarise } from '../../src/server/modules/reporting/service';
import type { Portfolio, ProjectRecord } from '../../src/server/modules/reporting/repository';
const project = (values: Partial<ProjectRecord>) => ({ length_km: 10, actual_progress_pct: 0, planned_progress_pct: 0, budget_cr: 100, actual_spend_cr: 0, forecast_final_cost_cr: 100, health: 'On Track', state_code: 'RJ', program_id: 'PGM-01', project_id: 'PRJ-001', attention_score: 0, overdue_days: 0, progress_gap_pp: 0, ...values }) as ProjectRecord;
describe('Shared portfolio reporting', () => {
  it('handles an empty portfolio without NaN values', () => {
    expect(summarise([])).toMatchObject({ projectCount: 0, budgetCr: 0, actualProgress: 0, plannedProgress: 0 });
  });
  it('weights progress by length rather than averaging project percentages', () => {
    const result = summarise([project({ length_km: 90, actual_progress_pct: 10 }), project({ length_km: 10, actual_progress_pct: 100 })]);
    expect(result.actualProgress).toBe(19);
  });
  it('ranks equal scores deterministically and ignores non-risk projects', () => {
    const result = rankedAttention([project({ project_id: 'PRJ-002', health: 'At Risk', attention_score: 10 }), project({ project_id: 'PRJ-001', health: 'At Risk', attention_score: 10 }), project({ project_id: 'PRJ-003', attention_score: 100 })]);
    expect(result.map(p => p.project_id)).toEqual(['PRJ-001', 'PRJ-002']);
  });
  it('does not count new projects without a previous snapshot as transitions', () => {
    const data = { projects: [project({ health: 'At Risk' })], previous: [] } as unknown as Portfolio;
    expect(changesSincePrevious(data)).toEqual({ newlyAtRisk: 0, recovered: 0, completed: 0 });
  });
});
