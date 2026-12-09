import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { createApp } from "../../src/server/index";
import type { AppEnv } from "../../src/server/config/env";
import { createDb } from "../../src/server/db";
import { createAuth } from "../../src/server/modules/auth/auth";
import { validateEnv } from "../../src/server/config/env";
import { DEMO_ACCOUNTS } from '../../src/server/modules/auth/demo-login';

const TEST_PERSIST_DIR = path.resolve(process.cwd(), ".wrangler", "test-d1-state");
const TEST_SECRET = "test-only-random-secret-key-at-least-32-chars";
const TEST_BASE_URL = "http://localhost:5173";
const SEC_EMAIL = "secretary@roadmonitor.example.test";
const SEC_PASSWORD = "TestSecPassword!2026";
const PM_EMAIL = "pm.west@roadmonitor.example.test";
const PM_PASSWORD = "TestPmPassword!2026";

let proxy: Awaited<ReturnType<typeof getPlatformProxy<AppEnv>>>;
let app: ReturnType<typeof createApp>;
let workerEnv: AppEnv;

function extractSessionCookie(response: Response): string {
  const setCookieHeader = response.headers.get("set-cookie");
  if (!setCookieHeader) {
    throw new Error("Expected Set-Cookie header in response.");
  }
  const match = setCookieHeader.match(/better-auth\.session_token=[^;]+/);
  if (!match) {
    throw new Error(`Session cookie not found in Set-Cookie: ${setCookieHeader}`);
  }
  return match[0];
}

async function applyMigrationsToTestD1(db: D1Database) {
  const migrationsDir = path.resolve(process.cwd(), "migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      await db.prepare(stmt).run();
    }
  }
}

async function seedTestAccounts(env: AppEnv) {
  const validated = validateEnv(env);
  const auth = createAuth(validated);
  const ctx = await auth.$context;

  const accounts = [
    {
      name: "Ananya Deshmukh",
      email: SEC_EMAIL,
      role: "secretary" as const,
      password: SEC_PASSWORD,
    },
    {
      name: "Rajesh Kulkarni",
      email: PM_EMAIL,
      role: "project_manager" as const,
      password: PM_PASSWORD,
    },
  ];

  for (const item of accounts) {
    const hash = await ctx.password.hash(item.password);
    const createdUser = await ctx.internalAdapter.createUser(
      {
        name: item.name,
        email: item.email,
        emailVerified: true,
        role: item.role,
      },
      { method: "admin" }
    );
    await ctx.internalAdapter.linkAccount({
      userId: createdUser.id,
      providerId: "credential",
      accountId: createdUser.id,
      password: hash,
    });
  }
}

async function workerFetch(
  urlPath: string,
  init: RequestInit = {},
  overrideEnv?: Partial<AppEnv>
) {
  const headers = new Headers(init.headers);
  if (!headers.has("Origin")) {
    headers.set("Origin", TEST_BASE_URL);
  }
  if (!headers.has("cf-connecting-ip")) {
    headers.set("cf-connecting-ip", "203.0.113.10");
  }

  const request = new Request(`${TEST_BASE_URL}${urlPath}`, {
    ...init,
    headers,
  });

  return app.fetch(request, {
    ...workerEnv,
    ...overrideEnv,
  });
}

