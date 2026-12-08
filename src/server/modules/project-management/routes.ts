import type { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { UserRole } from '../../../shared/roles';
import { validateReport } from '../../../shared/contracts/project-report';
import type { AppContextEnv } from '../../middleware/require-auth';
import { loadPortfolio } from '../reporting/repository';
import { readProjectReport, reportHistory, saveProjectReport } from './repository';

export function registerProjectReportRoutes(routes: Hono<AppContextEnv>, base: string, role: UserRole) {
  routes.get(`${base}/projects/:projectId/history`, async c => {
    const id = c.req.param('projectId');
    if (!/^PRJ-\d{3}$/.test(id)) return c.json({ error: { code: 'INVALID_PROJECT', message: 'Enter a valid project reference.' } }, 400);
    const data = await loadPortfolio(c.env.DB, role === 'project_manager' ? c.get('authUser')!.id : undefined);
    if (!data.projects.some(p => p.project_id === id)) return c.json({ error: { code: 'PROJECT_NOT_FOUND', message: 'Project not available in your workspace.' } }, 404);
    return c.json({ history: await reportHistory(c.env.DB, id) });
  });
  if (role !== 'project_manager') return;
  routes.get(`${base}/projects/:projectId/report`, async c => {
    const id = c.req.param('projectId');
    if (!/^PRJ-\d{3}$/.test(id)) return c.json({ error: { code: 'INVALID_PROJECT', message: 'Enter a valid project reference.' } }, 400);
    const result = await readProjectReport(c.env.DB, c.get('authUser')!.id, id);
    if (!result) return c.json({ error: { code: 'PROJECT_NOT_FOUND', message: 'Project not available in your workspace.' } }, 404);
    return c.json(result);
  });
  routes.put(`${base}/projects/:projectId/report`, bodyLimit({ maxSize: 16384, onError: c => c.json({ error: { code: 'REPORT_TOO_LARGE', message: 'The report is too large.' } }, 413) }), async c => {
    if (c.req.header('Origin') !== new URL(c.get('validatedEnv').BETTER_AUTH_URL).origin) return c.json({ error: { code: 'ORIGIN_REJECTED', message: 'Save reports from the application.' } }, 403);
    if (c.req.header('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return c.json({ error: { code: 'JSON_REQUIRED', message: 'Send the report as JSON.' } }, 415);
    const id = c.req.param('projectId');
    if (!/^PRJ-\d{3}$/.test(id)) return c.json({ error: { code: 'INVALID_PROJECT', message: 'Enter a valid project reference.' } }, 400);
    let raw: unknown;
    try { raw = await c.req.json(); } catch { return c.json({ error: { code: 'INVALID_REPORT', message: 'Enter valid reporting information.' } }, 400); }
    const parsed = validateReport(raw);
    if (!parsed.data) return c.json({ error: { code: 'INVALID_REPORT', message: Object.values(parsed.errors)[0] ?? 'Review the reporting fields.' } }, 400);
    const current = await readProjectReport(c.env.DB, c.get('authUser')!.id, id);
    if (!current) return c.json({ error: { code: 'PROJECT_NOT_FOUND', message: 'Project not available in your workspace.' } }, 404);
    if (parsed.data.completedDate && parsed.data.completedDate < current.startDate) return c.json({ error: { code: 'INVALID_REPORT', message: 'Completion cannot precede project start.' } }, 400);
    if (current.version !== parsed.data.version || current.context.reportingDate !== parsed.data.reportingDate) return c.json({ error: { code: 'REPORT_CONFLICT', message: 'This report changed since you opened it. Reload the latest values before saving.' } }, 409);
    const saved = await saveProjectReport(c.env.DB, c.get('authUser')!, id, current, parsed.data);
    if (!saved) return c.json({ error: { code: 'REPORT_CONFLICT', message: 'The report or assignment changed. Reload before saving.' } }, 409);
    return c.json(await readProjectReport(c.env.DB, c.get('authUser')!.id, id));
  });
}
