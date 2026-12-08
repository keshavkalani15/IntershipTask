# Secretary Home: implementation and change guide

The Secretary lands on `/secretary`. The Home page is backed by local/remote D1
through Hono. The Project Manager uses the shared workspace with assigned-project data.
`/secretary/country` opens the full national dashboard. Other module links open
full portfolio pages with contextual detail panels.

## Change ownership

| Change | Location |
| --- | --- |
| Product name and shared copy | `src/client/config/branding.ts` |
| Menu/module titles, order and icons | `src/client/config/navigation.ts` |
| Colours, spacing, typography and health palette | `src/client/styles/tokens.css` |
| Shared header/sidebar layout | `src/client/components/app-shell/` |
| Home layout and sections | `src/client/features/secretary-home/` |
| Demo question labels and supported text matching | `src/client/features/assistant/questions.ts` |
| Answer UI | `src/client/features/assistant/AssistantAnswer.tsx` |
| Demo answer provider | `src/server/modules/secretary-home/service.ts` (`demoAssistant`) |
| Read-only project brief | `src/client/features/project-brief/` |
| API payload contracts | `src/shared/contracts/dashboard.ts` |
| Fetch lifecycle, cancellation, retry | `src/client/lib/useApiResource.ts` |
| Date and currency display | `src/client/lib/formatters.ts` |
| D1 queries and snapshot context | `src/server/modules/reporting/repository.ts` |
| Shared aggregates/comparisons | `src/server/modules/reporting/service.ts` |
| API access and parameter validation | `src/server/modules/secretary-home/routes.ts` |

CSS Modules scope all new feature/layout styles. Global CSS retains the existing
login and primitive styles; it is not used as a dumping ground for Home styling.
The app shell accepts data and callbacks and performs no database requests.
WorkspaceLayout owns the Home resource, navigation panels and logout interaction.
One Home request supplies its sections; detail/assistant previews load on demand.

## Endpoints

All endpoints below require a valid session AND a stored `secretary` role:

- `GET /api/secretary/home`
- `GET /api/secretary/projects/PRJ-027`
- `GET /api/secretary/modules/:moduleId` (country/programs/regions/projects/finance/meetings)
- `GET /api/secretary/assistant/:intent` (priorities/rajasthan/costs/briefing)

These are read-only APIs. Mutation methods are rejected; unexpected query
parameters, invalid IDs and unknown intents are rejected. Unknown projects return
404. Cross-site or unexpected-origin browser requests are rejected. Responses
inherit no-store caching and security headers; database errors return generic
messages. Reporting responses contain explicitly mapped portfolio fields and no
auth records or secrets. An expired API session returns the frontend to login.

## Calculation boundaries

Health, health reasons and attention scoring come from the existing SQL views.
Changing those rules requires a new migration replacing the views and relevant
verification fixtures; do not duplicate those conditions in React.
Shared reporting code aggregates the rows from those views. Future Country at a
Glance endpoints should reuse these reporting queries/services.

All dates use the dataset metadata (8 Dec 2026 versus 1 Dec 2026 for the demo).
The Home comparison is a reporting-period comparison, not an invented per-user
visit history. Notices are recent project events, not a fabricated unread inbox.
Forecast variance is labelled separately from an actual spending overrun.

The assistant is deterministic and explicitly labelled as a demo. It accepts only
four supported answer types and uses D1 facts. It runs no SQL supplied by a user,
calls no external AI and performs no approvals or project updates. The provider
function and shared answer contract are the seam for a future real AI service.

## Verification

Run `npm run typecheck`, `npm test`, `npm run build:production` and, with the local
dev server running and local account secrets configured, `npm run verify:browser`.
The new API suite uses its own `.wrangler/test-secretary-home-state` database.
It checks each endpoint's unauthenticated, wrong-role and valid-role behaviour,
origin restrictions, method/query/ID validation, safe failures, expected totals,
all module/answer types and that changing a D1 project changes the response.

Browser checks preserve login/logout tests and exercise Home, details, assistant,
module previews, Escape dismissal, navigation, responsive overflow and session
persistence. First-draft and final Home captures live under `docs/screenshots/`.
No deployment or modifications to login credentials are required for this feature.
