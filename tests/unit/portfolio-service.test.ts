import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { portfolioResponse } from '../../src/server/modules/portfolio/service';
import type { DirectiveRecord, MeetingRecord, Portfolio, ProjectRecord } from '../../src/server/modules/reporting/repository';

const tables = JSON.parse(fs.readFileSync('data/sample-road-projects/dataset.json', 'utf8')).tables;
const projects = JSON.parse(fs.readFileSync('data/sample-road-projects/dashboard-projects.json', 'utf8')) as ProjectRecord[];
const portfolio: Portfolio = {
  context: { reportingDate: '2026-12-08', previousReportingDate: '2026-12-01', isFictional: true }, projects,
  previous: [], events: [], directives: tables.road_directives as DirectiveRecord[],
  meetings: (tables.road_meetings as MeetingRecord[]).map(m => ({ ...m, project_ids: tables.road_meeting_projects.filter((link: { meeting_id: string }) => link.meeting_id === m.meeting_id).map((link: { project_id: string }) => link.project_id).join(',') })),
};

describe('Full portfolio reporting pages', () => {
  it('returns complete, additive program/state/region groupings and consistent financial totals', () => {
    const result = portfolioResponse(portfolio);
    expect(result.projects).toHaveLength(40);
    expect(result.states).toHaveLength(16);
    expect(result.regions).toHaveLength(6);
    expect(result.meetings).toHaveLength(4);
    expect(result.directives).toHaveLength(8);
    for (const groups of [result.programs, result.schemes, result.states, result.regions]) {
      expect(groups.reduce((sum, group) => sum + group.metrics.projectCount, 0)).toBe(40);
      expect(Math.round(groups.reduce((sum, group) => sum + group.metrics.budgetCr, 0))).toBe(26220);
    }
    expect(result.projects.filter(project => project.spendCr > project.budgetCr)).toHaveLength(1);
    expect(result.metrics.forecastCr - result.metrics.budgetCr).toBeCloseTo(1316.28, 2);
  });
  it('uses the reporting date for overdue directives and never marks a closed directive overdue', () => {
    const result = portfolioResponse({ ...portfolio, directives: [
      { ...portfolio.directives[0], status: 'Open', due_date: '2026-12-07' },
      { ...portfolio.directives[0], status: 'Closed', due_date: '2026-12-01', closed_on: '2026-12-02' },
      { ...portfolio.directives[0], status: 'Open', due_date: '2026-12-08' },
    ] });
    expect(result.directives.map(d => d.overdueDays)).toEqual([1, 0, 0]);
    expect(result.directives.every(d => d.project?.id === 'PRJ-003')).toBe(true);
  });
  it('includes all future program groups and filters/deduplicates meeting references against the snapshot', () => {
    const result = portfolioResponse({ ...portfolio, projects: [...projects, { ...projects[0], project_id: 'PRJ-099', program_id: 'PGM-99', program_name: 'New Program' }], meetings: [{ ...portfolio.meetings[0], project_ids: 'PRJ-001,PRJ-001,PRJ-999' }] });
    expect(result.programs).toHaveLength(11);
    expect(result.meetings[0].projects.map(p => p.id)).toEqual(['PRJ-001']);
    expect(result.programs.find(p => p.id === 'PGM-99')?.metrics.projectCount).toBe(1);
  });
  it('handles an empty reporting portfolio without fabricated data', () => {
    const result = portfolioResponse({ ...portfolio, projects: [], meetings: [], directives: [] });
    expect(result.metrics.projectCount).toBe(0);
    expect(result.regions).toEqual([]);
    expect(result.programs).toEqual([]);
    expect(result.metrics.actualProgress).toBe(0);
  });
});
