import { Link } from 'react-router';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { useState } from 'react';
import type { ProjectBrief } from '../../../shared/contracts/dashboard';
import { HealthBadge } from '../../components/ui/HealthBadge';
import { crore, dateLabel } from '../../lib/formatters';
import { EmptyResults, Pagination, ProgressMeter, ProjectName, SearchField, SectionCard } from '../portfolio/PortfolioUi';
import styles from '../portfolio/Portfolio.module.css';

export function ProjectDirectory({ projects }: { projects: ProjectBrief[] }) {
  const { isProjectManager, homePath } = useWorkspace();
  const [query, setQuery] = useState(''), [health, setHealth] = useState('All'), [state, setState] = useState(''), [sort, setSort] = useState('attention'), [page, setPage] = useState(1);
  const states = [...new Set(projects.map(project => project.state))].sort();
  const filtered = projects.filter(project => (health === 'All' || (health === 'Completed' ? project.actualProgress === 100 : project.health === health)) && (!state || project.state === state) && `${project.name} ${project.id} ${project.state} ${project.program} ${project.contractor}`.toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === 'budget') filtered.sort((a, b) => b.budgetCr - a.budgetCr);
  if (sort === 'progress') filtered.sort((a, b) => a.actualProgress - b.actualProgress);
  if (sort === 'target') filtered.sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const size = 10, current = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)));
  const reset = () => { setQuery(''); setHealth('All'); setState(''); setSort('attention'); setPage(1); };
  return <SectionCard title="Project register" subtitle="Search the portfolio, narrow your view, and open a project for the decision brief.">
    <div className={styles.filterChips} aria-label="Project health filters">{['All', 'At Risk', 'To Watch', 'On Track', 'Completed'].map(value => <button key={value} aria-pressed={health === value} onClick={() => { setHealth(value); setPage(1); }}>{value}<span>{projects.filter(p => value === 'All' || (value === 'Completed' ? p.actualProgress === 100 : p.health === value)).length}</span></button>)}</div>
    <div className={styles.toolbar}><SearchField label="Search projects" placeholder="Search name, ID, state or program…" value={query} onChange={value => { setQuery(value); setPage(1); }} /><label className={styles.selectLabel}>State<select value={state} onChange={event => { setState(event.target.value); setPage(1); }}><option value="">All states</option>{states.map(name => <option key={name}>{name}</option>)}</select></label><label className={styles.selectLabel}>Sort by<select value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}><option value="attention">Attention first</option><option value="budget">Largest budget</option><option value="progress">Lowest progress</option><option value="target">Target date</option></select></label>{(query || state || health !== 'All') && <button className={styles.resetButton} onClick={reset}>Reset</button>}</div>
    {filtered.length ? <div className={styles.tableScroll} tabIndex={0} aria-label="Project register table"><table className={`${styles.table} ${styles.projectTable}`}><caption className="sr-only">Project register with health, progress, expenditure and target completion</caption><thead><tr><th scope="col">Project / location</th><th scope="col">Health</th><th scope="col">Physical progress</th><th scope="col">Spend / budget</th><th scope="col">Responsible office</th><th scope="col">Target completion</th>{isProjectManager && <th scope="col">Reporting</th>}</tr></thead><tbody>{filtered.slice((current - 1) * size, current * size).map(project => <tr key={project.id}><th scope="row"><ProjectName project={project} /><small>{project.program}</small></th><td><HealthBadge health={project.health} />{project.safetyHold && <small className={styles.riskText}>Safety hold</small>}</td><td><ProgressMeter compact actual={project.actualProgress} planned={project.plannedProgress} /></td><td><strong>{crore(project.spendCr)}</strong><small>of {crore(project.budgetCr)}</small></td><td>{project.owner ?? 'Not assigned'}</td><td><strong>{dateLabel(project.targetDate, true)}</strong><small className={project.overdueDays ? styles.riskText : ''}>{project.completedDate ? 'Completed' : project.overdueDays ? `${project.overdueDays} days overdue` : 'In delivery'}</small></td>{isProjectManager && <td><Link to={`${homePath}/projects/${project.id}/update`} className={styles.textLink}>Update report →</Link></td>}</tr>)}</tbody></table></div> : <EmptyResults onReset={reset} />}
    <Pagination page={current} count={filtered.length} size={size} onPage={setPage} />
  </SectionCard>;
}
