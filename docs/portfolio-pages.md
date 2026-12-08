# Secretary portfolio pages

The sidebar and Home shortcuts open full pages. Drilldowns still use the shared
panel history, with Back returning to the page and preserving its filters.

| Route | Page | Main interactions |
| --- | --- | --- |
| `/secretary/programs` | Flagship Programs | Strategic category cards; program/scheme tabs; search; sort; grouped project details |
| `/secretary/regions` | Regional View | North-East focus; regional progress comparisons; state search, region filter and sorting; state details |
| `/secretary/projects` | Projects | Health filters; name/ID/state/program search; state and sort controls; pagination; decision briefs |
| `/secretary/finance` | Finance | Budget utilisation ring; program cost outlook; actual-overspend and forecast-increase filters; financial register |
| `/secretary/meetings` | Meetings & Directives | Scheduled/completed calendar; selected meeting agenda and linked projects; directive status and overdue filters; search |

## Where to change things

- Routes, sidebar labels, page names: `src/client/config/navigation.ts` and `app/router.tsx`.
- Page-specific components: `features/flagship-programs/`, `regional-overview/`,
  `projects/`, `finance/`, and `meetings/`.
- Shared headings, cards, filters, progress/health visuals, project links and
  pagination: `features/portfolio/PortfolioUi.tsx`.
- Shared responsive styling: `features/portfolio/Portfolio.module.css`.
- Data hook and refresh: `features/portfolio/usePortfolio.ts`.
- Typed response: `src/shared/contracts/portfolio.ts`.
- Aggregation and DTO mapping: `src/server/modules/portfolio/service.ts`.
- Database reads: `src/server/modules/reporting/repository.ts`.
- Detail navigation and retained panel state: `features/workspace/WorkspacePanels.tsx`.

## Data and access

`GET /api/secretary/portfolio` reads the current D1 reporting snapshot, programs,
schemes, regions, states, meetings, linked meeting projects and directives. It reuses
the existing Secretary authentication, role, origin, query validation, no-store and
generic-error middleware. Mutation methods are rejected. No schema migration or
changes to accounts are required.

Progress uses project-length weighting. Health uses the existing SQL health rules.
Program, scheme, state and region totals group distinct projects; strategic categories
are overlapping perspectives. The full directory does not truncate new programs to
the top-ten summary shown on Country at a Glance.

Finance distinguishes actual spend, approved budget and forecast final cost. Forecast
variance is never labelled an actual overrun. Unspent budget is an arithmetic balance,
not cash availability. Directives become overdue only when still open and due before
the reporting cut-off. Meetings use their stored date/time, displayed in IST, and
project associations come from `road_meeting_projects`.

Search, filtering, sorting and pagination operate on the current authorized snapshot.
The header Refresh button reloads both Home context and the active page. There is no
additional cache or external data source. These are Secretary review pages; edit and
meeting-invitation workflows are outside this implementation.

## Verification

- `npm run typecheck`
- `npm test`: access checks, totals, overdue rules, meeting links, empty data and new
  program coverage, plus the existing authentication/reporting suite.
- `npm run build:production`
- With the dev server running, `npm run verify:browser`. The modular browser checks in
  `scripts/verify-portfolio-pages.mjs` cover all five routes, active navigation, filters,
  searches, pagination, project details, preserved state after Back, and 390px layouts.

Desktop and mobile captures are saved under `docs/screenshots/*-page-*.png`.
