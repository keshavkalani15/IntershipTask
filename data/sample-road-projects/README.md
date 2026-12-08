# Fictional road and highway project dataset

This is synthetic interview-assignment data, not a government dataset. Project names,
contractors, costs, program groupings and scheme/funding associations are invented.
Real scheme names are used only because the assignment gives them as examples.
The ten program names are fictional reporting bundles, not official programs.

## Coverage and reporting period

- Fixed reporting date: **2026-12-08**, compared with **2026-12-01**.
- 40 projects, 16 states, 5 North-East states, 10 programs and 5 schemes.
- Six reporting regions, including an explicit Central region. These are demo groupings.
- 80 snapshots, 9 project events, 8 directives and 4 meetings.
- Current health: 20 On Track, 10 To Watch, 10 At Risk.
- Since the previous cut-off: 3 moved to At Risk, 2 improved to On Track, 4 completed.
- 2 unfinished projects are past their target date; 1 has already spent over its budget.
- Money is INR crore; length is kilometres; progress is 0 to 100 percent.
- National budget: INR 26,220.00 crore; actual spend: INR 18,124.09 crore.

## Files and source of truth

- `dataset.json`: canonical table-shaped records for import or seed tooling.
- `schema.sql`: standalone D1/SQLite reference tables, indexes and calculation views.
- `seed.sql`: repeatable UPSERTs; no DROP, DELETE or changes to login accounts.
- `dashboard-projects.json`: convenient flattened current project records for design previews.
- `summary.json`: independently calculated expected dashboard values for verification.

The flattened JSON and summary are reference outputs, not separate editable data sources.
The working dashboard should query D1 and recalculate its cards and charts. Editing one
JSON file does not automatically edit the live database. Sample snapshots remain dated;
do not label them as live government information.

## Health rule (evaluate in this order)

At Risk if any condition holds:
1. Actual spend exceeds the approved budget.
2. Forecast final cost is more than 110% of the approved budget.
3. Planned progress minus actual progress is more than 15 percentage points.
4. The target date is before the snapshot reporting date and actual progress is below 100%.
5. A critical blocker or explicit safety hold is recorded.

Otherwise To Watch if the progress gap is at least 5 percentage points, forecast final
cost exceeds budget, or blocker severity is High. Otherwise On Track.
Exactly 15 percentage points or exactly 10% forecast overrun are To Watch unless
another At Risk condition applies. Health is calculated in `road_snapshot_metrics`,
not manually authored as a separate status. Completed and financial health are distinct.

## Rollups and comparisons

- Sum budgets, actual spend and forecast costs across distinct projects.
- Aggregate progress by length: SUM(length * progress) / SUM(length).
- The length-weighted measure is a demo physical-coverage measure. It gives long road
  packages more weight than short bridges; do not present it as economic value earned.
- Scheme, program and region views use the same calculation as the national view.
- Each project belongs to exactly one program, one scheme and one category so totals
  are additive. A category overview overlaps a scheme overview; do not add those
  independent breakdowns together.
- Low actual spend alone does not mean a project is efficient or on budget at completion.
  Compare progress and forecast final cost as well. Forecast variance is not actual overrun.
- For a program health badge: At Risk if any project is At Risk; otherwise To Watch
  if any project is To Watch; otherwise On Track. Preserve the individual health counts.
- Rank the top 10 programs by At Risk count, then approved budget, then name. All ten
  demo programs appear. All five schemes appear in the top-five scheme section.

## Today's attention

The view exposes an explainable score: explicit safety hold +250; overdue unfinished target +100; actual budget
overrun +80; forecast overrun above 10% +60; progress gap above 15 points +50;
critical blocker +40; gap between 5 and 15 points +15; high severity +10.
Flags are additive. Rank At Risk projects by score descending, overdue days descending,
progress gap descending, project ID ascending. Display the top 3 to 5 and always show
the reason, recommended action, responsible office and action due date.
This is a demo prioritisation policy, not an official government severity standard.

## Home modules and AI

`summary.json.module_tiles` gives example tile labels and expected numbers. Meetings
and Directives has a real count from the supporting directive rows. “Since last visit”
compares the two reporting snapshots, assuming a demo last visit of 2026-12-01.
The completed meeting may predate the latest snapshot; meeting status is not project health.
Closed directives do not imply all underlying project risks have been resolved.
AI mock answers can use the derived facts and action descriptions. AI must not invent
missing approvals, forecasts, project updates or claims that money is saved.

## Future Project Manager mapping

`manager_code` is a fictional ownership tag for a regional delivery office. There are
no passwords, login emails or copies of auth user records here. To connect a real
test PM, map their existing database user ID to one manager code in a server-owned
assignment table. Do not guess the user ID from a name or trust a client-supplied
manager code. Backend project queries must enforce that binding. The Secretary can
query all projects. This package does not change the users you already renamed.

## D1 integration handoff

No database was changed while preparing these files. In the existing Drizzle project,
add equivalent project tables to the modular Drizzle schema, generate the next
migration, include the calculation views, apply locally, and then load `seed.sql`.
Use the JSON records instead if the seed script uses the ORM.
Keep one source of schema ownership: do not apply both the standalone CREATE TABLE
reference and a generated migration to create the same tables twice.
Avoid editing the existing auth migration or replacing the account provisioning script.
Project seeds should get a separate command such as `seed:projects:local`.

For an isolated D1/SQLite prototype without Drizzle migrations, run `schema.sql` and
then `seed.sql`. Both files contain only `road_` objects. Repeat seeds update known
IDs; they intentionally do not delete projects added during a live interview.

## Useful queries

```sql
SELECT * FROM road_current_projects;

SELECT project_id, project_name, health_reasons, recommended_action, action_owner
FROM road_current_projects WHERE health = 'At Risk'
ORDER BY attention_score DESC, overdue_days DESC, progress_gap_pp DESC, project_id ASC
LIMIT 5;

SELECT * FROM road_current_projects WHERE state_code = 'RJ';
SELECT * FROM road_current_projects WHERE is_north_east = 1;
SELECT * FROM road_project_events ORDER BY event_date DESC, event_id;
```

## Validation performed

Checked project/state/program coverage, every foreign key, value ranges, monotonic
progress/spending across the two snapshots, completion dates, health distribution,
three new risks, two recoveries, and matching state/program/national totals.
Loaded the exported schema and seed into a fresh SQLite database twice to verify
repeatable imports without duplicated projects. D1 execution is still to be verified
when the package is integrated; SQLite validation is not a deployed Cloudflare test.
