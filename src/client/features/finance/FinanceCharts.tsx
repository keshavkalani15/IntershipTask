import type { CountryGroup } from '../../../shared/contracts/country';
import type { PortfolioMetrics } from '../../../shared/contracts/dashboard';
import { crore, number } from '../../lib/formatters';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { SectionCard } from '../portfolio/PortfolioUi';
import styles from '../portfolio/Portfolio.module.css';

export function FundingOverview({ metrics }: { metrics: PortfolioMetrics }) {
  const used = metrics.budgetCr ? metrics.spendCr / metrics.budgetCr * 100 : 0;
  const circumference = 2 * Math.PI * 72;
  return <SectionCard title="Portfolio funding" subtitle="Actual expenditure against approved investment."><div className={styles.fundingOverview}>
    <div className={styles.fundingRing}><svg viewBox="0 0 180 180" role="img" aria-label={`${number(used)}% of approved budget spent`}><circle cx="90" cy="90" r="72" fill="none" stroke="#edf1f6" strokeWidth="16" /><circle cx="90" cy="90" r="72" fill="none" stroke="#577e98" strokeWidth="16" strokeLinecap="round" strokeDasharray={`${Math.min(100, used) / 100 * circumference} ${circumference}`} transform="rotate(-90 90 90)" /></svg><div><strong>{number(Math.round(used * 10) / 10)}<small>%</small></strong><span>budget utilised</span></div></div>
    <div className={styles.fundingLegend}><div><i /><span>Spent to date<strong>{crore(metrics.spendCr)}</strong></span></div><div><i /><span>Approved budget unspent<strong>{crore(Math.max(0, metrics.budgetCr - metrics.spendCr))}</strong></span></div><p>Unspent budget is an arithmetic balance, not a measure of cash available.</p></div>
  </div><div className={styles.forecastStrip}><span>Forecast final cost</span><strong>{crore(metrics.forecastCr)}</strong><small>Estimate at completion</small></div></SectionCard>;
}

export function ProgramCostOutlook({ programs }: { programs: CountryGroup[] }) {
  const { openPanel } = useWorkspace();
  const groups = [...programs].sort((a, b) => (b.metrics.forecastCr - b.metrics.budgetCr) - (a.metrics.forecastCr - a.metrics.budgetCr)).slice(0, 6);
  const scale = Math.max(1, ...groups.map(group => Math.abs(group.metrics.forecastCr - group.metrics.budgetCr)));
  return <SectionCard title="Where forecasts are rising" subtitle="Forecast final cost minus approved budget, by program."><div className={styles.costBars}>{groups.map(group => { const difference = group.metrics.forecastCr - group.metrics.budgetCr; return <button key={group.id} aria-label={`Review cost outlook for ${group.label}`} onClick={() => openPanel({ kind: 'country-group', groupKind: 'program', id: group.id, label: group.label })}><div><strong title={group.label}>{group.label}</strong><span>{difference >= 0 ? '+' : '−'}{crore(Math.abs(Math.round(difference * 100) / 100))}</span></div><div className={styles.costTrack}><i data-negative={difference < 0} style={{ width: `${Math.abs(difference) / scale * 100}%` }} /></div></button>; })}</div><p className={styles.cardNote}>Forecast increases describe expected final cost; they are not actual expenditure overruns.</p></SectionCard>;
}
