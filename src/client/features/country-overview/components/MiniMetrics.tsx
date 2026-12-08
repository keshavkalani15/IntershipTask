import type { CountryGroup } from '../../../../shared/contracts/country';
import { number } from '../../../lib/formatters';
import styles from '../Country.module.css';

export function MiniMetrics({ group }: { group: CountryGroup }) {
  const m = group.metrics;
  if (!m.projectCount) return <div className={styles.miniMetrics}><span>No projects</span><span>—</span><span>—</span></div>;
  return <div className={styles.miniMetrics} aria-label={`${m.onTrack} On Track, ${m.toWatch} To Watch, ${m.atRisk} At Risk; progress ${m.actualProgress}% actual, ${m.plannedProgress}% planned; spend ${m.spendCr} crore of ${m.budgetCr} crore budget`}>
    <span className={m.atRisk ? styles.miniRisk : m.toWatch ? styles.miniWatch : styles.miniHealthy}>{m.atRisk ? `${m.atRisk} at risk` : m.toWatch ? `${m.toWatch} to watch` : 'On track'}</span>
    <span title={`${m.actualProgress}% actual / ${m.plannedProgress}% planned`}><strong>{Math.round(m.actualProgress)}</strong><small> / {Math.round(m.plannedProgress)}%</small></span>
    <span title={`₹${number(m.spendCr)} Cr spent / ₹${number(m.budgetCr)} Cr budget`}><strong>{number(Math.round(m.spendCr))}</strong><small> / {number(Math.round(m.budgetCr))}</small></span>
  </div>;
}
