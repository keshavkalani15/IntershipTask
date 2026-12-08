import type { CountryGroup } from '../../../../shared/contracts/country';
import { HealthBadge } from '../../../components/ui/HealthBadge';
import { Icon } from '../../../components/ui/Icon';
import { crore } from '../../../lib/formatters';
import { HealthSplit, ProgressMeter } from '../../portfolio/PortfolioUi';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import styles from '../Country.module.css';

export function AssignedPrograms({ programs }: { programs: CountryGroup[] }) {
  const { openPanel } = useWorkspace();
  return <div className={styles.assignedPrograms}>{programs.length ? programs.map(group => <button key={group.id} aria-label={`Open program ${group.label}`} onClick={() => openPanel({ kind:'country-group',groupKind:'program',id:group.id,label:group.label })}>
    <div><strong>{group.label}</strong><HealthBadge health={group.health} /></div>
    <p>{group.metrics.projectCount} assigned projects · {group.metrics.stateCount} states</p>
    <ProgressMeter actual={group.metrics.actualProgress} planned={group.metrics.plannedProgress} /><HealthSplit group={group} />
    <dl><div><dt>Actual spend</dt><dd>{crore(group.metrics.spendCr)}</dd></div><div><dt>Approved budget</dt><dd>{crore(group.metrics.budgetCr)}</dd></div></dl>
    <span className={styles.assignedProgramLink}>Explore program projects<Icon name="arrow" size={13} /></span>
  </button>) : <p className={styles.empty}>No programs in your assigned portfolio.</p>}</div>;
}
