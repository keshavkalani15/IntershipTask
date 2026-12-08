CREATE TABLE `road_dataset_metadata` (
	`dataset_id` text PRIMARY KEY NOT NULL,
	`reporting_date` text NOT NULL,
	`previous_reporting_date` text NOT NULL,
	`is_fictional` integer NOT NULL,
	`currency` text NOT NULL,
	`money_unit` text NOT NULL,
	`description` text NOT NULL,
	CONSTRAINT "road_dataset_metadata_fictional_chk" CHECK("road_dataset_metadata"."is_fictional" = 1)
);
--> statement-breakpoint
CREATE TABLE `road_directives` (
	`directive_id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`owner_office` text NOT NULL,
	`issued_on` text NOT NULL,
	`due_date` text NOT NULL,
	`status` text NOT NULL,
	`closed_on` text,
	`priority` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `road_projects`(`project_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "road_directives_status_chk" CHECK("road_directives"."status" IN ('Open', 'In Progress', 'Closed')),
	CONSTRAINT "road_directives_priority_chk" CHECK("road_directives"."priority" IN ('High', 'Medium')),
	CONSTRAINT "road_directives_due_date_chk" CHECK("road_directives"."due_date" >= "road_directives"."issued_on"),
	CONSTRAINT "road_directives_closed_chk" CHECK(("road_directives"."status" = 'Closed' AND "road_directives"."closed_on" IS NOT NULL) OR ("road_directives"."status" <> 'Closed' AND "road_directives"."closed_on" IS NULL))
);
--> statement-breakpoint
CREATE TABLE `road_managers` (
	`manager_code` text PRIMARY KEY NOT NULL,
	`office_name` text NOT NULL,
	`region` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `road_meeting_projects` (
	`meeting_id` text NOT NULL,
	`project_id` text NOT NULL,
	PRIMARY KEY(`meeting_id`, `project_id`),
	FOREIGN KEY (`meeting_id`) REFERENCES `road_meetings`(`meeting_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`) REFERENCES `road_projects`(`project_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `road_meetings` (
	`meeting_id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`scheduled_at` text NOT NULL,
	`status` text NOT NULL,
	`chair_role` text NOT NULL,
	`agenda` text NOT NULL,
	CONSTRAINT "road_meetings_status_chk" CHECK("road_meetings"."status" IN ('Scheduled', 'Completed', 'Cancelled'))
);
--> statement-breakpoint
CREATE TABLE `road_programs` (
	`program_id` text PRIMARY KEY NOT NULL,
	`scheme_id` text NOT NULL,
	`program_name` text NOT NULL,
	`category` text NOT NULL,
	FOREIGN KEY (`scheme_id`) REFERENCES `road_schemes`(`scheme_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "road_programs_category_chk" CHECK("road_programs"."category" IN ('National Corridor', 'Border', 'World Bank', 'Other'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `road_programs_program_name_unique` ON `road_programs` (`program_name`);--> statement-breakpoint
CREATE TABLE `road_project_events` (
	`event_id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`event_date` text NOT NULL,
	`event_type` text NOT NULL,
	`previous_health` text,
	`current_health` text,
	`summary` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `road_projects`(`project_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `road_project_snapshots` (
	`project_id` text NOT NULL,
	`reporting_date` text NOT NULL,
	`planned_progress_pct` real NOT NULL,
	`actual_progress_pct` real NOT NULL,
	`actual_spend_cr` real NOT NULL,
	`forecast_final_cost_cr` real NOT NULL,
	`blocker_severity` text NOT NULL,
	`safety_hold` integer NOT NULL,
	`key_issue` text NOT NULL,
	`recommended_action` text,
	`action_owner` text,
	`action_due_date` text,
	PRIMARY KEY(`project_id`, `reporting_date`),
	FOREIGN KEY (`project_id`) REFERENCES `road_projects`(`project_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "road_snapshots_planned_pct_chk" CHECK("road_project_snapshots"."planned_progress_pct" BETWEEN 0 AND 100),
	CONSTRAINT "road_snapshots_actual_pct_chk" CHECK("road_project_snapshots"."actual_progress_pct" BETWEEN 0 AND 100),
	CONSTRAINT "road_snapshots_spend_chk" CHECK("road_project_snapshots"."actual_spend_cr" >= 0),
	CONSTRAINT "road_snapshots_forecast_chk" CHECK("road_project_snapshots"."forecast_final_cost_cr" >= "road_project_snapshots"."actual_spend_cr"),
	CONSTRAINT "road_snapshots_blocker_chk" CHECK("road_project_snapshots"."blocker_severity" IN ('None', 'Medium', 'High', 'Critical')),
	CONSTRAINT "road_snapshots_safety_hold_chk" CHECK("road_project_snapshots"."safety_hold" IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX `road_snapshot_date_idx` ON `road_project_snapshots` (`reporting_date`);--> statement-breakpoint
CREATE TABLE `road_projects` (
	`project_id` text PRIMARY KEY NOT NULL,
	`project_name` text NOT NULL,
	`program_id` text NOT NULL,
	`state_code` text NOT NULL,
	`manager_code` text NOT NULL,
	`length_km` real NOT NULL,
	`budget_cr` real NOT NULL,
	`contractor` text NOT NULL,
	`start_date` text NOT NULL,
	`target_completion` text NOT NULL,
	`completed_on` text,
	FOREIGN KEY (`program_id`) REFERENCES `road_programs`(`program_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`state_code`) REFERENCES `road_states`(`state_code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`manager_code`) REFERENCES `road_managers`(`manager_code`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "road_projects_length_chk" CHECK("road_projects"."length_km" > 0),
	CONSTRAINT "road_projects_budget_chk" CHECK("road_projects"."budget_cr" > 0),
	CONSTRAINT "road_projects_target_date_chk" CHECK("road_projects"."target_completion" >= "road_projects"."start_date"),
	CONSTRAINT "road_projects_completed_date_chk" CHECK("road_projects"."completed_on" IS NULL OR "road_projects"."completed_on" >= "road_projects"."start_date")
);
--> statement-breakpoint
CREATE INDEX `road_project_state_idx` ON `road_projects` (`state_code`);--> statement-breakpoint
CREATE INDEX `road_project_program_idx` ON `road_projects` (`program_id`);--> statement-breakpoint
CREATE INDEX `road_project_manager_idx` ON `road_projects` (`manager_code`);--> statement-breakpoint
CREATE TABLE `road_schemes` (
	`scheme_id` text PRIMARY KEY NOT NULL,
	`scheme_name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `road_schemes_scheme_name_unique` ON `road_schemes` (`scheme_name`);--> statement-breakpoint
CREATE TABLE `road_states` (
	`state_code` text PRIMARY KEY NOT NULL,
	`state_name` text NOT NULL,
	`region` text NOT NULL,
	`is_north_east` integer NOT NULL,
	CONSTRAINT "road_states_ne_chk" CHECK("road_states"."is_north_east" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `road_states_state_name_unique` ON `road_states` (`state_name`);--> statement-breakpoint
CREATE VIEW IF NOT EXISTS `road_snapshot_metrics` AS
SELECT p.*, st.state_name, st.region, st.is_north_east,
 pg.program_name, pg.category, sc.scheme_id, sc.scheme_name,
 s.reporting_date, s.planned_progress_pct, s.actual_progress_pct, s.actual_spend_cr,
 s.forecast_final_cost_cr, s.blocker_severity, s.safety_hold, s.key_issue, s.recommended_action,
 s.action_owner, s.action_due_date,
 ROUND(s.planned_progress_pct-s.actual_progress_pct,2) AS progress_gap_pp,
 ROUND(s.forecast_final_cost_cr-p.budget_cr,2) AS forecast_variance_cr,
 ROUND((s.forecast_final_cost_cr/p.budget_cr-1)*100,2) AS forecast_variance_pct,
 CASE WHEN s.actual_progress_pct=100 THEN 'Completed' ELSE 'Under construction' END AS delivery_status,
 CASE WHEN s.actual_progress_pct<100 AND p.target_completion<s.reporting_date
  THEN CAST(julianday(s.reporting_date)-julianday(p.target_completion) AS INTEGER) ELSE 0 END AS overdue_days,
 CASE
  WHEN s.actual_spend_cr>p.budget_cr OR s.forecast_final_cost_cr>p.budget_cr*1.10
   OR s.planned_progress_pct-s.actual_progress_pct>15
   OR (s.actual_progress_pct<100 AND p.target_completion<s.reporting_date)
   OR s.blocker_severity='Critical' OR s.safety_hold=1 THEN 'At Risk'
  WHEN s.planned_progress_pct-s.actual_progress_pct>=5 OR s.forecast_final_cost_cr>p.budget_cr
   OR s.blocker_severity='High' THEN 'To Watch'
  ELSE 'On Track' END AS health,
 TRIM(
  CASE WHEN s.actual_progress_pct<100 AND p.target_completion<s.reporting_date THEN 'Target date passed; ' ELSE '' END ||
  CASE WHEN s.actual_spend_cr>p.budget_cr THEN 'Actual spend exceeds approved budget; ' ELSE '' END ||
  CASE WHEN s.forecast_final_cost_cr>p.budget_cr*1.10 THEN 'Forecast cost exceeds budget by more than 10%; ' ELSE '' END ||
  CASE WHEN s.planned_progress_pct-s.actual_progress_pct>15 THEN 'Progress more than 15 percentage points behind plan; ' ELSE '' END ||
  CASE WHEN s.safety_hold=1 THEN 'Safety hold; ' ELSE '' END ||
  CASE WHEN s.blocker_severity='Critical' THEN 'Critical blocker; ' ELSE '' END ||
  CASE WHEN s.planned_progress_pct-s.actual_progress_pct BETWEEN 5 AND 15 THEN 'Progress 5 to 15 percentage points behind plan; ' ELSE '' END ||
  CASE WHEN s.forecast_final_cost_cr>p.budget_cr AND s.forecast_final_cost_cr<=p.budget_cr*1.10 THEN 'Forecast cost up to 10% over budget; ' ELSE '' END ||
  CASE WHEN s.blocker_severity='High' THEN 'High severity issue; ' ELSE '' END, '; ') AS health_reasons,
 (CASE WHEN s.safety_hold=1 THEN 250 ELSE 0 END +
  CASE WHEN s.actual_progress_pct<100 AND p.target_completion<s.reporting_date THEN 100 ELSE 0 END +
  CASE WHEN s.actual_spend_cr>p.budget_cr THEN 80 ELSE 0 END +
  CASE WHEN s.forecast_final_cost_cr>p.budget_cr*1.10 THEN 60 ELSE 0 END +
  CASE WHEN s.planned_progress_pct-s.actual_progress_pct>15 THEN 50 ELSE 0 END +
  CASE WHEN s.blocker_severity='Critical' THEN 40 ELSE 0 END +
  CASE WHEN s.planned_progress_pct-s.actual_progress_pct BETWEEN 5 AND 15 THEN 15 ELSE 0 END +
  CASE WHEN s.blocker_severity='High' THEN 10 ELSE 0 END) AS attention_score
FROM road_projects p JOIN road_states st USING(state_code)
 JOIN road_programs pg USING(program_id) JOIN road_schemes sc USING(scheme_id)
 JOIN road_project_snapshots s USING(project_id);--> statement-breakpoint
CREATE VIEW IF NOT EXISTS `road_current_projects` AS
SELECT m.*, CASE WHEN m.health='On Track' THEN 0 ELSE 1 END AS needs_attention
FROM road_snapshot_metrics m
WHERE m.reporting_date=(SELECT reporting_date FROM road_dataset_metadata WHERE dataset_id='road-monitor-demo-v1');