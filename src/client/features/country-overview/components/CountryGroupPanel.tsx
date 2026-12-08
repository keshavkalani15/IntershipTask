import type { CountryGroupKind, CountryGroupResponse } from '../../../../shared/contracts/country';
import { HealthBadge } from '../../../components/ui/HealthBadge';
import { ResourceState } from '../../../components/ui/ResourceState';
import { crore, dateLabel, number } from '../../../lib/formatters';
import { useApiResource } from '../../../lib/useApiResource';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import { ComparisonBars } from './ComparisonBars';
import styles from '../Country.module.css';
import ui from '../../../components/ui/ReportingUi.module.css';

export function CountryGroupPanel({ kind, id }: { kind: CountryGroupKind; id: string }) {
  const { openPanel, refreshVersion, apiBase } = useWorkspace();
  const resource = useApiResource<CountryGroupResponse>(`${apiBase}/country/groups/${kind}/${encodeURIComponent(id)}`, refreshVersion);
  if (resource.loading || resource.error || !resource.data) return <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} />;
  const { group, projects, context } = resource.data;
  const m = group.metrics;
  return <div><span className={ui.eyebrow}>{kind.toUpperCase()} PERFORMANCE · {dateLabel(context.reportingDate, true)}</span><div className={styles.groupHeading}><h3>{group.label}</h3><HealthBadge health={group.health} /></div><p className={ui.intro}>{m.projectCount} projects · {m.onTrack} On Track · {m.toWatch} To Watch · {m.atRisk} At Risk</p><div className={styles.groupMetricGrid}><div><span>Actual progress</span><strong>{number(m.actualProgress)}%</strong><small>{number(m.plannedProgress)}% planned</small></div><div><span>Spend / budget</span><strong>{crore(m.spendCr)}</strong><small>of {crore(m.budgetCr)}</small></div></div><ComparisonBars actual={m.actualProgress} planned={m.plannedProgress} actualLabel="Actual" plannedLabel="Planned" format={n => `${number(n)}%`} /><p className={styles.groupForecast}>Forecast final cost: <strong>{crore(m.forecastCr)}</strong></p><h4 className={ui.sectionTitle}>PROJECTS IN THIS SELECTION</h4><div className={ui.previewList}>{projects.length ? projects.map(project => <button key={project.id} className={ui.previewRow} onClick={() => openPanel({ kind: 'project', id: project.id, label: project.name })}><strong>{project.name}</strong><span>{project.id} · {project.state} · {project.health}</span><em>{number(project.actualProgress)}% actual / {number(project.plannedProgress)}% planned · Open decision brief →</em></button>) : <p className={ui.muted}>No projects in this selection.</p>}</div><p className={ui.note}>Fictional reporting data. Progress is weighted by project length. Group health uses the most severe project status; counts show the full distribution.</p></div>;
}
