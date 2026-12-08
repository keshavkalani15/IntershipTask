# Country at a Glance

`/secretary/country` is the second required Secretary screen. It uses the existing
app layout, account/session handling, reporting snapshot and project decision briefs.

## Three sections

- Overarching view: health distribution, length-weighted planned/actual progress,
  budget versus actual spend, and the top ten programs with health and attention flags.
- Flagship programs: National Corridors, Security/Border Connectivity and World Bank/
  Global Partnerships, followed by the top five schemes. These are overlapping views.
- Regional view: a North-East aggregate and a ranked state list with All states and
  North-East tabs. State rows show health, progress and spend/budget.

Each section opens a contextual demo assistant with a visible chat composer. Users can
type questions, choose suggestions, and ask follow-ups. A selected state, program,
scheme, region or project is retained for questions such as "What about its budget?";
another named selection or an explicit national question changes that context.
Detail panels include a labelled Back button. Opening a project from a program,
category, scheme, state or assistant pushes another view onto the shared panel history.
Back restores the previous view, scroll position, keyboard focus, expanded sources
and assistant conversation/draft. Back on the first view returns to the underlying
dashboard. Close, Escape, backdrop dismissal and changing the page clear that history.
Earlier views are hidden from keyboard navigation and screen readers while another
view is active. Only one modal dialog is used.
Program, category, scheme,
region and state selections open their own aggregate and project list; any project
can open the same decision brief used by Home. Refresh reloads both header/Home
context and the country response.

At a desktop width of 1440 px, the three section cards fit together below national
metric cards. Lists can scroll within cards to preserve legibility. Tablets use two
columns and smaller widths stack sections. The program table scrolls horizontally
inside its own container on phones; the page itself does not overflow.

## Change ownership

| Responsibility | Location |
| --- | --- |
| Page and responsive grid | `src/client/features/country-overview/CountryPage.tsx`, `Country.module.css` |
| Overall comparison bars | `components/NationalMetrics.tsx`, `ComparisonBars.tsx` |
| Top programs table | `components/ProgramTable.tsx` |
| Flagship mini-views | `components/FlagshipPrograms.tsx`, `MiniMetrics.tsx` |
| Regional tabs and list | `components/RegionalView.tsx` |
| Section headings and AI entry | `components/CountrySection.tsx` |
| Selection detail panel | `components/CountryGroupPanel.tsx` |
| Shared panel history and Back navigation | `src/client/features/workspace/usePanelNavigation.ts`, `WorkspacePanels.tsx` |
| DTOs and allowed group kinds | `src/shared/contracts/country.ts` |
| Aggregation, ranking and answers | `src/server/modules/country-overview/service.ts` |
| Shared data queries and calculations | `src/server/modules/reporting/` |
| Shared route security and validation | `src/server/modules/secretary-home/routes.ts` |

## APIs and protection

- `GET /api/secretary/country`
- `GET /api/secretary/country/groups/:kind/:groupId`
- Existing assistant endpoint with `country-overall`, `country-flagship`, or
  `country-regional` intent.
- `POST /api/secretary/assistant/chat`: computes a read-only answer from a validated
  question, initial intent and optional selection. No records are changed.

All inherit the existing Secretary reporting middleware: stored-session and role
checks, origin restrictions, no-store responses, no permissive CORS, validation and
generic database error responses. Reporting endpoints reject mutation methods and
unexpected query parameters. The chat computation is the single POST exception:
JSON only, 2 KiB body limit, 400-character question limit, strict allowed fields and
validated selection IDs. It inherits Secretary session/role and origin protection.
Group IDs are checked by kind, and valid but absent
selections return 404. D1 reads use bound values; requests cannot supply SQL.

## Interpretation

Numbers are computed from D1 records; summary JSON is not a live source. The reporting
date is read once and bound to current and previous snapshot queries. Programs and
schemes rank by At Risk count, then budget, then label. States rank by At Risk count,
then progress gap, then name. All groups reuse length-weighted progress and sum
budgets/spend/forecasts across distinct projects. Health uses the most severe project
status, with full health counts available in detail panels. Mini-view values are
rounded for scanning; exact values are available in the details and accessible labels.

Budget/spend bars share a common scale. The progress bars use 0-100%. Planned and
actual values have explicit labels. Forecast cost is separate from expenditure and
is never labelled as an actual overrun. No fabricated geographic map is used: the
ranked state list is an explicit alternative permitted by the assignment.

Assistant answers are clearly labelled demo responses derived from portfolio facts.
Typed questions are interpreted by bounded topic and selection rules, not a language
model. Unsupported and ambiguous requests receive guidance instead of fabricated
answers. The chat UI includes visible user/reply history, Enter/Shift+Enter handling,
disabled empty sends, loading feedback, and retry after request failures. The composer
stays visible while replies scroll on desktop and mobile.
This phase does not connect a live AI service or change PM permissions or credentials.

## Verification

`npm run typecheck`, `npm test`, `npm run build:production`, and, with the local server
running, `npm run verify:browser`.

The API suite checks access, validation, origins, methods, totals, additive grouping,
North-East coverage and selection scoping. It adds a new state/project in an isolated
test database to confirm new data appears without source edits. Unit tests cover empty
data, group health, deterministic sorting and contextual answer sources. Browser checks
cover the three sections, drilldowns, North-East tabs, contextual answers, refresh,
desktop fit, mobile overflow and the existing Home/authentication flows.

Initial and final Country captures are saved under `docs/screenshots/`. No deployment
is performed by these checks.
