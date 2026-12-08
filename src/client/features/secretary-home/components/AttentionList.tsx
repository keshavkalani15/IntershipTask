import { useNavigate } from 'react-router';
import type { ProjectBrief } from '../../../../shared/contracts/dashboard';
import { Icon } from '../../../components/ui/Icon';
import { dateLabel } from '../../../lib/formatters';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import styles from '../Home.module.css';

function priorityLabel(p: ProjectBrief) {
  if (p.safetyHold) return 'Safety hold';
  if (p.overdueDays) return `${p.overdueDays} days past target`;
  if (p.spendCr > p.budgetCr) return 'Budget overrun';
  if (p.progressGap > 15) return `${p.progressGap} pp behind plan`;
  return 'Forecast cost increase';
}
export function AttentionList({ projects, total }: { projects: ProjectBrief[]; total: number }) {
  const { openPanel, homePath } = useWorkspace();
  const navigate = useNavigate();
  return <section className={styles.attention} aria-labelledby="attention-title"><div className={styles.attentionHead}><div className={styles.sectionEyebrow}><span />PRIORITY BRIEF</div><div className={styles.attentionTitle}><h2 id="attention-title">Your attention, today</h2><span>{total} at risk</span></div><p>Where your intervention can move things forward.</p></div>
    {projects.length ? <ol className={styles.attentionList}>{projects.map((p, index) => <li key={p.id}><button className={styles.attentionItem} onClick={() => openPanel({ kind: 'project', id: p.id })} aria-label={`Open project brief: ${p.name}`}><div className={styles.attentionItemTop}><span className={styles.rank}>{String(index + 1).padStart(2, '0')}</span><span className={p.safetyHold ? styles.safetyLabel : styles.priorityLabel}>{priorityLabel(p)}</span><Icon name="chevron" size={15} /></div><h3>{p.name.replace(/ - Demo [A-Z]$/, '')}</h3><p className={styles.projectLocation}>{p.state} <span>·</span> {p.id}</p><p className={styles.projectAction}>{p.action ?? p.issue}</p><div className={styles.actionMeta}><span>{p.owner ?? 'Owner to be confirmed'}</span><span>Due {dateLabel(p.actionDueDate)}</span></div></button></li>)}</ol> : <div className={styles.attentionEmpty}><Icon name="check" size={24} /><strong>No projects are currently At Risk.</strong><p>Keep reviewing the projects marked To Watch.</p></div>}
    <button className={styles.attentionFooter} onClick={() => navigate(`${homePath}/projects`)}>View all projects<Icon name="arrow" size={15} /></button>
  </section>;
}
