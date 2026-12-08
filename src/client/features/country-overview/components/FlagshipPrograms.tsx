import type { CountryGroup } from '../../../../shared/contracts/country';
import { Icon, type IconName } from '../../../components/ui/Icon';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import { MiniMetrics } from './MiniMetrics';
import styles from '../Country.module.css';

export function FlagshipPrograms({ categories, schemes, assignedOnly = false }: { categories: CountryGroup[]; schemes: CountryGroup[]; assignedOnly?: boolean }) {
  const { openPanel } = useWorkspace();
  const visibleCategories = assignedOnly ? categories.filter(group => group.metrics.projectCount > 0) : categories;
  const icons: Record<string, IconName> = { corridors: 'road', border: 'shield', partnership: 'globe' };
  return <><div className={styles.miniColumnLabels}><span>Health</span><span>Actual / plan</span><span>Spend / budget · ₹ Cr</span></div><div className={styles.categoryList}>{visibleCategories.map(group => <button key={group.id} className={styles.categoryRow} onClick={() => openPanel({ kind: 'country-group', groupKind: 'category', id: group.id, label: group.label })} aria-label={`Open category ${group.label}`}><div className={styles.categoryTitle}><Icon name={icons[group.id] ?? 'flag'} size={16} /><strong title={group.label}>{group.label}</strong><Icon name="chevron" size={12} /></div><MiniMetrics group={group} /></button>)}</div><div className={styles.subheading}><h3>{assignedOnly ? `${schemes.length} funding ${schemes.length === 1 ? 'scheme' : 'schemes'}` : 'Top five schemes'}</h3><span>Ranked by risk, then budget</span></div><div className={styles.schemeList}>{schemes.map(group => <button key={group.id} className={styles.schemeRow} onClick={() => openPanel({ kind: 'country-group', groupKind: 'scheme', id: group.id, label: group.label })} aria-label={`Open scheme ${group.label}`}><strong>{group.label}</strong><MiniMetrics group={group} /></button>)}</div><p className={styles.overlapNote}>Categories and schemes overlap. Figures are not additive.</p></>;
}
