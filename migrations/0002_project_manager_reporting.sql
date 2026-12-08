CREATE TABLE `project_assignments` (
	`project_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`assigned_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `road_projects`(`project_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `project_assignment_user_idx` ON `project_assignments` (`user_id`);--> statement-breakpoint
CREATE TABLE `project_report_history` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`reporting_date` text NOT NULL,
	`version` integer NOT NULL,
	`user_id` text NOT NULL,
	`submitted_at` text NOT NULL,
	`note` text NOT NULL,
	`before_json` text NOT NULL,
	`after_json` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `road_projects`(`project_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_report_version_unique` ON `project_report_history` (`project_id`,`reporting_date`,`version`);--> statement-breakpoint
CREATE INDEX `project_report_history_project_idx` ON `project_report_history` (`project_id`,`submitted_at`);--> statement-breakpoint
ALTER TABLE `road_project_snapshots` ADD `report_version` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `road_project_snapshots` ADD `reported_completed_on` text;
--> statement-breakpoint
DROP VIEW IF EXISTS road_current_projects;
--> statement-breakpoint
DROP VIEW IF EXISTS road_snapshot_metrics;
--> statement-breakpoint
CREATE VIEW IF NOT EXISTS `road_snapshot_metrics` AS
SELECT p.project_id,p.project_name,p.program_id,p.state_code,p.manager_code,p.length_km,p.budget_cr,p.contractor,p.start_date,p.target_completion,COALESCE(s.reported_completed_on,p.completed_on) AS completed_on, st.state_name, st.region, st.is_north_east,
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
--> statement-breakpoint
CREATE TRIGGER project_assignment_pm_insert BEFORE INSERT ON project_assignments WHEN (SELECT role FROM user WHERE id=NEW.user_id) <> 'project_manager' BEGIN SELECT RAISE(ABORT,'Assignments require a project manager'); END;
--> statement-breakpoint
CREATE TRIGGER project_assignment_pm_update BEFORE UPDATE ON project_assignments WHEN (SELECT role FROM user WHERE id=NEW.user_id) <> 'project_manager' BEGIN SELECT RAISE(ABORT,'Assignments require a project manager'); END;
--> statement-breakpoint
CREATE TRIGGER project_history_immutable_update BEFORE UPDATE ON project_report_history BEGIN SELECT RAISE(ABORT,'Report history is immutable'); END;
--> statement-breakpoint
CREATE TRIGGER project_history_immutable_delete BEFORE DELETE ON project_report_history BEGIN SELECT RAISE(ABORT,'Report history is immutable'); END;
