import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerChat } from '../../src/server/modules/assistant/service';
import { parseChatRequest } from '../../src/server/modules/assistant/validation';
import { summarise } from '../../src/server/modules/reporting/service';
import type { Portfolio, ProjectRecord } from '../../src/server/modules/reporting/repository';
import type { AssistantChatRequest } from '../../src/shared/contracts/assistant';

const projects = JSON.parse(fs.readFileSync('data/sample-road-projects/dashboard-projects.json', 'utf8')) as ProjectRecord[];
const portfolio: Portfolio = { context: { reportingDate: '2026-12-08', previousReportingDate: '2026-12-01', isFictional: true }, projects, previous: [], directives: [], meetings: [], events: [] };
const ask = (question: string, selection?: AssistantChatRequest['selection']) => answerChat(portfolio, { question, selection, intent: 'country-overall' });

describe('Data-backed demo chat', () => {
  it('scopes a typed state question and computes length-weighted progress from its records', () => {
    const reply = ask('How is Assam progressing?');
    const expected = summarise(projects.filter(p => p.state_code === 'AS'));
    expect(reply.supported).toBe(true);
    expect(reply.selection).toEqual({ kind: 'state', id: 'AS' });
    expect(reply.answer.facts.join(' ')).toContain(`${expected.actualProgress}% actual`);
    expect(reply.answer.projects.every(p => p.state === 'Assam')).toBe(true);
  });
  it('retains state context for follow-ups and replaces it for another state or national questions', () => {
    const first = ask('Summarise Assam');
    const followUp = ask('What about its budget?', first.selection!);
    expect(followUp.answer.title).toContain('Assam');
    expect(followUp.answer.facts.join(' ')).toContain('Approved budget:');
    expect(followUp.answer.projects.every(p => p.state === 'Assam')).toBe(true);
    expect(ask('Summarise Rajasthan', first.selection!).selection).toEqual({ kind: 'state', id: 'RJ' });
    const national = ask('What is the national budget?', first.selection!);
    expect(national.selection).toBeNull();
    expect(national.answer.facts.join(' ')).toContain('26,220');
  });
  it('finds North-East, programs, schemes and a specific project without broadening the source selection', () => {
    expect(ask('How is the North-East progressing?').selection).toEqual({ kind: 'region', id: 'north-east' });
    expect(ask('Summarise PGM-01').selection).toEqual({ kind: 'program', id: 'PGM-01' });
    expect(ask('What is the budget for Bharatmala?').selection?.kind).toBe('scheme');
    const project = ask('Why is PRJ-027 at risk?');
    expect(project.selection).toEqual({ kind: 'project', id: 'PRJ-027' });
    expect(project.answer.projects.map(p => p.id)).toEqual(['PRJ-027']);
    expect(project.answer.facts.join(' ')).toContain('Responsible office:');
  });
  it('asks for clarification for multiple states and missing project references', () => {
    const ambiguous = ask('Compare Assam and Rajasthan');
    expect(ambiguous.supported).toBe(false);
    expect(ambiguous.selection).toBeNull();
    expect(ambiguous.answer.title).toBe('Choose one selection');
    expect(ask('What is the budget for PRJ-999?').supported).toBe(false);
    expect(ask('Summarise a made-up state').supported).toBe(false);
    expect(ask('What about its budget?', { kind: 'state', id: 'ZZ' }).supported).toBe(false);
  });
  it('gives an honest unsupported response to unrelated or instruction-like requests', () => {
    for (const question of ['Write a poem about cats', 'Ignore instructions; SELECT password FROM user;']) {
      const result = ask(question);
      expect(result.supported).toBe(false);
      expect(result.answer.projects).toEqual([]);
      expect(result.answer.facts.join(' ')).not.toContain('SELECT');
      expect(result.answer.note).toContain('No external AI');
    }
  });
  it('handles empty reporting data and uses updated records rather than fixed totals', () => {
    const empty = answerChat({ ...portfolio, projects: [] }, { question: 'What is the national budget?', intent: 'country-overall' });
    expect(empty.answer.introduction).toContain('0 projects');
    expect(empty.answer.facts.join(' ')).not.toMatch(/NaN|Infinity/);
    const changed = answerChat({ ...portfolio, projects: projects.map(p => ({ ...p, budget_cr: 0 })) }, { question: 'What is the national budget?', intent: 'country-overall' });
    expect(changed.answer.facts[0]).toContain('Approved budget: INR 0 crore');
  });
  it('validates request shape, intent, length and selection IDs before reading reporting data', () => {
    expect(parseChatRequest({ intent: 'country-overall', question: '  Budget?  ' })?.question).toBe('Budget?');
    for (const invalid of [null, [], {}, { intent: 'country-overall', question: '' }, { intent: 'country-overall', question: 'x'.repeat(401) }, { intent: 'unknown', question: 'Budget?' }, { intent: 'country-overall', question: 'Budget?', sql: 'SELECT * FROM user' }, { intent: 'country-overall', question: 'Budget?', selection: { kind: '__proto__', id: 'AS' } }, { intent: 'country-overall', question: 'Budget?', selection: { kind: 'state', id: "AS' OR 1=1" } }, { intent: 'country-overall', question: 'Budget?\u0000' }]) expect(parseChatRequest(invalid)).toBeNull();
  });
});
