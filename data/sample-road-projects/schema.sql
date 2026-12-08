-- Reference schema for the fictional road-project dataset. No authentication tables are changed.
CREATE TABLE IF NOT EXISTS road_dataset_metadata (
 dataset_id TEXT PRIMARY KEY, reporting_date TEXT NOT NULL, previous_reporting_date TEXT NOT NULL,
 is_fictional INTEGER NOT NULL CHECK(is_fictional=1), currency TEXT NOT NULL, money_unit TEXT NOT NULL,
 description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS road_states (
 state_code TEXT PRIMARY KEY, state_name TEXT NOT NULL UNIQUE, region TEXT NOT NULL,
 is_north_east INTEGER NOT NULL CHECK(is_north_east IN(0,1))
);
CREATE TABLE IF NOT EXISTS road_schemes (scheme_id TEXT PRIMARY KEY, scheme_name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS road_programs (
 program_id TEXT PRIMARY KEY, scheme_id TEXT NOT NULL REFERENCES road_schemes(scheme_id),
 program_name TEXT NOT NULL UNIQUE,
 category TEXT NOT NULL CHECK(category IN('National Corridor','Border','World Bank','Other'))
);
CREATE TABLE IF NOT EXISTS road_managers (
 manager_code TEXT PRIMARY KEY, office_name TEXT NOT NULL, region TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS road_projects (
 project_id TEXT PRIMARY KEY, project_name TEXT NOT NULL,
 program_id TEXT NOT NULL REFERENCES road_programs(program_id),
 state_code TEXT NOT NULL REFERENCES road_states(state_code),
 manager_code TEXT NOT NULL REFERENCES road_managers(manager_code),
 length_km REAL NOT NULL CHECK(length_km>0), budget_cr REAL NOT NULL CHECK(budget_cr>0),
 contractor TEXT NOT NULL, start_date TEXT NOT NULL, target_completion TEXT NOT NULL, completed_on TEXT,
 CHECK(target_completion>=start_date), CHECK(completed_on IS NULL OR completed_on>=start_date)
);
CREATE TABLE IF NOT EXISTS road_project_snapshots (
 project_id TEXT NOT NULL REFERENCES road_projects(project_id), reporting_date TEXT NOT NULL,
 planned_progress_pct REAL NOT NULL CHECK(planned_progress_pct BETWEEN 0 AND 100),
 actual_progress_pct REAL NOT NULL CHECK(actual_progress_pct BETWEEN 0 AND 100),
 actual_spend_cr REAL NOT NULL CHECK(actual_spend_cr>=0),
 forecast_final_cost_cr REAL NOT NULL CHECK(forecast_final_cost_cr>=actual_spend_cr),
 blocker_severity TEXT NOT NULL CHECK(blocker_severity IN('None','Medium','High','Critical')),
 safety_hold INTEGER NOT NULL CHECK(safety_hold IN(0,1)),
 key_issue TEXT NOT NULL, recommended_action TEXT, action_owner TEXT, action_due_date TEXT,
 PRIMARY KEY(project_id,reporting_date)
);
CREATE INDEX IF NOT EXISTS road_project_state_idx ON road_projects(state_code);
CREATE INDEX IF NOT EXISTS road_project_program_idx ON road_projects(program_id);
CREATE INDEX IF NOT EXISTS road_project_manager_idx ON road_projects(manager_code);
CREATE INDEX IF NOT EXISTS road_snapshot_date_idx ON road_project_snapshots(reporting_date);
CREATE VIEW IF NOT EXISTS road_snapshot_metrics AS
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
 JOIN road_project_snapshots s USING(project_id);
CREATE VIEW IF NOT EXISTS road_current_projects AS
SELECT m.*, CASE WHEN m.health='On Track' THEN 0 ELSE 1 END AS needs_attention
FROM road_snapshot_metrics m
WHERE m.reporting_date=(SELECT reporting_date FROM road_dataset_metadata WHERE dataset_id='road-monitor-demo-v1');
CREATE TABLE IF NOT EXISTS road_project_events (
 event_id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES road_projects(project_id),
 event_date TEXT NOT NULL, event_type TEXT NOT NULL, previous_health TEXT, current_health TEXT,
 summary TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS road_directives (
 directive_id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES road_projects(project_id),
 title TEXT NOT NULL, owner_office TEXT NOT NULL, issued_on TEXT NOT NULL, due_date TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN('Open','In Progress','Closed')), closed_on TEXT,
 priority TEXT NOT NULL CHECK(priority IN('High','Medium')),
 CHECK(due_date>=issued_on), CHECK((status='Closed' AND closed_on IS NOT NULL) OR (status<>'Closed' AND closed_on IS NULL))
);
CREATE TABLE IF NOT EXISTS road_meetings (
 meeting_id TEXT PRIMARY KEY, title TEXT NOT NULL, scheduled_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN('Scheduled','Completed','Cancelled')),
 chair_role TEXT NOT NULL, agenda TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS road_meeting_projects (
 meeting_id TEXT NOT NULL REFERENCES road_meetings(meeting_id),
 project_id TEXT NOT NULL REFERENCES road_projects(project_id), PRIMARY KEY(meeting_id,project_id)
);
