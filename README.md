# Road & Highway Project Monitor

A modular interview project for a Secretary reviewing national road delivery and a Project Manager reporting on assigned projects.

The two main Secretary screens are the dashboard and Country at a Glance. Programs, regions, projects, finance, meetings, project briefs and the PM workspace extend the same shared components.

## Stack and data

React + TypeScript + Vite render the UI. A Hono API runs in the same Cloudflare Worker and reads Cloudflare D1 through Drizzle. Better Auth provides hashed passwords and server sessions. The SQL migrations define the schema, constraints, reporting views and immutable reporting history.

All project data is fictional. The demo compares the fixed reporting dates **1 December and 8 December 2026**, rather than recording each user's last visit. The assistant generates deterministic answers from the authorized project data; it does not call a live AI model.

## Run locally

Use Node.js 22.18 or newer.

```powershell
npm ci
Copy-Item .env.example .dev.vars
```

Edit the ignored `.dev.vars`: replace the secret with a random value of at least 32 characters and choose the two account passwords (8-128 characters). Optional account names and emails are provided in the template.

```powershell
npm run db:migrate:local
npm run seed:local
npm run seed:projects:local
npm run seed:assignments:local
npm run dev
```

Open http://localhost:5173. The configured PM receives PRJ-001, PRJ-002 and PRJ-011. All 40 projects are assigned to 14 individual manager identities; the other 13 identities have no password accounts. Secretary access covers the whole portfolio; PM APIs enforce assignment ownership on the server.

## Deploy

Follow **[the Cloudflare deployment guide](docs/DEPLOYMENT.md)**. This is a **Cloudflare Worker with static assets and D1**, so connect the GitHub repository through Workers Builds.

The production configuration deliberately contains placeholders for your D1 database ID and HTTPS application URL. `npm run check:production` refuses deployment until those are replaced. Configure `BETTER_AUTH_SECRET` separately as a runtime secret in Cloudflare. The private local credentials and database are not part of this repository.

## Verify

Temporary interview shortcuts on the login page sign into the two public demo accounts.
They use the normal password checks, rate limiting and role permissions. Set
`DEMO_LOGIN_ENABLED` to `"false"` in both Wrangler environments to hide and disable
them after the review. The demo account mapping is kept in
`src/server/modules/auth/demo-login.ts`; it is not included in the frontend bundle.

```powershell
npm run typecheck
npm test
npm run build:production
```

Browser checks require a running local server, local seeded accounts, and Chrome. Run `npm run verify:browser` for authentication and the Secretary dashboard. The additional scripts `scripts/verify-portfolio-pages.mjs` and `scripts/verify-manager-workspace.mjs` cover the extended pages and PM workspace.

## Project structure

| Folder | Purpose |
| --- | --- |
| `src/client/features` | Feature pages and components; shared portfolio screens serve both roles |
| `src/client/components` | Shared controls, branding, layout and app shell |
| `src/server/modules` | Auth, role-scoped reporting, assistant and PM updates |
| `src/shared` | Typed API contracts, roles and validation |
| `src/server/db` | Modular Drizzle schema |
| `migrations` | Ordered SQL changes and Drizzle metadata |
| `data/sample-road-projects` | Fictional dataset, SQL and expected totals |
| `scripts` | Provisioning, builds and browser verification |
| `tests` | Unit and isolated D1 integration checks |
| `docs` | Feature explanations and deployment steps |

`data/sample-road-projects/schema.sql` documents the original dataset. Apply the ordered files under `migrations/` to create the actual application schema, which also includes authentication and PM reporting.

## GitHub contents

Commit this folder's source, lockfile, configuration templates, migrations, tests and sample data. `.gitignore` excludes dependencies, generated builds, local databases, secret files, private seed exports, editor state and generated screenshots. Original screenshots for the interview's before/after comparison remain in the working project's `docs/screenshots` folder.
