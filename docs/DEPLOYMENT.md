# Deploy to Cloudflare from GitHub

This app deploys as **one Worker** serving the React assets and Hono API, with **one D1 database**. Use Workers Builds when importing the GitHub repository. Upload the contents of this repository with `package.json` at its root.

## 1. Create the hosted database

On your computer, inside this clean repository:

```powershell
npm ci
npx wrangler login
npx wrangler d1 create road-monitor-db-prod
```

In `wrangler.jsonc`, replace these two production values:

- `env.production.d1_databases[0].database_id`: the UUID returned by the create command.
- `env.production.vars.BETTER_AUTH_URL`: the final HTTPS origin, for example `https://road-highway-project-monitor.YOUR-SUBDOMAIN.workers.dev`, without a trailing slash. Find your workers.dev subdomain in your Cloudflare account. Use the actual hostname; the example value must be replaced.

The database ID and application URL are public configuration and can be committed. Keep the production Worker name equal to the root name, `road-highway-project-monitor`, and use that same name in Cloudflare. If you rename the Worker, update both names and its URL.

```powershell
npm run check:production
```

This checks the committed configuration. It cannot verify an account's remote database, secret or chosen hostname.

## 2. Initialize the fresh D1 database once

```powershell
npm run db:migrate:remote
Copy-Item .env.example .dev.vars
```

Edit `.dev.vars` locally: supply the two demo account names, emails and passwords you want the reviewers to use. Keep its URL as localhost for local testing. The production URL comes from the production section in `wrangler.jsonc`.

```powershell
npm run seed:export:production
npx wrangler d1 execute road-monitor-db-prod --remote --env production --file .wrangler/production-bootstrap.sql
Remove-Item -LiteralPath .wrangler/production-bootstrap.sql
```

The export hashes the passwords using Better Auth and includes all 40 fictional projects, reporting snapshots, directives, meetings and PM assignments. It does not copy your working database, sessions or reporting edits. The SQL refuses a database that already contains users or projects. An empty migrated database is required; do not remove that guard to overwrite a populated database. If an import fails after starting, inspect the error and database before retrying.

The generated SQL contains password hashes: keep it local, inside the ignored `.wrangler` folder, and delete it after the import. Do not put it in GitHub or Cloudflare build variables. Seeding is a one-time step, separate from normal deployments.

Check the imported data:

```powershell
npx wrangler d1 execute road-monitor-db-prod --remote --env production --command "SELECT COUNT(*) AS projects FROM road_projects; SELECT COUNT(*) AS assignments FROM project_assignments; SELECT health,COUNT(*) AS projects FROM road_current_projects GROUP BY health; SELECT COUNT(*) AS login_accounts FROM account WHERE provider_id='credential';"
```

Expected: **40 projects**, **40 assignments**, **20 On Track / 10 To Watch / 10 At Risk**, and **2 credential accounts**. The configured PM has three projects; other demo manager identities have no credentials.

## 3. Push the clean source to GitHub

Create your repository and push the contents of this folder. Include hidden `.gitignore`, `.env.example` and `.node-version`. Include `package-lock.json` and every migration. Do not upload `node_modules`, `dist`, `.wrangler`, `.dev.vars`, `.env` or private SQL exports.

Run the checks before pushing:

```powershell
npm run typecheck
npm test
npm run build:production
```

## 4. Connect GitHub to Cloudflare Workers Builds

In Cloudflare, create/import a **Worker** from the GitHub repository and select the production branch, normally `main`.

| Setting | Value |
| --- | --- |
| Worker name | `road-highway-project-monitor` |
| Root directory | Repository root (`/`) |
| Build command | `npm run check:production && npm run typecheck && npm run build:production` |
| Deploy command | `npx wrangler deploy --env production` |
| Build variable | `NODE_VERSION=22.18.0` |
| D1 binding | `DB` points to `road-monitor-db-prod`, declared in `wrangler.jsonc` |

Workers Builds installs dependencies using the committed lockfile. `build:production` selects the production environment at Vite build time. Do not use plain `npm run build` for the hosted production build.

For this interview setup, enable automatic deployment only for the production branch. Keep preview/other-branch automatic builds disabled until a separate preview database and environment are configured.

After the Worker has been created, open its **Settings > Variables and Secrets** and add a **runtime secret** named `BETTER_AUTH_SECRET`. Generate a separate random secret of at least 32 characters with a password manager, or locally:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste that value into Cloudflare's runtime secret field; do not commit it or put it in a frontend `VITE_` variable. A build-time secret alone does not configure the running Worker. Complete this step before testing sign-in. You can also set it using `npx wrangler secret put BETTER_AUTH_SECRET --env production` after the Worker exists.

## 5. Test the hosted app

- Open the HTTPS URL and sign in as Secretary. Check the dashboard, Country at a Glance, project briefs, contextual assistant and Back navigation.
- Refresh a protected page and confirm the session persists; sign out and confirm protected pages require sign-in again.
- Sign in as PM. Confirm only PRJ-001, PRJ-002 and PRJ-011 appear and other projects cannot be opened by changing their URL.
- To demonstrate a real update, change one assigned project's report with a clear note. Confirm it appears in its history and the Secretary view after refreshing. This persists to D1; use an intentional demonstration update.
- Check the layout at desktop size and a narrow/mobile width.

The fixed 1-8 December reporting comparison and fictional-data labels are intentional. The assistant is a data-driven demo and needs no AI API key.

## Later deployments

Push source changes to the production branch for automatic deployment. Apply any new database migrations with `npm run db:migrate:remote` before deploying code that needs them. Do not reseed, reset the database, rotate passwords or overwrite the runtime auth secret during routine builds.

For a manual deployment after Cloudflare login and configuration:

```powershell
npm run deploy:production
```

## Troubleshooting

- **Production check fails:** fill in the real D1 UUID and HTTPS origin in `wrangler.jsonc`.
- **Missing table / no projects:** apply all three migrations and complete the one-time seed import against the production database.
- **Login fails / origin error:** confirm the production URL matches the browser's origin exactly, the runtime secret is configured, and you are using the accounts/passwords from your local provisioning file.
- **A deployment overwrites a dashboard setting:** keep public vars and DB bindings in `wrangler.jsonc`; manage runtime secret values separately.
- **Sign-in hits a Worker CPU limit:** inspect Cloudflare logs and the account's CPU allowance. Password verification uses Better Auth's password hashing; do not weaken it to work around a limit.

References: [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [Vite production environments](https://developers.cloudflare.com/workers/vite-plugin/reference/cloudflare-environments/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/).
