import { useId, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { CountryGroup } from '../../../shared/contracts/country';
import type { ProjectBrief, ReportingContext } from '../../../shared/contracts/dashboard';
import { Icon, type IconName } from '../../components/ui/Icon';
import { dateLabel, number } from '../../lib/formatters';
import { useWorkspace } from '../workspace/WorkspaceContext';
import styles from './Portfolio.module.css';

export function PortfolioHeading({ eyebrow, title, description, context, intent }: { eyebrow: string; title: string; description: string; context?: ReportingContext; intent?: 'country-flagship' | 'country-regional' | 'costs' | 'priorities' | 'briefing' }) {
  const { openPanel, homePath, isProjectManager } = useWorkspace();
  const location = useLocation();
  return <header className={styles.heading}><div><span className={styles.eyebrow}>{eyebrow}</span><h1>{title}<i>.</i></h1><p>{description}</p></div><div className={styles.headingActions}>{context && <span><Icon name="calendar" size={13} />As of {dateLabel(context.reportingDate, true)}</span>}<div><>{location.pathname !== homePath && <Link to={homePath} className={styles.textLink}><Icon name="arrow" size={13} />{isProjectManager ? 'Dashboard' : 'Home'}</Link>}</>{intent && <button className={styles.assistantButton} onClick={() => openPanel({ kind: 'assistant', id: intent })}><Icon name="spark" size={14} />Ask the assistant</button>}</div></div></header>;
}
export interface Metric { label: string; value: ReactNode; detail: ReactNode; icon: IconName; tone?: 'risk' | 'gold' | 'green' }
export function MetricCards({ items }: { items: Metric[] }) {
  return <div className={styles.metrics}>{items.map(item => <div key={item.label} className={styles.metric} data-tone={item.tone}><div><span>{item.label}</span><Icon name={item.icon} size={17} /></div><strong>{item.value}</strong><small>{item.detail}</small></div>)}</div>;
}
export function SectionCard({ title, subtitle, children, action, className = '' }: { title: string; subtitle?: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return <section className={`${styles.card} ${className}`}><header className={styles.cardHeader}><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>{children}</section>;
}
export function SearchField({ value, onChange, label, placeholder }: { value: string; onChange: (value: string) => void; label: string; placeholder: string }) {
  const id = useId();
  return <div className={styles.search}><label htmlFor={id} className="sr-only">{label}</label><Icon name="search" size={16} /><input id={id} type="search" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} /></div>;
}
export function EmptyResults({ onReset }: { onReset?: () => void }) {
  return <div className={styles.empty}><Icon name="road" size={26} /><h3>No matching records</h3><p>Try another search or change your filters.</p>{onReset && <button onClick={onReset}>Reset filters</button>}</div>;
}
export function ProgressMeter({ actual, planned, compact = false }: { actual: number; planned: number; compact?: boolean }) {
  return <div className={`${styles.progress} ${compact ? styles.compactProgress : ''}`} aria-label={`${number(actual)}% actual progress; ${number(planned)}% planned`}><div><strong>{number(actual)}%</strong><span>{number(planned)}% planned</span></div><div className={styles.track}><i style={{ width: `${Math.min(100, Math.max(0, actual))}%` }} /><b style={{ left: `${Math.min(99, Math.max(0, planned))}%` }} /></div></div>;
}
export function HealthSplit({ group }: { group: CountryGroup }) {
  const m = group.metrics, total = m.projectCount || 1;
  return <div className={styles.healthSplit}><div role="img" aria-label={`${m.onTrack} On Track; ${m.toWatch} To Watch; ${m.atRisk} At Risk`}><i style={{ width: `${m.onTrack / total * 100}%` }} /><i style={{ width: `${m.toWatch / total * 100}%` }} /><i style={{ width: `${m.atRisk / total * 100}%` }} /></div><span><b>{m.onTrack}</b> on track <b>{m.toWatch}</b> to watch <b>{m.atRisk}</b> at risk</span></div>;
}
export function ProjectName({ project }: { project: Pick<ProjectBrief, 'id' | 'name' | 'state'> }) {
  const { openPanel } = useWorkspace();
  return <button className={styles.projectLink} aria-label={`Open project ${project.id}`} onClick={() => openPanel({ kind: 'project', id: project.id, label: project.name })}><strong>{project.name.replace(/ - Demo [A-Z]$/, '')}</strong><span>{project.id} · {project.state}</span></button>;
}
export function ReportingNote() { return <p className={styles.reportingNote}><Icon name="shield" size={12} />Fictional assignment data · Progress is length-weighted. Financial figures are in ₹ crore.</p>; }
export function Pagination({ page, count, size, onPage }: { page: number; count: number; size: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(count / size));
  return <div className={styles.pagination}><span>{count ? `${(page - 1) * size + 1}–${Math.min(page * size, count)} of ${count}` : '0 records'}</span><div><button aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon name="arrow" size={13} /></button><span>Page {page} of {pages}</span><button aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}><Icon name="arrow" size={13} /></button></div></div>;
}
