import type { PortfolioMetrics } from '../../../../shared/contracts/dashboard';
import { crore, number } from '../../../lib/formatters';
import { ComparisonBars } from './ComparisonBars';
import styles from '../Country.module.css';

export function NationalMetrics({ metrics: m }: { metrics: PortfolioMetrics }) {
  const gap = Math.round((m.plannedProgress - m.actualProgress) * 100) / 100;
  const variance = Math.round((m.forecastCr - m.budgetCr) * 100) / 100;
  return <div className={styles.metricGrid} aria-label="National health, progress and cost">
    <section className={styles.metricCard} aria-labelledby="country-health"><div className={styles.metricTop}><h2 id="country-health">PROJECT HEALTH</h2><span>{m.projectCount} projects</span></div>
      <div className={styles.healthLegend}><div><i className={styles.healthyDot} /><strong>{m.onTrack}</strong><span>On Track</span></div><div><i className={styles.watchDot} /><strong>{m.toWatch}</strong><span>To Watch</span></div><div><i className={styles.riskDot} /><strong>{m.atRisk}</strong><span>At Risk</span></div></div>
      <div className={styles.healthStack} role="img" aria-label={`${m.onTrack} On Track, ${m.toWatch} To Watch, ${m.atRisk} At Risk`}><i style={{ width: `${m.projectCount ? m.onTrack / m.projectCount * 100 : 0}%` }} /><i style={{ width: `${m.projectCount ? m.toWatch / m.projectCount * 100 : 0}%` }} /><i style={{ width: `${m.projectCount ? m.atRisk / m.projectCount * 100 : 0}%` }} /></div>
    </section>
    <section className={styles.metricCard} aria-labelledby="country-progress"><div className={styles.metricTop}><h2 id="country-progress">OVERALL PROGRESS</h2><span>Length-weighted</span></div><div className={styles.headlineValue}><strong>{number(m.actualProgress)}<small>%</small></strong><span>{number(Math.abs(gap))} pp {gap >= 0 ? 'behind plan' : 'ahead of plan'}</span></div><ComparisonBars actual={m.actualProgress} planned={m.plannedProgress} actualLabel="Actual" plannedLabel="Planned" format={n => `${number(n)}%`} /></section>
    <section className={styles.metricCard} aria-labelledby="country-cost"><div className={styles.metricTop}><h2 id="country-cost">BUDGET & ACTUAL SPEND</h2><span>₹ crore</span></div><div className={styles.headlineValue}><strong>{number(m.spendCr)}</strong><span>spent to date</span></div><ComparisonBars actual={m.spendCr} planned={m.budgetCr} maximum={Math.max(m.budgetCr, m.spendCr)} actualLabel="Spend" plannedLabel="Budget" /><p className={styles.forecastNote}>Forecast final cost {crore(m.forecastCr)} <span>({variance >= 0 ? '+' : '−'}{crore(Math.abs(variance))})</span></p></section>
  </div>;
}
