import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getPlatformProxy } from 'wrangler';
import { loadLocalEnvFiles } from './local-env';

export interface AssignmentProject { project_id: string; manager_code: string }
export interface SeedStatement { sql: string; params: Array<string | number> }

/** Shared by local D1 seeding and the one-time production SQL export. */
export function assignmentSeedStatements(projects: AssignmentProject[], pmId: string): SeedStatement[] {
  const statements: SeedStatement[] = [];
  const now = new Date().toISOString();
  const primary = new Set(['PRJ-001', 'PRJ-002', 'PRJ-011']);
  const assign = (projectId: string, userId: string) => statements.push({
    sql: 'INSERT INTO project_assignments (project_id,user_id,assigned_at) VALUES (?,?,?) ON CONFLICT(project_id) DO NOTHING',
    params: [projectId, userId, now],
  });
  const sorted = [...projects].sort((a, b) => a.manager_code.localeCompare(b.manager_code) || a.project_id.localeCompare(b.project_id));
  for (const project of sorted.filter(p => primary.has(p.project_id))) assign(project.project_id, pmId);
  for (const office of new Set(sorted.map(p => p.manager_code))) {
    const remaining = sorted.filter(p => p.manager_code === office && !primary.has(p.project_id));
    for (let start = 0; start < remaining.length; start += 3) {
      const number = Math.floor(start / 3) + 1;
      const id = `demo-pm-${office.toLowerCase()}-${number}`;
      const name = `Demo ${office.replace('MGR-', '')} Project Manager ${number}`;
      statements.push({
        sql: "INSERT INTO user (id,name,email,email_verified,role,created_at,updated_at) VALUES (?,?,?,0,'project_manager',?,?) ON CONFLICT(id) DO NOTHING",
        params: [id, name, `${id}@roadmonitor.example.test`, Date.now(), Date.now()],
      });
      for (const project of remaining.slice(start, start + 3)) assign(project.project_id, id);
    }
  }
  return statements;
}

export async function seedAssignmentsIntoDb(db: D1Database, pmEmail: string) {
  const pm = await db.prepare("SELECT id FROM user WHERE lower(email)=? AND role='project_manager'").bind(pmEmail.trim().toLowerCase()).first<{ id: string }>();
  if (!pm) throw new Error('Provision the configured PM login before assigning projects.');
  const projects = await db.prepare('SELECT project_id,manager_code FROM road_projects ORDER BY manager_code,project_id').all<AssignmentProject>();
  const statements = assignmentSeedStatements(projects.results, pm.id).map(({ sql, params }) => db.prepare(sql).bind(...params));
  if (statements.length) await db.batch(statements);
  return db.prepare('SELECT COUNT(*) AS projects,COUNT(DISTINCT user_id) AS managers,SUM(CASE WHEN user_id=? THEN 1 ELSE 0 END) AS testPmProjects FROM project_assignments').bind(pm.id)
    .first<{ projects: number; managers: number; testPmProjects: number }>();
}

async function main() {
  loadLocalEnvFiles();
  const email = process.env.SEED_PROJECT_MANAGER_EMAIL || 'pm.west@roadmonitor.example.test';
  process.env.XDG_CONFIG_HOME ??= path.resolve('.wrangler/xdg');
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: true });
  try {
    const totals = await seedAssignmentsIntoDb(proxy.env.DB, email);
    console.log(`Assignments ready: ${totals?.projects} projects, ${totals?.managers} individual managers; configured PM has ${totals?.testPmProjects} projects.`);
  } finally { await proxy.dispose(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Assignment setup failed.');
  process.exit(1);
});
