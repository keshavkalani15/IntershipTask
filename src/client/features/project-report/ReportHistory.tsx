import type { ReportHistoryEntry, ReportValues } from '../../../shared/contracts/project-report';
import { useApiResource } from '../../lib/useApiResource';
import { dateLabel, number } from '../../lib/formatters';
import { ResourceState } from '../../components/ui/ResourceState';
import { useWorkspace } from '../workspace/WorkspaceContext';
import styles from './Report.module.css';

const labels: Record<keyof ReportValues,string> = { actualProgress: 'Actual progress (%)', spendCr: 'Actual spend (₹ Cr)', forecastCr: 'Forecast cost (₹ Cr)', blockerSeverity: 'Blocker severity', safetyHold: 'Safety hold', issue: 'Reported issue', action: 'Recommended action', actionDueDate: 'Action due date', completedDate: 'Completion date' };
const display = (value: ReportValues[keyof ReportValues]) => typeof value === 'boolean' ? value ? 'In effect' : 'No hold' : typeof value === 'number' ? number(value) : value || 'Not recorded';
export function ReportHistoryList({ entries }: { entries: ReportHistoryEntry[] }) {
  return <div className={styles.history}>{entries.length ? entries.map(entry => <article key={entry.id}><div><strong>{entry.author}</strong><span>{new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}).format(new Date(entry.submittedAt))} IST</span></div><small>Reporting date {dateLabel(entry.reportingDate,true)}</small><p>{entry.note}</p><details><summary>View changes</summary><dl>{(Object.keys(labels) as Array<keyof ReportValues>).filter(key => entry.before[key] !== entry.after[key]).map(key => <div key={key}><dt>{labels[key]}</dt><dd><span>{display(entry.before[key])}</span><strong>{display(entry.after[key])}</strong></dd></div>)}</dl></details></article>) : <p className={styles.emptyHistory}>No PM updates have been submitted for this project yet.</p>}</div>;
}
export function ProjectHistory({ id }: { id: string }) {
  const { apiBase, refreshVersion } = useWorkspace();
  const resource = useApiResource<{ history: ReportHistoryEntry[] }>(`${apiBase}/projects/${id}/history`,refreshVersion);
  return <section className={styles.historySection}><h3>Reporting history</h3><p>Latest 50 updates, with the recorded author and changes.</p>{resource.loading || resource.error || !resource.data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <ReportHistoryList entries={resource.data.history} />}</section>;
}
