import type { UserRole } from '../../../shared/roles';
import { registerProjectReportRoutes } from '../project-management/routes';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ASSISTANT_INTENTS, MODULE_IDS, type AssistantIntent, type ModuleId } from '../../../shared/contracts/dashboard';
import { requireAuth, type AppContextEnv } from '../../middleware/require-auth';
import { requireRole } from '../../middleware/require-role';
import { loadPortfolio, ReportingUnavailable } from '../reporting/repository';
import { projectBrief } from '../reporting/service';
import { demoAssistant, homeResponse, moduleResponse } from '../secretary-home/service';
import { COUNTRY_ASSISTANT_INTENTS, COUNTRY_GROUP_KINDS, type CountryAssistantIntent, type CountryGroupKind } from '../../../shared/contracts/country';
import { countryAssistant, countryGroupResponse, countryResponse } from '../country-overview/service';
import { parseChatRequest } from '../assistant/validation';
import { answerChat } from '../assistant/service';
import { portfolioResponse } from '../portfolio/service';

export function createReportingRoutes(role: UserRole) {
  const base = role === 'secretary' ? '/secretary' : '/project-manager';
  const load = (c: Context<AppContextEnv>) => loadPortfolio(c.env.DB, role === 'project_manager' ? c.get('authUser')!.id : undefined);
  const routes = new Hono<AppContextEnv>();
  routes.use(`${base}/*`, requireAuth, requireRole(role));
  routes.use(`${base}/*`, async (c, next) => {
    const origin = c.req.header('Origin');
    if (c.req.header('Sec-Fetch-Site') === 'cross-site' || (origin && origin !== new URL(c.get('validatedEnv').BETTER_AUTH_URL).origin)) {
      return c.json({ error: { code: 'ORIGIN_REJECTED', message: 'This request must come from the application.' } }, 403);
    }
    if (Object.keys(c.req.query()).length) {
      return c.json({ error: { code: 'INVALID_QUERY', message: 'This endpoint does not accept query parameters.' } }, 400);
    }
    await next();
  });
  routes.onError((error, c) => {
    if (error instanceof ReportingUnavailable) return c.json({ error: { code: 'DATASET_UNAVAILABLE', message: 'Reporting data is not ready. Please try again later.' } }, 503);
    console.error('Secretary reporting request failed:', error instanceof Error ? error.name : 'UnknownError');
    return c.json({ error: { code: 'REPORTING_FAILED', message: 'Reporting information could not be loaded. Please try again.' } }, 500);
  });
  registerProjectReportRoutes(routes, base, role);
  routes.get(`${base}/home`, async c => c.json(homeResponse(await load(c))));
  routes.get(`${base}/portfolio`, async c => c.json(portfolioResponse(await load(c))));
  routes.get(`${base}/country`, async c => c.json(countryResponse(await load(c))));
  routes.get(`${base}/country/groups/:kind/:groupId`, async c => {
    const kind = c.req.param('kind');
    const id = c.req.param('groupId');
    const patterns: Record<CountryGroupKind, RegExp> = {
      program: /^PGM-\d{2}$/, scheme: /^SCH-[A-Z]{2}$/, state: /^[A-Z]{2}$/,
      category: /^(corridors|border|partnership)$/, region: /^north-east$/,
    };
    if (!(COUNTRY_GROUP_KINDS as readonly string[]).includes(kind) || !patterns[kind as CountryGroupKind].test(id)) {
      return c.json({ error: { code: 'INVALID_GROUP', message: 'Choose a valid reporting group.' } }, 400);
    }
    const result = countryGroupResponse(await load(c), kind as CountryGroupKind, id);
    if (!result) return c.json({ error: { code: 'GROUP_NOT_FOUND', message: 'This group has no records in the reporting snapshot.' } }, 404);
    return c.json(result);
  });
  routes.get(`${base}/projects/:projectId`, async c => {
    const id = c.req.param('projectId');
    if (!/^PRJ-\d{3}$/.test(id)) return c.json({ error: { code: 'INVALID_PROJECT', message: 'Enter a valid project reference.' } }, 400);
    const data = await load(c);
    const project = data.projects.find(p => p.project_id === id);
    if (!project) return c.json({ error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found in this reporting snapshot.' } }, 404);
    return c.json({ context: data.context, project: projectBrief(project) });
  });
  routes.get(`${base}/modules/:moduleId`, async c => {
    const id = c.req.param('moduleId');
    if (!(MODULE_IDS as readonly string[]).includes(id)) return c.json({ error: { code: 'INVALID_MODULE', message: 'Unknown reporting module.' } }, 400);
    return c.json(moduleResponse(await load(c), id as ModuleId));
  });
  routes.post(`${base}/assistant/chat`, bodyLimit({ maxSize: 2048, onError: c => c.json({ error: { code: 'QUESTION_TOO_LARGE', message: 'Keep your question under 400 characters.' } }, 413) }), async c => {
    if (c.req.header('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return c.json({ error: { code: 'JSON_REQUIRED', message: 'Send your question as JSON.' } }, 415);
    }
    let input: unknown;
    try { input = await c.req.json(); }
    catch { return c.json({ error: { code: 'INVALID_QUESTION', message: 'Enter a valid question.' } }, 400); }
    const question = parseChatRequest(input);
    if (!question) return c.json({ error: { code: 'INVALID_QUESTION', message: 'Enter a question of 1–400 characters with a supported assistant context.' } }, 400);
    return c.json(answerChat(await load(c), question));
  });
  routes.all(`${base}/assistant/chat`, c => {
    c.header('Allow', 'POST');
    return c.json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Send a question using POST.' } }, 405);
  });
  routes.get(`${base}/assistant/:intent`, async c => {
    const intent = c.req.param('intent');
    if (!(ASSISTANT_INTENTS as readonly string[]).includes(intent)) return c.json({ error: { code: 'UNSUPPORTED_QUESTION', message: 'Choose one of the supported demo questions.' } }, 400);
    const data = await load(c);
    return c.json((COUNTRY_ASSISTANT_INTENTS as readonly string[]).includes(intent)
      ? countryAssistant(data, intent as CountryAssistantIntent)
      : demoAssistant(data, intent as AssistantIntent));
  });
  routes.on(['POST', 'PUT', 'PATCH', 'DELETE'], `${base}/*`, c => {
    c.header('Allow', 'GET, HEAD');
    return c.json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Reporting endpoints are read-only.' } }, 405);
  });
  return routes;
}
