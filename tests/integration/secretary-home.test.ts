import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import { seedProjectsIntoDb } from '../../scripts/seed-projects';
import { createApp } from '../../src/server';
import { createDb } from '../../src/server/db';
import { createAuth } from '../../src/server/modules/auth/auth';
import { validateEnv, type AppEnv } from '../../src/server/config/env';
import type { AssistantResponse, HomeResponse, ModuleResponse, ProjectResponse } from '../../src/shared/contracts/dashboard';
import type { CountryGroupResponse, CountryResponse } from '../../src/shared/contracts/country';
import type { AssistantChatResponse } from '../../src/shared/contracts/assistant';
import type { PortfolioResponse } from '../../src/shared/contracts/portfolio';

const ORIGIN = 'http://localhost:5173';
const TEMP_DIR = path.resolve('.wrangler/test-secretary-home-state');
let proxy: Awaited<ReturnType<typeof getPlatformProxy<AppEnv>>>;
let env: AppEnv;
let app: ReturnType<typeof createApp>;
let secretaryCookie = '', pmCookie = '';

async function request(url: string, cookie = secretaryCookie, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (cookie) headers.set('Cookie', cookie);
  if (!headers.has('Origin')) headers.set('Origin', ORIGIN);
  headers.set('cf-connecting-ip', '203.0.113.55');
  return app.fetch(new Request(`${ORIGIN}${url}`, { ...init, headers }), env);
}

