import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  sqliteView,
  text,
} from "drizzle-orm/sqlite-core";

export const roadDatasetMetadata = sqliteTable(
  "road_dataset_metadata",
  {
    datasetId: text("dataset_id").primaryKey(),
    reportingDate: text("reporting_date").notNull(),
    previousReportingDate: text("previous_reporting_date").notNull(),
    isFictional: integer("is_fictional").notNull(),
    currency: text("currency").notNull(),
    moneyUnit: text("money_unit").notNull(),
    description: text("description").notNull(),
  },
  (table) => [check("road_dataset_metadata_fictional_chk", sql`${table.isFictional} = 1`)]
);

export const roadStates = sqliteTable(
  "road_states",
  {
    stateCode: text("state_code").primaryKey(),
    stateName: text("state_name").notNull().unique(),
    region: text("region").notNull(),
    isNorthEast: integer("is_north_east").notNull(),
  },
  (table) => [check("road_states_ne_chk", sql`${table.isNorthEast} IN (0, 1)`)]
);

export const roadSchemes = sqliteTable("road_schemes", {
  schemeId: text("scheme_id").primaryKey(),
  schemeName: text("scheme_name").notNull().unique(),
});

export const roadPrograms = sqliteTable(
  "road_programs",
  {
    programId: text("program_id").primaryKey(),
    schemeId: text("scheme_id")
      .notNull()
      .references(() => roadSchemes.schemeId),
    programName: text("program_name").notNull().unique(),
    category: text("category").notNull(),
  },
  (table) => [
    check(
      "road_programs_category_chk",
      sql`${table.category} IN ('National Corridor', 'Border', 'World Bank', 'Other')`
    ),
  ]
);

export const roadManagers = sqliteTable("road_managers", {
  managerCode: text("manager_code").primaryKey(),
  officeName: text("office_name").notNull(),
  region: text("region").notNull(),
});

export const roadProjects = sqliteTable(
  "road_projects",
  {
    projectId: text("project_id").primaryKey(),
    projectName: text("project_name").notNull(),
    programId: text("program_id")
      .notNull()
      .references(() => roadPrograms.programId),
    stateCode: text("state_code")
      .notNull()
      .references(() => roadStates.stateCode),
    managerCode: text("manager_code")
      .notNull()
      .references(() => roadManagers.managerCode),
    lengthKm: real("length_km").notNull(),
    budgetCr: real("budget_cr").notNull(),
    contractor: text("contractor").notNull(),
    startDate: text("start_date").notNull(),
    targetCompletion: text("target_completion").notNull(),
    completedOn: text("completed_on"),
  },
  (table) => [
    index("road_project_state_idx").on(table.stateCode),
    index("road_project_program_idx").on(table.programId),
    index("road_project_manager_idx").on(table.managerCode),
    check("road_projects_length_chk", sql`${table.lengthKm} > 0`),
    check("road_projects_budget_chk", sql`${table.budgetCr} > 0`),
    check(
      "road_projects_target_date_chk",
      sql`${table.targetCompletion} >= ${table.startDate}`
    ),
    check(
      "road_projects_completed_date_chk",
      sql`${table.completedOn} IS NULL OR ${table.completedOn} >= ${table.startDate}`
    ),
  ]
);

export const roadProjectSnapshots = sqliteTable(
  "road_project_snapshots",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => roadProjects.projectId),
    reportingDate: text("reporting_date").notNull(),
    reportVersion: integer('report_version').notNull().default(0),
    reportedCompletedOn: text('reported_completed_on'),

    plannedProgressPct: real("planned_progress_pct").notNull(),
    actualProgressPct: real("actual_progress_pct").notNull(),
    actualSpendCr: real("actual_spend_cr").notNull(),
    forecastFinalCostCr: real("forecast_final_cost_cr").notNull(),
    blockerSeverity: text("blocker_severity").notNull(),
    safetyHold: integer("safety_hold").notNull(),
    keyIssue: text("key_issue").notNull(),
    recommendedAction: text("recommended_action"),
    actionOwner: text("action_owner"),
    actionDueDate: text("action_due_date"),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.reportingDate] }),
    index("road_snapshot_date_idx").on(table.reportingDate),
    check(
      "road_snapshots_planned_pct_chk",
      sql`${table.plannedProgressPct} BETWEEN 0 AND 100`
    ),
    check(
      "road_snapshots_actual_pct_chk",
      sql`${table.actualProgressPct} BETWEEN 0 AND 100`
    ),
    check("road_snapshots_spend_chk", sql`${table.actualSpendCr} >= 0`),
    check(
      "road_snapshots_forecast_chk",
      sql`${table.forecastFinalCostCr} >= ${table.actualSpendCr}`
    ),
    check(
      "road_snapshots_blocker_chk",
      sql`${table.blockerSeverity} IN ('None', 'Medium', 'High', 'Critical')`
    ),
    check("road_snapshots_safety_hold_chk", sql`${table.safetyHold} IN (0, 1)`),
  ]
);

