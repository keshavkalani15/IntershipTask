import type { ProjectReportResponse, ReportHistoryEntry, ReportSubmission, ReportValues } from '../../../shared/contracts/project-report';
import { loadPortfolio } from '../reporting/repository';
import { projectBrief } from '../reporting/service';

export async function reportHistory(db: D1Database, projectId: string): Promise<ReportHistoryEntry[]> {
  const rows = await db.prepare('SELECT h.id,h.reporting_date,h.version,u.name,h.submitted_at,h.note,h.before_json,h.after_json FROM project_report_history h JOIN user u ON u.id=h.user_id WHERE h.project_id=? ORDER BY h.submitted_at DESC,h.version DESC LIMIT 50').bind(projectId).all<{ id: string; reporting_date: string; version: number; name: string; submitted_at: string; note: string; before_json: string; after_json: string }>();
  return rows.results.map(row => ({ id: row.id, reportingDate: row.reporting_date, version: row.version, author: row.name, submittedAt: row.submitted_at, note: row.note, before: JSON.parse(row.before_json) as ReportValues, after: JSON.parse(row.after_json) as ReportValues }));
}

export async function readProjectReport(db: D1Database, userId: string, projectId: string): Promise<ProjectReportResponse | null> {
  const portfolio = await loadPortfolio(db, userId);
  const record = portfolio.projects.find(project => project.project_id === projectId);
  if (!record) return null;
  const snapshot = await db.prepare('SELECT s.report_version,s.blocker_severity,p.start_date FROM road_project_snapshots s JOIN road_projects p USING(project_id) WHERE s.project_id=? AND s.reporting_date=?').bind(projectId, portfolio.context.reportingDate).first<{ report_version: number; blocker_severity: ReportValues['blockerSeverity']; start_date: string }>();
  if (!snapshot) return null;
  const project = projectBrief(record);
  return { context: portfolio.context, project, version: snapshot.report_version, startDate: snapshot.start_date,
    values: { actualProgress: project.actualProgress, spendCr: project.spendCr, forecastCr: project.forecastCr, blockerSeverity: snapshot.blocker_severity, safetyHold: project.safetyHold, issue: project.issue, action: project.action ?? '', actionDueDate: project.actionDueDate, completedDate: project.completedDate },
    history: await reportHistory(db, projectId) };
}

/** All three statements are one D1 transaction; the version/owner/date predicates gate every write. */
export async function saveProjectReport(db: D1Database, user: { id: string; name: string }, projectId: string, current: ProjectReportResponse, input: ReportSubmission): Promise<boolean> {
  const id = crypto.randomUUID(), submittedAt = new Date().toISOString();
  const { version: _version, reportingDate: _date, note: _note, ...after } = input;
  const results = await db.batch([
    db.prepare(`INSERT INTO project_report_history (id,project_id,reporting_date,version,user_id,submitted_at,note,before_json,after_json)
      SELECT ?,s.project_id,s.reporting_date,s.report_version+1,?,?,?,?,? FROM road_project_snapshots s
      WHERE s.project_id=? AND s.reporting_date=? AND s.report_version=?
      AND EXISTS(SELECT 1 FROM project_assignments a WHERE a.project_id=s.project_id AND a.user_id=?)
      AND s.reporting_date=(SELECT reporting_date FROM road_dataset_metadata WHERE dataset_id='road-monitor-demo-v1')`)
      .bind(id,user.id,submittedAt,input.note,JSON.stringify(current.values),JSON.stringify(after),projectId,input.reportingDate,input.version,user.id),
    db.prepare(`UPDATE road_project_snapshots SET actual_progress_pct=?,actual_spend_cr=?,forecast_final_cost_cr=?,blocker_severity=?,safety_hold=?,key_issue=?,recommended_action=?,action_due_date=?,reported_completed_on=?,
      action_owner=CASE WHEN ?='' THEN NULL ELSE (SELECT m.office_name FROM road_projects p JOIN road_managers m USING(manager_code) WHERE p.project_id=road_project_snapshots.project_id) END,report_version=report_version+1
      WHERE project_id=? AND reporting_date=? AND report_version=? AND EXISTS(SELECT 1 FROM project_report_history WHERE id=?)`)
      .bind(input.actualProgress,input.spendCr,input.forecastCr,input.blockerSeverity,Number(input.safetyHold),input.issue,input.action || null,input.actionDueDate,input.completedDate,input.action,projectId,input.reportingDate,input.version,id),
    db.prepare(`INSERT INTO road_project_events (event_id,project_id,event_date,event_type,previous_health,current_health,summary)
      SELECT ?,h.project_id,h.reporting_date,'PM report update',?,v.health,? FROM project_report_history h JOIN road_snapshot_metrics v ON v.project_id=h.project_id AND v.reporting_date=h.reporting_date WHERE h.id=?`)
      .bind(`EVT-${id}`,current.project.health,`Reporting update by ${user.name}: ${input.note.slice(0, 180)}`,id),
  ]);
  return results[0].meta.changes === 1;
}