describe("Authentication, RBAC, and Security Integration", () => {
  it('limits temporary demo access to enabled, same-origin requests with a supported role', async () => {
    const request = (body: unknown, origin = TEST_BASE_URL, enabled = 'true') => workerFetch('/api/auth/demo', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body),
    }, { DEMO_LOGIN_ENABLED: enabled });
    expect((await workerFetch('/api/auth/demo', {}, { DEMO_LOGIN_ENABLED: 'false' })).status).toBe(200);
    expect(await (await workerFetch('/api/auth/demo', {}, { DEMO_LOGIN_ENABLED: 'false' })).json()).toEqual({ enabled: false });
    expect((await request({ role: 'secretary' }, TEST_BASE_URL, 'false')).status).toBe(404);
    expect((await request({ role: 'secretary' }, 'https://other.example.test')).status).toBe(403);
    expect((await request({ role: 'admin' })).status).toBe(400);
    expect((await request(null)).status).toBe(400);
  });

  it('signs in both demo roles through normal auth and returns working sessions with role boundaries', async () => {
    const context = await createAuth(validateEnv(workerEnv)).$context;
    for (const role of ['secretary', 'project_manager'] as const) {
      const credentials = DEMO_ACCOUNTS[role];
      const user = await context.internalAdapter.createUser({ name: `Demo ${role}`, email: credentials.email, emailVerified: true, role }, { method: 'admin' });
      await context.internalAdapter.linkAccount({ userId: user.id, accountId: user.id, providerId: 'credential', password: await context.password.hash(credentials.password) });
      const response = await workerFetch('/api/auth/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '203.0.113.99' }, body: JSON.stringify({ role }),
      }, { DEMO_LOGIN_ENABLED: 'true' });
      expect(response.status).toBe(200);
      const cookie = extractSessionCookie(response);
      const session = await workerFetch('/api/me', { headers: { Cookie: cookie } });
      expect(session.status).toBe(200);
      expect((await session.json() as { user: { role: string } }).user.role).toBe(role);
      const other = role === 'secretary' ? 'project-manager' : 'secretary';
      expect((await workerFetch(`/api/${other}/status`, { headers: { Cookie: cookie } })).status).toBe(403);
    }
  });

  beforeAll(async () => {
    fs.rmSync(TEST_PERSIST_DIR, { recursive: true, force: true });
    process.env.XDG_CONFIG_HOME ??= path.resolve(process.cwd(), ".wrangler", "xdg");

    proxy = await getPlatformProxy<AppEnv>({
      persist: { path: TEST_PERSIST_DIR },
    });

    workerEnv = {
      ...proxy.env,
      BETTER_AUTH_SECRET: TEST_SECRET,
      BETTER_AUTH_URL: TEST_BASE_URL,
      APP_ENV: "development",
    };

    await applyMigrationsToTestD1(workerEnv.DB);
    await seedTestAccounts(workerEnv);
    app = createApp();
  }, 30000);

  afterAll(async () => {
    if (proxy) {
      await Promise.race([
        proxy.dispose().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    }
    try {
      fs.rmSync(TEST_PERSIST_DIR, { recursive: true, force: true });
    } catch {
      // Ignore Windows file-handle release lag on temp test state.
    }
  });

  it("rejects unauthenticated requests to protected APIs", async () => {
    const meRes = await workerFetch("/api/me");
    expect(meRes.status).toBe(401);

    const secRes = await workerFetch("/api/secretary/status");
    expect(secRes.status).toBe(401);

    const pmRes = await workerFetch("/api/project-manager/status");
    expect(pmRes.status).toBe(401);
  });

  it("fails closed if required environment configuration is invalid", async () => {
    const res = await workerFetch(
      "/api/me",
      {},
      { BETTER_AUTH_SECRET: "too-short" }
    );
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("SERVER_MISCONFIGURED");
  });

  it("blocks public registration at the API boundary", async () => {
    const res = await workerFetch("/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Unauthorized User",
        email: "attacker@example.test",
        password: "Password123!",
        role: "secretary",
      }),
    });

    expect(res.status).toBe(403);
    const db = createDb(workerEnv.DB);
    const users = await db.query.user.findMany();
    expect(users.some((u) => u.email === "attacker@example.test")).toBe(false);
  });

  it("rejects wrong passwords with 401 and sets no session cookie", async () => {
    const res = await workerFetch("/api/auth/sign-in/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.11",
      },
      body: JSON.stringify({
        email: SEC_EMAIL,
        password: "WrongPassword123!",
      }),
    });

    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("allows secretary login, enforces role boundaries, sets HttpOnly cookie & 8h expiry, and revokes on logout", async () => {
    const loginRes = await workerFetch("/api/auth/sign-in/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.12",
      },
      body: JSON.stringify({
        email: SEC_EMAIL,
        password: SEC_PASSWORD,
      }),
    });

    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");

    const cookie = extractSessionCookie(loginRes);

    // Safe user payload check
    const meRes = await workerFetch("/api/me", {
      headers: { Cookie: cookie },
    });
    expect(meRes.status).toBe(200);
    const meJson = (await meRes.json()) as {
      user: Record<string, unknown>;
      session: { id: string; expiresAt: string };
    };
    expect(meJson.user.email).toBe(SEC_EMAIL);
    expect(meJson.user.role).toBe("secretary");
    expect(meJson.user).not.toHaveProperty("password");

    // Verify 8-hour session lifetime
    const expiresMs = new Date(meJson.session.expiresAt).getTime();
    const diffHours = (expiresMs - Date.now()) / (1000 * 60 * 60);
    expect(diffHours).toBeGreaterThan(7.9);
    expect(diffHours).toBeLessThanOrEqual(8.05);

    // Secretary workspace allowed, Project Manager workspace denied
    const secWorkspace = await workerFetch("/api/secretary/status", {
      headers: { Cookie: cookie },
    });
    expect(secWorkspace.status).toBe(200);
    const secBody = (await secWorkspace.json()) as { status: string };
    expect(secBody.status).toBe("In progress");

    const pmWorkspace = await workerFetch("/api/project-manager/status", {
      headers: { Cookie: cookie },
    });
    expect(pmWorkspace.status).toBe(403);

    // Logout revokes session
    const logoutRes = await workerFetch("/api/auth/sign-out", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await workerFetch("/api/me", {
      headers: { Cookie: cookie },
    });
    expect(afterLogoutMe.status).toBe(401);
  });

  it("allows project_manager login and blocks role escalation attempts", async () => {
    const loginRes = await workerFetch("/api/auth/sign-in/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.13",
      },
      body: JSON.stringify({
        email: PM_EMAIL,
        password: PM_PASSWORD,
      }),
    });

    expect(loginRes.status).toBe(200);
    const cookie = extractSessionCookie(loginRes);

    // Attempt client-side role escalation via update-user
    await workerFetch("/api/auth/update-user", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({
        role: "secretary",
        name: "Rajesh Kulkarni",
      }),
    });

    // Verify role remained project_manager
    const meRes = await workerFetch("/api/me", {
      headers: { Cookie: cookie },
    });
    expect(meRes.status).toBe(200);
    const meJson = (await meRes.json()) as { user: { role: string } };
    expect(meJson.user.role).toBe("project_manager");

    // Cross-role API still forbidden
    const secRes = await workerFetch("/api/secretary/status", {
      headers: { Cookie: cookie },
    });
    expect(secRes.status).toBe(403);

    const pmRes = await workerFetch("/api/project-manager/status", {
      headers: { Cookie: cookie },
    });
    expect(pmRes.status).toBe(200);
  });

  it("rate-limits repeated sign-in attempts using D1 persistence", async () => {
    const testIp = "203.0.113.99";
    let saw429 = false;

    for (let attempt = 0; attempt < 12; attempt++) {
      const res = await workerFetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": testIp,
        },
        body: JSON.stringify({
          email: SEC_EMAIL,
          password: "WrongPassword123!",
        }),
      });

      if (res.status === 429) {
        saw429 = true;
        break;
      }
    }

    expect(saw429).toBe(true);
  });
});
