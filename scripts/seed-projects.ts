import { projectReportHistory } from '../src/server/db/project-management-schema';
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sql } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";
import { createDb, type AppDatabase } from "../src/server/db";
import {
  roadDatasetMetadata,
  roadDirectives,
  roadManagers,
  roadMeetingProjects,
  roadMeetings,
  roadPrograms,
  roadProjectEvents,
  roadProjects,
  roadProjectSnapshots,
  roadSchemes,
  roadStates,
} from "../src/server/db/road-schema";

interface DatasetFile {
  tables: {
    road_dataset_metadata: Array<{
      dataset_id: string;
      reporting_date: string;
      previous_reporting_date: string;
      is_fictional: number;
      currency: string;
      money_unit: string;
      description: string;
    }>;
    road_states: Array<{
      state_code: string;
      state_name: string;
      region: string;
      is_north_east: number;
    }>;
    road_schemes: Array<{
      scheme_id: string;
      scheme_name: string;
    }>;
    road_programs: Array<{
      program_id: string;
      scheme_id: string;
      program_name: string;
      category: string;
    }>;
    road_managers: Array<{
      manager_code: string;
      office_name: string;
      region: string;
    }>;
    road_projects: Array<{
      project_id: string;
      project_name: string;
      program_id: string;
      state_code: string;
      manager_code: string;
      length_km: number;
      budget_cr: number;
      contractor: string;
      start_date: string;
      target_completion: string;
      completed_on: string | null;
    }>;
    road_project_snapshots: Array<{
      project_id: string;
      reporting_date: string;
      planned_progress_pct: number;
      actual_progress_pct: number;
      actual_spend_cr: number;
      forecast_final_cost_cr: number;
      blocker_severity: string;
      safety_hold: number;
      key_issue: string;
      recommended_action: string | null;
      action_owner: string | null;
      action_due_date: string | null;
    }>;
    road_project_events: Array<{
      event_id: string;
      project_id: string;
      event_date: string;
      event_type: string;
      previous_health: string | null;
      current_health: string | null;
      summary: string;
    }>;
    road_directives: Array<{
      directive_id: string;
      project_id: string;
      title: string;
      owner_office: string;
      issued_on: string;
      due_date: string;
      status: string;
      closed_on: string | null;
      priority: string;
    }>;
    road_meetings: Array<{
      meeting_id: string;
      title: string;
      scheduled_at: string;
      status: string;
      chair_role: string;
      agenda: string;
    }>;
    road_meeting_projects: Array<{
      meeting_id: string;
      project_id: string;
    }>;
  };
}

function loadDataset(): DatasetFile {
  const datasetPath = path.resolve(
    process.cwd(),
    "data",
    "sample-road-projects",
    "dataset.json"
  );
  const raw = fs.readFileSync(datasetPath, "utf8");
  return JSON.parse(raw) as DatasetFile;
}

async function runBatch(
  db: AppDatabase,
  queries: Array<Parameters<AppDatabase["batch"]>[0][number]>
) {
  if (queries.length === 0) return;
  const [first, ...rest] = queries;
  await db.batch([first, ...rest]);
}