describe('Secretary reporting API access, validation and live data', () => {
  beforeAll(async () => {
    fs.rmSync(TEMP_DIR, { recursive: true, force: true });
    process.env.XDG_CONFIG_HOME ??= path.resolve('.wrangler/xdg');
    proxy = await getPlatformProxy<AppEnv>({ persist: { path: TEMP_DIR } });
    env = { ...proxy.env, BETTER_AUTH_SECRET: 'home-test-only-secret-at-least-32-characters', BETTER_AUTH_URL: ORIGIN, APP_ENV: 'development' };
    for (const file of fs.readdirSync('migrations').filter(f => f.endsWith('.sql')).sort()) {
      for (const stmt of fs.readFileSync(path.join('migrations', file), 'utf8').split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)) await env.DB.prepare(stmt).run();
    }
    await seedProjectsIntoDb(createDb(env.DB));
    const auth = createAuth(validateEnv(env));
    const context = await auth.$context;
    for (const role of ['secretary', 'project_manager']) {
      const user = await context.internalAdapter.createUser({ name: `Test ${role}`, email: `${role}@home.example.test`, emailVerified: true, role }, { method: 'admin' });
      await context.internalAdapter.linkAccount({ userId: user.id, providerId: 'credential', accountId: user.id, password: await context.password.hash('Test-home-passphrase!') });
    }
    app = createApp();
    for (const role of ['secretary', 'project_manager']) {
      const result = await request('/api/auth/sign-in/email', '', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${role}@home.example.test`, password: 'Test-home-passphrase!' }) });
      expect(result.status).toBe(200);
      const cookie = result.headers.get('set-cookie')?.match(/better-auth\.session_token=[^;]+/)?.[0];
      if (!cookie) throw new Error('Expected session cookie');
      if (role === 'secretary') secretaryCookie = cookie; else pmCookie = cookie;
    }
  }, 30000);
  afterAll(async () => {
    // On Windows Miniflare can keep waiting for its IPC handles after all D1
    // work is finished. Bound shutdown, not test assertions; never delete a
    // database while its runtime may still own the files.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const disposed = proxy ? await Promise.race([
      proxy.dispose().then(() => true),
      new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), 3000); }),
    ]) : true;
    if (timer) clearTimeout(timer);
    if (disposed) {
      try { fs.rmSync(TEMP_DIR, { recursive: true, force: true }); }
      catch { console.warn('Windows is still releasing isolated test database handles.'); }
    } else {
      console.warn('Local Cloudflare runtime shutdown exceeded 3s; isolated test state retained for next-run cleanup.');
    }
  });

  const endpoints = ['/api/secretary/home', '/api/secretary/portfolio', '/api/secretary/projects/PRJ-027', '/api/secretary/modules/finance', '/api/secretary/assistant/priorities', '/api/secretary/country', '/api/secretary/country/groups/state/AS', '/api/secretary/assistant/country-overall', '/api/secretary/assistant/country-flagship', '/api/secretary/assistant/country-regional'];
  it('requires authentication and Secretary role on every new endpoint', async () => {
    for (const endpoint of endpoints) {
      expect((await request(endpoint, '')).status).toBe(401);
      expect((await request(endpoint, pmCookie)).status).toBe(403);
      const response = await request(endpoint);
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toContain('no-store');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
      const text = await response.text();
      expect(text).not.toContain('session_token');
      expect(text).not.toContain('Test-home-passphrase');
    }
  });
  it('serves the five full pages with live projects, meeting links and dated directives', async () => {
    const response = await request('/api/secretary/portfolio');
    expect(response.status).toBe(200);
    const report = await response.json() as PortfolioResponse;
    expect(report.projects).toHaveLength(40);
    expect(report.programs).toHaveLength(10);
    expect(report.schemes).toHaveLength(5);
    expect(report.states).toHaveLength(16);
    expect(report.regions).toHaveLength(6);
    expect(report.meetings).toHaveLength(4);
    expect(report.meetings.filter(m => m.status === 'Scheduled')).toHaveLength(3);
    expect(report.meetings[0].projects.length).toBeGreaterThan(0);
    expect(report.meetings.flatMap(m => m.projects).every(p => report.projects.some(row => row.id === p.id))).toBe(true);
    expect(report.directives).toHaveLength(8);
    expect(report.directives.find(d => d.id === 'DIR-003')?.overdueDays).toBe(1);
    expect(report.directives.filter(d => d.status === 'Closed').every(d => d.overdueDays === 0)).toBe(true);
    expect(report.metrics.budgetCr).toBe(26220);
    expect((await request('/api/secretary/portfolio?role=secretary')).status).toBe(400);
  });
  it('protects chat access, origin, response headers and read-only method handling', async () => {
    const options = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ intent: 'country-overall', question: 'What is the national budget?' }) };
    const endpoint = '/api/secretary/assistant/chat';
    expect((await request(endpoint, '', options)).status).toBe(401);
    expect((await request(endpoint, pmCookie, options)).status).toBe(403);
    const hostileHeaders: Record<string, string>[] = [{ Origin: 'https://untrusted.example' }, { 'Sec-Fetch-Site': 'cross-site' }];
    for (const headers of hostileHeaders) expect((await request(endpoint, secretaryCookie, { ...options, headers: { ...options.headers, ...headers } })).status).toBe(403);
    const response = await request(endpoint, secretaryCookie, options);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    const text = await response.text();
    expect(text).not.toContain('session_token');
    expect(text).not.toContain('Test-home-passphrase');
    const wrongMethod = await request(endpoint, secretaryCookie, { method: 'DELETE' });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get('Allow')).toBe('POST');
  });
  it('validates chat content type, JSON, bounded request size and allowed fields', async () => {
    const endpoint = '/api/secretary/assistant/chat';
    const post = (body: string, headers = { 'Content-Type': 'application/json' }) => request(endpoint, secretaryCookie, { method: 'POST', headers, body });
    expect((await post('{}', { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await post('{')).status).toBe(400);
    for (const body of [{ intent: 'country-overall', question: ' ' }, { intent: 'country-overall', question: 'x'.repeat(401) }, { intent: 'country-overall', question: 'Budget?', selection: { kind: 'state', id: 'AS OR 1=1' } }, { intent: 'country-overall', question: 'Budget?', role: 'secretary' }]) expect((await post(JSON.stringify(body))).status).toBe(400);
    expect((await post(JSON.stringify({ intent: 'country-overall', question: 'x'.repeat(3000) }))).status).toBe(413);
    expect((await request(`${endpoint}?role=secretary`, secretaryCookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status).toBe(400);
  });
  it('answers typed questions with scoped D1 data and retains selection for a follow-up', async () => {
    const ask = async (question: string, selection?: AssistantChatResponse['selection']) => {
      const result = await request('/api/secretary/assistant/chat', secretaryCookie, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ intent: 'country-regional', question, ...(selection ? { selection } : {}) }) });
      expect(result.status).toBe(200);
      return result.json() as Promise<AssistantChatResponse>;
    };
    const state = await ask('Summarise Assam');
    expect(state.selection).toEqual({ kind: 'state', id: 'AS' });
    expect(state.answer.projects.every(p => p.state === 'Assam')).toBe(true);
    const next = await ask('What about its budget?', state.selection);
    expect(next.answer.title).toBe('Budget & spending · Assam');
    expect(next.answer.introduction).toContain('2 projects');
    expect(next.answer.note).toContain('No external AI');
    const unsupported = await ask('Write a poem about cats');
    expect(unsupported.supported).toBe(false);
    expect(unsupported.answer.projects).toEqual([]);
  });
  it('matches real D1 totals, comparison values and deterministic attention ranking', async () => {
    const home = await (await request('/api/secretary/home')).json() as HomeResponse;
    expect(home.context).toEqual({ reportingDate: '2026-12-08', previousReportingDate: '2026-12-01', isFictional: true });
    expect(home.metrics).toMatchObject({ projectCount: 40, stateCount: 16, onTrack: 20, toWatch: 10, atRisk: 10, budgetCr: 26220, spendCr: 18124.09, forecastCr: 27536.28, plannedProgress: 73.13, actualProgress: 65.64 });
    expect(home.changes).toEqual({ newlyAtRisk: 3, recovered: 2, completed: 4 });
    expect(home.attention.map(p => p.id)).toEqual(['PRJ-027', 'PRJ-031', 'PRJ-003', 'PRJ-011', 'PRJ-015']);
    expect(home.modules.find(m => m.id === 'finance')?.value).toBe(1316.28);
    expect(home.modules.find(m => m.id === 'meetings')?.value).toBe(2);
    expect(home.updates).toHaveLength(9);
  });
  it('loads all six modules and all four factual demo answer types', async () => {
    for (const id of ['country', 'programs', 'regions', 'projects', 'finance', 'meetings']) {
      const response = await request(`/api/secretary/modules/${id}`);
      expect(response.status).toBe(200);
      expect(((await response.json()) as ModuleResponse).rows.length).toBeGreaterThan(0);
    }
    for (const intent of ['priorities', 'rajasthan', 'costs', 'briefing']) {
      const response = await request(`/api/secretary/assistant/${intent}`);
      expect(response.status).toBe(200);
      const answer = await response.json() as AssistantResponse;
      expect(answer.facts.length).toBeGreaterThan(0);
      expect(answer.note).toContain('Demo assistant');
      expect(answer.projects.every(p => /^PRJ-\d{3}$/.test(p.id))).toBe(true);
    }
    const project = await (await request('/api/secretary/projects/PRJ-027')).json() as ProjectResponse;
    expect(project.project.safetyHold).toBe(true);
    expect(project.project.owner).toBe('North Delivery Office');
  });
  it('rejects malformed IDs, unsupported requests and cross-site access', async () => {
    expect((await request('/api/secretary/projects/not-a-project')).status).toBe(400);
    expect((await request('/api/secretary/projects/PRJ-999')).status).toBe(404);
    expect((await request('/api/secretary/modules/not-a-module')).status).toBe(400);
    expect((await request('/api/secretary/assistant/ignore-security')).status).toBe(400);
    expect((await request('/api/secretary/home?role=secretary')).status).toBe(400);
    expect((await request('/api/secretary/country?state=AS')).status).toBe(400);
    expect((await request('/api/secretary/country/groups/unknown/AS')).status).toBe(400);
    expect((await request('/api/secretary/country/groups/state/not-a-state')).status).toBe(400);
    expect((await request('/api/secretary/country/groups/program/PGM-99')).status).toBe(404);
    expect((await request('/api/secretary/country/groups/scheme/SCH-ZZ')).status).toBe(404);
    for (const endpoint of endpoints) {
      expect((await request(endpoint, secretaryCookie, { headers: { Origin: 'https://untrusted.example' } })).status).toBe(403);
      expect((await request(endpoint, secretaryCookie, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403);
      expect((await request(endpoint, secretaryCookie, { method: 'POST', body: '{}' })).status).toBe(405);
    }
  });
  it('recalculates from database updates instead of returning precomputed fixtures', async () => {
    await env.DB.prepare('UPDATE road_project_snapshots SET actual_progress_pct = ? WHERE project_id = ? AND reporting_date = ?').bind(0, 'PRJ-001', '2026-12-08').run();
    try {
      const home = await (await request('/api/secretary/home')).json() as HomeResponse;
      expect(home.metrics.atRisk).toBe(11);
      expect(home.metrics.onTrack).toBe(19);
      expect(home.changes.newlyAtRisk).toBe(4);
      const country = await (await request('/api/secretary/country')).json() as CountryResponse;
      expect(country.metrics.atRisk).toBe(11);
      expect(country.programs.find(p => p.id === 'PGM-01')?.metrics.atRisk).toBe(3);
      expect(country.states.find(s => s.id === 'GJ')?.metrics.atRisk).toBe(2);
    } finally { await seedProjectsIntoDb(createDb(env.DB)); }
  });
  it('returns a safe unavailable state for missing reporting metadata', async () => {
    await env.DB.prepare('DELETE FROM road_dataset_metadata').run();
    try {
      const response = await request('/api/secretary/home');
      expect(response.status).toBe(503);
      const text = await response.text();
      expect(text).not.toContain('SELECT');
      expect(text).not.toContain('road_dataset_metadata');
      expect((await request('/api/secretary/country')).status).toBe(503);
      expect((await request('/api/secretary/portfolio')).status).toBe(503);
    } finally { await seedProjectsIntoDb(createDb(env.DB)); }
  });
  it('returns additive national breakdowns, correct North-East coverage and attention flags', async () => {
    const result = await request('/api/secretary/country');
    expect(result.status).toBe(200);
    const country = await result.json() as CountryResponse;
    expect(country.metrics).toMatchObject({ projectCount: 40, stateCount: 16, programCount: 10, onTrack: 20, toWatch: 10, atRisk: 10, budgetCr: 26220, spendCr: 18124.09, plannedProgress: 73.13, actualProgress: 65.64 });
    expect(country.totalLengthKm).toBe(1244.1);
    expect(country.overdueProjects).toBe(2);
    expect(country.programs).toHaveLength(10);
    expect(country.schemes).toHaveLength(5);
    expect(country.states).toHaveLength(16);
    expect(country.northEast.metrics).toMatchObject({ projectCount: 9, stateCount: 5 });
    expect(country.states.filter(s => s.isNorthEast)).toHaveLength(5);
    for (const groups of [country.programs, country.schemes, country.states]) {
      expect(groups.reduce((n, g) => n + g.metrics.projectCount, 0)).toBe(40);
      expect(Math.round(groups.reduce((n, g) => n + g.metrics.budgetCr, 0) * 100) / 100).toBe(26220);
    }
    expect(country.programs.find(p => p.id === 'PGM-07')).toMatchObject({ health: 'On Track', needsAttention: false });
    expect(country.flagshipCategories.map(g => g.id)).toEqual(['corridors', 'border', 'partnership']);
    expect(country.flagshipCategories.map(g => g.metrics.projectCount)).toEqual([9, 4, 3]);
  });
  it('drills into every allowed group kind without returning other projects', async () => {
    const cases = [['state', 'AS', 2], ['program', 'PGM-01', 6], ['scheme', 'SCH-PY', 8], ['category', 'border', 4], ['region', 'north-east', 9]] as const;
    for (const [kind, id, count] of cases) {
      const response = await request(`/api/secretary/country/groups/${kind}/${id}`);
      expect(response.status).toBe(200);
      const detail = await response.json() as CountryGroupResponse;
      expect(detail.group.metrics.projectCount).toBe(count);
      expect(detail.projects).toHaveLength(count);
      if (kind === 'state') expect(detail.projects.every(p => p.stateCode === id)).toBe(true);
      if (kind === 'region') expect(detail.projects.every(p => p.region === 'North-East')).toBe(true);
    }
  });
  it('includes newly added states and projects without source code changes', async () => {
    await env.DB.prepare('INSERT INTO road_states (state_code,state_name,region,is_north_east) VALUES (?,?,?,?)').bind('ZZ', 'Demo New State', 'North', 0).run();
    await env.DB.prepare('INSERT INTO road_projects (project_id,project_name,program_id,state_code,manager_code,length_km,budget_cr,contractor,start_date,target_completion) VALUES (?,?,?,?,?,?,?,?,?,?)').bind('PRJ-099','Demo New State Link','PGM-01','ZZ','MGR-NORTH',10,100,'Demo Contractor','2026-01-01','2027-12-31').run();
    await env.DB.prepare('INSERT INTO road_project_snapshots (project_id,reporting_date,planned_progress_pct,actual_progress_pct,actual_spend_cr,forecast_final_cost_cr,blocker_severity,safety_hold,key_issue) VALUES (?,?,?,?,?,?,?,?,?)').bind('PRJ-099','2026-12-08',50,50,40,100,'None',0,'No blocker').run();
    try {
      const country = await (await request('/api/secretary/country')).json() as CountryResponse;
      expect(country.metrics.projectCount).toBe(41);
      expect(country.metrics.stateCount).toBe(17);
      expect(country.states.find(s => s.id === 'ZZ')?.metrics.projectCount).toBe(1);
      const detail = await (await request('/api/secretary/country/groups/state/ZZ')).json() as CountryGroupResponse;
      expect(detail.projects[0].id).toBe('PRJ-099');
    } finally {
      await env.DB.prepare('DELETE FROM road_project_snapshots WHERE project_id = ?').bind('PRJ-099').run();
      await env.DB.prepare('DELETE FROM road_projects WHERE project_id = ?').bind('PRJ-099').run();
      await env.DB.prepare('DELETE FROM road_states WHERE state_code = ?').bind('ZZ').run();
    }
  });
});
