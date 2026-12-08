import type { ProjectHealth } from '../../../shared/contracts/dashboard';
import styles from './ReportingUi.module.css';
export function HealthBadge({ health }: { health: ProjectHealth }) {
  const tone = health === 'At Risk' ? 'risk' : health === 'To Watch' ? 'watch' : 'healthy';
  return <span className={`${styles.badge} ${styles[tone]}`}><span aria-hidden="true" />{health}</span>;
}