export async function seedProjectsIntoDb(db: AppDatabase) {
  const existingUpdates = await db.select({ id: projectReportHistory.id }).from(projectReportHistory).limit(1);
  if (existingUpdates.length) throw new Error('PM reports already exist. Sample reseeding is disabled to preserve submitted reports and their history.');
  const dataset = loadDataset();
  const t = dataset.tables;

  // Stage 1: Independent lookup tables
  await runBatch(db, [
    ...t.road_dataset_metadata.map((row) =>
      db
        .insert(roadDatasetMetadata)
        .values({
          datasetId: row.dataset_id,
          reportingDate: row.reporting_date,
          previousReportingDate: row.previous_reporting_date,
          isFictional: row.is_fictional,
          currency: row.currency,
          moneyUnit: row.money_unit,
          description: row.description,
        })
        .onConflictDoUpdate({
          target: roadDatasetMetadata.datasetId,
          set: {
            reportingDate: sql`excluded.reporting_date`,
            previousReportingDate: sql`excluded.previous_reporting_date`,
            isFictional: sql`excluded.is_fictional`,
            currency: sql`excluded.currency`,
            moneyUnit: sql`excluded.money_unit`,
            description: sql`excluded.description`,
          },
        })
    ),
    ...t.road_states.map((row) =>
      db
        .insert(roadStates)
        .values({
          stateCode: row.state_code,
          stateName: row.state_name,
          region: row.region,
          isNorthEast: row.is_north_east,
        })
        .onConflictDoUpdate({
          target: roadStates.stateCode,
          set: {
            stateName: sql`excluded.state_name`,
            region: sql`excluded.region`,
            isNorthEast: sql`excluded.is_north_east`,
          },
        })
    ),
    ...t.road_schemes.map((row) =>
      db
        .insert(roadSchemes)
        .values({
          schemeId: row.scheme_id,
          schemeName: row.scheme_name,
        })
        .onConflictDoUpdate({
          target: roadSchemes.schemeId,
          set: {
            schemeName: sql`excluded.scheme_name`,
          },
        })
    ),
    ...t.road_managers.map((row) =>
      db
        .insert(roadManagers)
        .values({
          managerCode: row.manager_code,
          officeName: row.office_name,
          region: row.region,
        })
        .onConflictDoUpdate({
          target: roadManagers.managerCode,
          set: {
            officeName: sql`excluded.office_name`,
            region: sql`excluded.region`,
          },
        })
    ),
    ...t.road_meetings.map((row) =>
      db
        .insert(roadMeetings)
        .values({
          meetingId: row.meeting_id,
          title: row.title,
          scheduledAt: row.scheduled_at,
          status: row.status,
          chairRole: row.chair_role,
          agenda: row.agenda,
        })
        .onConflictDoUpdate({
          target: roadMeetings.meetingId,
          set: {
            title: sql`excluded.title`,
            scheduledAt: sql`excluded.scheduled_at`,
            status: sql`excluded.status`,
            chairRole: sql`excluded.chair_role`,
            agenda: sql`excluded.agenda`,
          },
        })
    ),
  ]);

  // Stage 2: Programs (depends on schemes)
  await runBatch(
    db,
    t.road_programs.map((row) =>
      db
        .insert(roadPrograms)
        .values({
          programId: row.program_id,
          schemeId: row.scheme_id,
          programName: row.program_name,
          category: row.category,
        })
        .onConflictDoUpdate({
          target: roadPrograms.programId,
          set: {
            schemeId: sql`excluded.scheme_id`,
            programName: sql`excluded.program_name`,
            category: sql`excluded.category`,
          },
        })
    )
  );

  // Stage 3: Projects (depends on programs, states, managers)
  await runBatch(
    db,
    t.road_projects.map((row) =>
      db
        .insert(roadProjects)
        .values({
          projectId: row.project_id,
          projectName: row.project_name,
          programId: row.program_id,
          stateCode: row.state_code,
          managerCode: row.manager_code,
          lengthKm: row.length_km,
          budgetCr: row.budget_cr,
          contractor: row.contractor,
          startDate: row.start_date,
          targetCompletion: row.target_completion,
          completedOn: row.completed_on,
        })
        .onConflictDoUpdate({
          target: roadProjects.projectId,
          set: {
            projectName: sql`excluded.project_name`,
            programId: sql`excluded.program_id`,
            stateCode: sql`excluded.state_code`,
            managerCode: sql`excluded.manager_code`,
            lengthKm: sql`excluded.length_km`,
            budgetCr: sql`excluded.budget_cr`,
            contractor: sql`excluded.contractor`,
            startDate: sql`excluded.start_date`,
            targetCompletion: sql`excluded.target_completion`,
            completedOn: sql`excluded.completed_on`,
          },
        })
    )
  );

  // Stage 4: Snapshots, events, directives, and meeting-project links (depend on projects)
  await runBatch(db, [
    ...t.road_project_snapshots.map((row) =>
      db
        .insert(roadProjectSnapshots)
        .values({
          projectId: row.project_id,
          reportingDate: row.reporting_date,
          plannedProgressPct: row.planned_progress_pct,
          actualProgressPct: row.actual_progress_pct,
          actualSpendCr: row.actual_spend_cr,
          forecastFinalCostCr: row.forecast_final_cost_cr,
          blockerSeverity: row.blocker_severity,
          safetyHold: row.safety_hold,
          keyIssue: row.key_issue,
          recommendedAction: row.recommended_action,
          actionOwner: row.action_owner,
          actionDueDate: row.action_due_date,
        })
        .onConflictDoUpdate({
          target: [roadProjectSnapshots.projectId, roadProjectSnapshots.reportingDate],
          set: {
            plannedProgressPct: sql`excluded.planned_progress_pct`,
            actualProgressPct: sql`excluded.actual_progress_pct`,
            actualSpendCr: sql`excluded.actual_spend_cr`,
            forecastFinalCostCr: sql`excluded.forecast_final_cost_cr`,
            blockerSeverity: sql`excluded.blocker_severity`,
            safetyHold: sql`excluded.safety_hold`,
            keyIssue: sql`excluded.key_issue`,
            recommendedAction: sql`excluded.recommended_action`,
            actionOwner: sql`excluded.action_owner`,
            actionDueDate: sql`excluded.action_due_date`,
          },
        })
    ),
    ...t.road_project_events.map((row) =>
      db
        .insert(roadProjectEvents)
        .values({
          eventId: row.event_id,
          projectId: row.project_id,
          eventDate: row.event_date,
          eventType: row.event_type,
          previousHealth: row.previous_health,
          currentHealth: row.current_health,
          summary: row.summary,
        })
        .onConflictDoUpdate({
          target: roadProjectEvents.eventId,
          set: {
            projectId: sql`excluded.project_id`,
            eventDate: sql`excluded.event_date`,
            eventType: sql`excluded.event_type`,
            previousHealth: sql`excluded.previous_health`,
            currentHealth: sql`excluded.current_health`,
            summary: sql`excluded.summary`,
          },
        })
    ),
    ...t.road_directives.map((row) =>
      db
        .insert(roadDirectives)
        .values({
          directiveId: row.directive_id,
          projectId: row.project_id,
          title: row.title,
          ownerOffice: row.owner_office,
          issuedOn: row.issued_on,
          dueDate: row.due_date,
          status: row.status,
          closedOn: row.closed_on,
          priority: row.priority,
        })
        .onConflictDoUpdate({
          target: roadDirectives.directiveId,
          set: {
            projectId: sql`excluded.project_id`,
            title: sql`excluded.title`,
            ownerOffice: sql`excluded.owner_office`,
            issuedOn: sql`excluded.issued_on`,
            dueDate: sql`excluded.due_date`,
            status: sql`excluded.status`,
            closedOn: sql`excluded.closed_on`,
            priority: sql`excluded.priority`,
          },
        })
    ),
    ...t.road_meeting_projects.map((row) =>
      db
        .insert(roadMeetingProjects)
        .values({
          meetingId: row.meeting_id,
          projectId: row.project_id,
        })
        .onConflictDoNothing({
          target: [roadMeetingProjects.meetingId, roadMeetingProjects.projectId],
        })
    ),
  ]);

  return {
    projects: t.road_projects.length,
    states: t.road_states.length,
    snapshots: t.road_project_snapshots.length,
    directives: t.road_directives.length,
    meetings: t.road_meetings.length,
  };
}

async function seedProjectsLocal() {
  process.env.XDG_CONFIG_HOME ??= path.resolve(process.cwd(), ".wrangler", "xdg");
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    persist: true,
  });

  try {
    const db = createDb(proxy.env.DB);
    const counts = await seedProjectsIntoDb(db);
    console.log(
      `Seeded sample road-project dataset: ${counts.projects} projects, ${counts.states} states, ${counts.snapshots} snapshots, ${counts.directives} directives, ${counts.meetings} meetings.`
    );
  } finally {
    await proxy.dispose();
  }
}

const isEntrypoint =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  seedProjectsLocal().catch((error) => {
    console.error(
      "Project dataset seeding failed:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  });
}
