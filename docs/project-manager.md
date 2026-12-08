# Project Manager workspace

The PM and Secretary share their shell, project register, program/state/finance/
meeting pages, portfolio components, decision briefs, assistant and panel history.
Only the PM dashboard and project reporting form are additional feature screens.

## Routes and modules

- `/project-manager`: assigned-project dashboard.
- `/project-manager/projects`: the shared project register, with reporting links.
- `/project-manager/projects/:projectId/update`: project reporting form and history.
- `/project-manager/country`, `/programs`, `/regions`, `/finance`, `/meetings` under
  the PM prefix reuse the Secretary pages with assigned-project data.

`WorkspaceContext.ts` provides the API base, home route, role, refresh and panel
navigation. `WorkspaceLayout.tsx` and `workspaceNavigation()` supply the shared shell.
Both roles use the same context and layout directly.

## Database setup

1. Apply `npm run db:migrate:local`.
2. On a fresh database, provision the existing accounts and sample projects using
   `npm run seed:local` and `npm run seed:projects:local`.
3. Run `npm run seed:assignments:local`.

The additive migration introduces `project_assignments` (one responsible user per
project), immutable `project_report_history`, and snapshot version/completion fields.
Existing projects, office groupings, credentials and reporting history are retained.
Local database backups remain in the original working folder and are excluded from this upload copy.

The assignment seeder gives the configured existing PM account **PRJ-001, PRJ-002,
and PRJ-011**: one On Track, one To Watch, and one At Risk Western project initially.
All 40 sample projects are assigned to 14 individual manager identities, independently
of the six office groupings. Additional identities are clearly named demo managers;
they have no credential accounts or passwords. Existing ownership is preserved on
repeat runs. Provision actual PM credentials through trusted account administration
before linking real users. There is no public assignment-changing endpoint.

Sample dataset reseeding is blocked once a submitted PM report exists, so it cannot
silently overwrite reported figures while leaving an audit trail that disagrees.

## Server boundary

`modules/reporting/routes.ts` builds the same reporting endpoints for both roles.
Secretary reads use the national portfolio. PM reads add bound assignment predicates
to project, snapshot, event, directive and meeting queries. Meeting project links are
also filtered. Unknown and unassigned project references both return 404; changing a
URL, request body, query parameter or browser role does not grant ownership.

Reporting APIs retain session/role, same-origin, no-store, validation and generic error
handling. Secretary APIs remain inaccessible to PM accounts. The update endpoint is:

`PUT /api/project-manager/projects/:projectId/report`

It requires a matching Origin, JSON (16 KiB maximum), only allowed reporting fields,
the current reporting date, a version token, valid numeric/date/text values, and a
10–1,000 character update reason. Approved budget, planned progress, assignments and
target dates cannot be changed through this API. Health is derived by the SQL views.

The snapshot update, audit entry and portfolio event are one D1 transaction. Version,
assignment and reporting-date predicates gate the write. A stale or concurrent edit
returns 409 and the client retains its draft until the user chooses to reload. Audit
triggers reject history UPDATE/DELETE. Completion dates are snapshot-specific;
previous reporting snapshots are not rewritten.

Both roles can read the last 50 authorized project updates at
`GET /api/{role-prefix}/projects/:projectId/history`. Names, timestamps, reasons and
before/after reporting values are shown; credentials and session details are omitted.

## Change ownership

| Responsibility | Module |
| --- | --- |
| PM dashboard | `features/project-manager/ManagerDashboard.tsx` |
| Reporting form and state | `features/project-report/ProjectUpdatePage.tsx` |
| Shared audit timeline | `features/project-report/ReportHistory.tsx` |
| Form contract and client/server validation | `shared/contracts/project-report.ts` |
| Read, conditional write and history | `server/modules/project-management/repository.ts` |
| Report API validation | `server/modules/project-management/routes.ts` |
| Role-scoped report queries | `server/modules/reporting/repository.ts` |
| Individual sample assignments | `scripts/seed-assignments.ts` |

## Verification

`npm run typecheck`, `npm test`, `npm run build:production`, and with the local server
running, `npm run verify:browser`. Integration tests perform genuine writes in an
isolated D1 database, check recalculation in the Secretary view, cross-PM isolation,
version races, completion dates, immutable history, input tampering and revocation.

The browser suite exercises both roles and all reused pages. Report save/failure/
conflict responses are intercepted to test UI behavior without creating artificial
audit records in the actual sample database. The read APIs and role checks are real.
No Cloudflare deployment is performed. The assistant remains the labelled data-based
demo; no external AI service is connected.
