import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import { verifyPassword } from 'better-auth/crypto';
import { createProductionSeedSql } from '../../scripts/export-production-seed';
import type { AppEnv } from '../../src/server/config/env';

const TEMP = path.resolve('.wrangler/test-production-seed');
const PASSWORD = 'Only-for-isolated-seed-tests!';
let proxy: Awaited<ReturnType<typeof getPlatformProxy<AppEnv>>>;
let seed: string;

async function applySeed() {
  // Every generated SQL statement occupies one line, including escaped values.
  // exec, like the Wrangler import, runs statements sequentially and stops on errors.
  return proxy.env.DB.exec(seed);
}

describe('One-time production database setup', () => {
  beforeAll(async () => {
    fs.rmSync(TEMP, { recursive: true, force: true });
    process.env.XDG_CONFIG_HOME ??= path.resolve('.wrangler/xdg');
    proxy = await getPlatformProxy<AppEnv>({ persist: { path: TEMP } });
    for (const file of fs.readdirSync('migrations').filter(name => name.endsWith('.sql')).sort()) {
      for (const statement of fs.readFileSync(path.join('migrations', file), 'utf8').split('--> statement-breakpoint').map(sql => sql.trim()).filter(Boolean)) {
        await proxy.env.DB.prepare(statement).run();
      }
    }
    seed = await createProductionSeedSql([
      { role: 'secretary', name: "Secretary O'Neill", email: 'secretary@seed.example.test', password: PASSWORD },
      { role: 'project_manager', name: 'Test PM', email: 'pm@seed.example.test', password: PASSWORD },
    ]);
    await applySeed();
  });
  afterAll(async () => { if (proxy) await proxy.dispose(); });

  it('imports the complete portfolio, assigns every project and provisions only two hashed logins', async () => {
    const db = proxy.env.DB;
    expect((await db.prepare('SELECT COUNT(*) n FROM road_projects').first<{ n: number }>())?.n).toBe(40);
    expect((await db.prepare('SELECT COUNT(*) n FROM road_project_snapshots').first<{ n: number }>())?.n).toBe(80);
    const health = await db.prepare('SELECT health, COUNT(*) n FROM road_current_projects GROUP BY health').all<{ health: string; n: number }>();
    expect(Object.fromEntries(health.results.map(row => [row.health, row.n]))).toEqual({ 'On Track': 20, 'To Watch': 10, 'At Risk': 10 });
    const assignments = await db.prepare('SELECT COUNT(*) n, COUNT(DISTINCT user_id) managers FROM project_assignments').first<{ n: number; managers: number }>();
    expect(assignments).toEqual({ n: 40, managers: 14 });
    const pmProjects = await db.prepare("SELECT project_id FROM project_assignments WHERE user_id=(SELECT id FROM user WHERE email='pm@seed.example.test') ORDER BY project_id").all<{ project_id: string }>();
    expect(pmProjects.results.map(row => row.project_id)).toEqual(['PRJ-001', 'PRJ-002', 'PRJ-011']);
    const accounts = await db.prepare("SELECT password FROM account WHERE provider_id='credential'").all<{ password: string }>();
    expect(accounts.results).toHaveLength(2);
    expect(seed).not.toContain(PASSWORD);
    for (const account of accounts.results) expect(await verifyPassword({ hash: account.password, password: PASSWORD })).toBe(true);
    expect((await db.prepare("SELECT name FROM user WHERE role='secretary'").first<{ name: string }>())?.name).toBe("Secretary O'Neill");
  });

  it('refuses a second import before changing populated project data or credential hashes', async () => {
    await proxy.env.DB.prepare("UPDATE road_projects SET project_name='Keep existing project changes' WHERE project_id='PRJ-001'").run();
    const before = await proxy.env.DB.prepare('SELECT id,password FROM account ORDER BY id').all();
    await expect(applySeed()).rejects.toThrow();
    expect(await proxy.env.DB.prepare('SELECT id,password FROM account ORDER BY id').all()).toEqual(before);
    expect((await proxy.env.DB.prepare("SELECT project_name FROM road_projects WHERE project_id='PRJ-001'").first<{ project_name: string }>())?.project_name).toBe('Keep existing project changes');
  });
});