export const roadProjectEvents = sqliteTable("road_project_events", {
  eventId: text("event_id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => roadProjects.projectId),
  eventDate: text("event_date").notNull(),
  eventType: text("event_type").notNull(),
  previousHealth: text("previous_health"),
  currentHealth: text("current_health"),
  summary: text("summary").notNull(),
});

export const roadDirectives = sqliteTable(
  "road_directives",
  {
    directiveId: text("directive_id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => roadProjects.projectId),
    title: text("title").notNull(),
    ownerOffice: text("owner_office").notNull(),
    issuedOn: text("issued_on").notNull(),
    dueDate: text("due_date").notNull(),
    status: text("status").notNull(),
    closedOn: text("closed_on"),
    priority: text("priority").notNull(),
  },
  (table) => [
    check(
      "road_directives_status_chk",
      sql`${table.status} IN ('Open', 'In Progress', 'Closed')`
    ),
    check("road_directives_priority_chk", sql`${table.priority} IN ('High', 'Medium')`),
    check("road_directives_due_date_chk", sql`${table.dueDate} >= ${table.issuedOn}`),
    check(
      "road_directives_closed_chk",
      sql`(${table.status} = 'Closed' AND ${table.closedOn} IS NOT NULL) OR (${table.status} <> 'Closed' AND ${table.closedOn} IS NULL)`
    ),
  ]
);

export const roadMeetings = sqliteTable(
  "road_meetings",
  {
    meetingId: text("meeting_id").primaryKey(),
    title: text("title").notNull(),
    scheduledAt: text("scheduled_at").notNull(),
    status: text("status").notNull(),
    chairRole: text("chair_role").notNull(),
    agenda: text("agenda").notNull(),
  },
  (table) => [
    check(
      "road_meetings_status_chk",
      sql`${table.status} IN ('Scheduled', 'Completed', 'Cancelled')`
    ),
  ]
);

export const roadMeetingProjects = sqliteTable(
  "road_meeting_projects",
  {
    meetingId: text("meeting_id")
      .notNull()
      .references(() => roadMeetings.meetingId),
    projectId: text("project_id")
      .notNull()
      .references(() => roadProjects.projectId),
  },
  (table) => [primaryKey({ columns: [table.meetingId, table.projectId] })]
);

const snapshotMetricColumns = {
  projectId: text("project_id").notNull(),
  projectName: text("project_name").notNull(),
  programId: text("program_id").notNull(),
  stateCode: text("state_code").notNull(),
  managerCode: text("manager_code").notNull(),
  lengthKm: real("length_km").notNull(),
  budgetCr: real("budget_cr").notNull(),
  contractor: text("contractor").notNull(),
  startDate: text("start_date").notNull(),
  targetCompletion: text("target_completion").notNull(),
  completedOn: text("completed_on"),
  stateName: text("state_name").notNull(),
  region: text("region").notNull(),
  isNorthEast: integer("is_north_east").notNull(),
  programName: text("program_name").notNull(),
  category: text("category").notNull(),
  schemeId: text("scheme_id").notNull(),
  schemeName: text("scheme_name").notNull(),
  reportingDate: text("reporting_date").notNull(),
  plannedProgressPct: real("planned_progress_pct").notNull(),
  actualProgressPct: real("actual_progress_pct").notNull(),
  actualSpendCr: real("actual_spend_cr").notNull(),
  forecastFinalCostCr: real("forecast_final_cost_cr").notNull(),
  blockerSeverity: text("blocker_severity").notNull(),
  safetyHold: integer("safety_hold").notNull(),
  keyIssue: text("key_issue").notNull(),
  recommendedAction: text("recommended_action"),
  actionOwner: text("action_owner"),
  actionDueDate: text("action_due_date"),
  progressGapPp: real("progress_gap_pp").notNull(),
  forecastVarianceCr: real("forecast_variance_cr").notNull(),
  forecastVariancePct: real("forecast_variance_pct").notNull(),
  deliveryStatus: text("delivery_status").notNull(),
  overdueDays: integer("overdue_days").notNull(),
  health: text("health").notNull(),
  healthReasons: text("health_reasons").notNull(),
  attentionScore: integer("attention_score").notNull(),
};

export const roadSnapshotMetrics = sqliteView(
  "road_snapshot_metrics",
  snapshotMetricColumns
).existing();

export const roadCurrentProjects = sqliteView("road_current_projects", {
  ...snapshotMetricColumns,
  needsAttention: integer("needs_attention").notNull(),
}).existing();
