import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assignmentSeedStatements, type AssignmentProject } from './seed-assignments';
import { createAccountSeedSql, getSeedSpecs, type SeedAccountSpec } from './seed';
import { loadLocalEnvFiles } from './local-env';

export async function createProductionSeedSql(specs: SeedAccountSpec[] = getSeedSpecs()) {
  if (specs.length !== 2 || new Set(specs.map(spec => spec.email.toLowerCase())).size !== 2 ||
      !specs.some(spec => spec.role === 'secretary') || !specs.some(spec => spec.role === 'project_manager')) {
    throw new Error('Production setup requires a Secretary and a PM with different email addresses.');
  }
  const accounts = await createAccountSeedSql(specs);
  const pm = accounts.users.find(user => user.role === 'project_manager')!;
  const dataset = JSON.parse(fs.readFileSync('data/sample-road-projects/dataset.json', 'utf8')) as {
    tables: { road_projects: AssignmentProject[] };
  };
  const assignments = assignmentSeedStatements(dataset.tables.road_projects, pm.id).map(({ sql, params }) => {
    let index = 0;
    return sql.replace(/\?/g, () => {
      const value = params[index++];
      return typeof value === 'number' ? String(value) : `'${value.replace(/'/g, "''")}'`;
    }) + ';';
  });
  return [
    '-- PRIVATE: contains password hashes. Never commit or share this file.',
    '-- Apply all migrations first. This setup deliberately refuses a populated database.',
    'CREATE TABLE IF NOT EXISTS _deployment_seed_guard (is_empty INTEGER NOT NULL CHECK (is_empty = 1));',
    'INSERT INTO _deployment_seed_guard (is_empty) SELECT CASE WHEN (SELECT COUNT(*) FROM user)=0 AND (SELECT COUNT(*) FROM road_projects)=0 THEN 1 ELSE 0 END;',
    'DROP TABLE _deployment_seed_guard;',
    accounts.sql,
    fs.readFileSync('data/sample-road-projects/seed.sql', 'utf8'),
    ...assignments,
    '',
  ].join('\n');
}

async function main() {
  loadLocalEnvFiles();
  const sql = await createProductionSeedSql();
  const output = path.resolve('.wrangler/production-bootstrap.sql');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, sql, { encoding: 'utf8', mode: 0o600 });
  console.log('Created .wrangler/production-bootstrap.sql for an EMPTY, migrated production D1 database.');
  console.log('Includes two hashed logins, 40 sample projects and individual PM assignments.');
  console.log('No remote database was changed. Delete this private file after the one-time import.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Production seed export failed.');
  process.exit(1);
});
