import { Link } from 'react-router';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { ProjectHistory } from '../project-report/ReportHistory';
import reportStyles from '../project-report/Report.module.css';
import type { ProjectResponse } from '../../../shared/contracts/dashboard';
import { HealthBadge } from '../../components/ui/HealthBadge';
import { ResourceState } from '../../components/ui/ResourceState';
import { crore, dateLabel, number } from '../../lib/formatters';
import { useApiResource } from '../../lib/useApiResource';
import styles from './ProjectBrief.module.css';

export function ProjectBriefPanel({ id }: { id: string }) {
  const { apiBase, homePath, isProjectManager, refreshVersion } = useWorkspace();
  const { data, loading, error, reload } = useApiResource<ProjectResponse>(`${apiBase}/projects/${encodeURIComponent(id)}`,refreshVersion);
  if (loading || error || !data) return <ResourceState loading={loading} error={error} onRetry={reload} />;
  const p = data.project;
  return <div><div className={styles.topline}><span>{p.id} · {p.state}</span><HealthBadge health={p.health} /></div><h3 className={styles.title}>{p.name}</h3><p className={styles.subtitle}>{p.program} · {p.scheme}</p>
    {isProjectManager && <Link className={reportStyles.updateLink} to={`${homePath}/projects/${id}/update`}>Update project report →</Link>}
    <div className={styles.issue} data-health={p.health}><span>{p.safetyHold ? 'SAFETY HOLD' : p.health === 'On Track' ? 'STATUS NOTE' : 'REPORTED ISSUE'}</span><p>{p.issue}</p></div>
    {p.action && <section className={styles.action}><span>RECOMMENDED NEXT STEP</span><h4>{p.action}</h4><div><strong>{p.owner}</strong><span>Due {dateLabel(p.actionDueDate)}</span></div></section>}
    <h4 className={styles.sectionHeading}>Delivery and cost</h4><div className={styles.metrics}>
      <div><span>Actual progress</span><strong>{number(p.actualProgress)}%</strong><small>{number(p.plannedProgress)}% planned</small></div>
      <div><span>Progress gap</span><strong>{number(p.progressGap)} pp</strong><small>{p.progressGap > 0 ? 'behind plan' : 'at or ahead of plan'}</small></div>
      <div><span>Approved budget</span><strong>{crore(p.budgetCr)}</strong><small>{crore(p.spendCr)} spent</small></div>
      <div><span>Forecast final cost</span><strong>{crore(p.forecastCr)}</strong><small>Estimate at completion</small></div>
    </div><div className={styles.progress}><div style={{ width: `${p.actualProgress}%` }} /></div>
    <dl className={styles.details}><div><dt>Target completion</dt><dd>{dateLabel(p.targetDate, true)}</dd></div><div><dt>Length</dt><dd>{number(p.lengthKm)} km</dd></div><div><dt>Contractor</dt><dd>{p.contractor}</dd></div><div><dt>Category</dt><dd>{p.category}</dd></div>{p.completedDate && <div><dt>Completed</dt><dd>{dateLabel(p.completedDate, true)}</dd></div>}{p.overdueDays > 0 && <div><dt>Past target</dt><dd>{p.overdueDays} days</dd></div>}</dl>
    <h4 className={styles.sectionHeading}>Why this health status?</h4><ul className={styles.reasons}>{(p.healthReasons.length ? p.healthReasons : ['Within the configured health thresholds.']).map(reason => <li key={reason}>{reason}</li>)}</ul><p className={styles.note}>Sample data as of {dateLabel(data.context.reportingDate, true)}. “pp” means percentage points. Recommended actions are proposals, not recorded approvals.</p>
    <ProjectHistory id={id} />
  </div>;
}
