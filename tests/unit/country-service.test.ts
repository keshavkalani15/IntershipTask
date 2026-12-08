import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countryAssistant, countryGroup, countryGroupResponse, countryResponse, rankGroups } from '../../src/server/modules/country-overview/service';
import type { Portfolio, ProjectRecord } from '../../src/server/modules/reporting/repository';

const projects = JSON.parse(fs.readFileSync('data/sample-road-projects/dashboard-projects.json', 'utf8')) as ProjectRecord[];
const portfolio: Portfolio = { context: { reportingDate: '2026-12-08', previousReportingDate: '2026-12-01', isFictional: true }, projects, previous: [], directives: [], meetings: [], events: [] };

describe('Country grouping and contextual answers', () => {
  it('preserves health distributions and computes a conservative group badge', () => {
    const report = countryResponse(portfolio);
    for (const group of [...report.programs, ...report.states, ...report.schemes]) {
      expect(group.metrics.onTrack + group.metrics.toWatch + group.metrics.atRisk).toBe(group.metrics.projectCount);
      expect(group.health).toBe(group.metrics.atRisk ? 'At Risk' : group.metrics.toWatch ? 'To Watch' : 'On Track');
      expect(group.needsAttention).toBe(group.metrics.atRisk + group.metrics.toWatch > 0);
    }
  });
  it('sorts by risk, budget and label while leaving input order unchanged', () => {
    const first = countryGroup('A', 'Alpha', 'program', []);
    const beta = { ...first, id: 'B', label: 'Beta', metrics: { ...first.metrics, atRisk: 1, budgetCr: 200 } };
    const gamma = { ...first, id: 'C', label: 'Gamma', metrics: { ...first.metrics, atRisk: 1, budgetCr: 500 } };
    const source = [first, beta, gamma];
    expect(rankGroups(source).map(g => g.id)).toEqual(['C', 'B', 'A']);
    expect(source.map(g => g.id)).toEqual(['A', 'B', 'C']);
  });
  it('handles zero projects and missing groups without fabricated data', () => {
    const empty = { ...portfolio, projects: [] };
    const report = countryResponse(empty);
    expect(report.metrics.projectCount).toBe(0);
    expect(report.metrics.actualProgress).toBe(0);
    expect(report.states).toEqual([]);
    expect(report.northEast.metrics.projectCount).toBe(0);
    expect(countryGroupResponse(empty, 'state', 'AS')).toBeNull();
  });
  it('returns different factual answers and relevant sources for all three sections', () => {
    const national = countryAssistant(portfolio, 'country-overall');
    const flagship = countryAssistant(portfolio, 'country-flagship');
    const regional = countryAssistant(portfolio, 'country-regional');
    expect(national.title).not.toBe(flagship.title);
    expect(regional.title).not.toBe(national.title);
    expect(national.facts.join(' ')).toContain('40 projects');
    expect(flagship.facts.join(' ')).toContain('National Corridors');
    expect(regional.facts.join(' ')).toContain('North-East');
    expect(regional.projects.every(p => projects.find(row => row.project_id === p.id)?.region === 'North-East')).toBe(true);
  });
});
