import type { ProjectHealth, ReportingContext } from '../../../shared/contracts/dashboard';

export interface ProjectRecord {
  project_id: string; project_name: string; state_name: string; state_code: string;
  region: string; program_id: string; program_name: string; scheme_id: string; scheme_name: string;
  category: string; health: ProjectHealth; health_reasons: string; safety_hold: number;
  planned_progress_pct: number; actual_progress_pct: number; progress_gap_pp: number;
  budget_cr: number; actual_spend_cr: number; forecast_final_cost_cr: number;
  length_km: number; overdue_days: number; key_issue: string;
  recommended_action: string | null; action_owner: string | null;
  action_due_date: string | null; contractor: string; target_completion: string;
  completed_on: string | null; attention_score: number;
}
export interface PreviousRecord { project_id: string; health: ProjectHealth; actual_progress_pct: number }
export interface DirectiveRecord {
  directive_id: string; project_id: string; title: string; owner_office: string;
  issued_on: string; due_date: string; status: string; priority?: string; closed_on?: string | null;
}
export interface MeetingRecord { meeting_id: string; title: string; scheduled_at: string; status: string; agenda: string; chair_role?: string; project_ids?: string }
export interface EventRecord { event_id: string; project_id: string; event_date: string; event_type: string; summary: string }
export interface Portfolio {
  context: ReportingContext; projects: ProjectRecord[]; previous: PreviousRecord[];
  directives: DirectiveRecord[]; meetings: MeetingRecord[]; events: EventRecord[];
}
export class ReportingUnavailable extends Error {}

/** SQL views own health and ranking rules. All request filters are bound values. */
export async function loadPortfolio(db: D1Database, assignedUserId?: string): Promise<Portfolio> {
  const meta = await db.prepare(
    'SELECT reporting_date, previous_reporting_date, is_fictional FROM road_dataset_metadata WHERE dataset_id = ?'
  ).bind('road-monitor-demo-v1').first<{ reporting_date: string; previous_reporting_date: string; is_fictional: number }>();
  if (!meta) throw new ReportingUnavailable('Reporting dataset has not been configured.');
  const scope = (column: string) => assignedUserId ? ` AND EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id=${column} AND pa.user_id=?)` : '';
  const args = (...values: unknown[]) => assignedUserId ? [...values, assignedUserId] : values;
  const results = await db.batch([
    db.prepare(`SELECT * FROM road_snapshot_metrics WHERE reporting_date = ?${scope('road_snapshot_metrics.project_id')} ORDER BY project_id`).bind(...args(meta.reporting_date)),
    db.prepare(`SELECT project_id, health, actual_progress_pct FROM road_snapshot_metrics WHERE reporting_date = ?${scope('road_snapshot_metrics.project_id')}`).bind(...args(meta.previous_reporting_date)),
    db.prepare(`SELECT directive_id, project_id, title, owner_office, issued_on, due_date, status, priority, closed_on FROM road_directives WHERE issued_on <= ?${scope('road_directives.project_id')} ORDER BY due_date, directive_id`).bind(...args(meta.reporting_date)),
    db.prepare(`SELECT m.meeting_id, m.title, m.scheduled_at, m.status, m.agenda, m.chair_role, COALESCE((SELECT group_concat(mp.project_id) FROM road_meeting_projects mp WHERE mp.meeting_id=m.meeting_id${scope('mp.project_id')}), '') AS project_ids FROM road_meetings m ${assignedUserId ? 'WHERE EXISTS (SELECT 1 FROM road_meeting_projects links JOIN project_assignments pa ON pa.project_id=links.project_id WHERE links.meeting_id=m.meeting_id AND pa.user_id=?)' : ''} ORDER BY m.scheduled_at, m.meeting_id`).bind(...(assignedUserId ? [assignedUserId, assignedUserId] : [])),
    db.prepare(`SELECT event_id, project_id, event_date, event_type, summary FROM road_project_events WHERE event_date > ? AND event_date <= ?${scope('road_project_events.project_id')} ORDER BY event_date DESC, event_id DESC LIMIT 25`).bind(...args(meta.previous_reporting_date, meta.reporting_date)),
  ]);
  return {
    context: { reportingDate: meta.reporting_date, previousReportingDate: meta.previous_reporting_date, isFictional: meta.is_fictional === 1 },
    projects: results[0].results as unknown as ProjectRecord[],
    previous: results[1].results as unknown as PreviousRecord[],
    directives: results[2].results as unknown as DirectiveRecord[],
    meetings: results[3].results as unknown as MeetingRecord[],
    events: results[4].results as unknown as EventRecord[],
  };
}
