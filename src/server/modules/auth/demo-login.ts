import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppContextEnv } from '../../middleware/require-auth';

// Public interview demo accounts only. Remove these shortcuts after the review.
export const DEMO_ACCOUNTS = {
  secretary: { email: 'keshavkalani@gmail.com', password: '12345678' },
  project_manager: { email: 'anujnanhe@gmail.com', password: '12345678' },
} as const;

export function createDemoLoginRoutes() {
  const routes = new Hono<AppContextEnv>();
  routes.get('/auth/demo', c => c.json({ enabled: c.env.DEMO_LOGIN_ENABLED === 'true' }));
  routes.post('/auth/demo', bodyLimit({ maxSize: 1024 }), async c => {
    if (c.env.DEMO_LOGIN_ENABLED !== 'true') return c.json({ message: 'Demo access is disabled.' }, 404);
    if (c.req.header('Origin') !== new URL(c.get('validatedEnv').BETTER_AUTH_URL).origin) {
      return c.json({ message: 'Open demo access from this application.' }, 403);
    }
    if (c.req.header('Content-Type')?.split(';')[0].trim() !== 'application/json') return c.json({ message: 'JSON is required.' }, 415);
    const body: unknown = await c.req.json().catch(() => null);
    const role = body && typeof body === 'object' && 'role' in body ? body.role : null;
    if (role !== 'secretary' && role !== 'project_manager') return c.json({ message: 'Choose a demo role.' }, 400);
    const url = new URL(c.req.url);
    url.pathname = '/api/auth/sign-in/email';
    const headers = new Headers(c.req.raw.headers);
    headers.delete('Content-Length');
    // Use the existing password verification, rate limiting and session cookies.
    return c.get('auth').handler(new Request(url, {
      method: 'POST', headers, body: JSON.stringify(DEMO_ACCOUNTS[role]),
    }));
  });
  return routes;
}
