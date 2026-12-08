import { ResourceState } from '../../components/ui/ResourceState';
import { crore, number } from '../../lib/formatters';
import { usePortfolio } from '../portfolio/usePortfolio';
import { MetricCards, PortfolioHeading, ReportingNote } from '../portfolio/PortfolioUi';
import { FundingOverview, ProgramCostOutlook } from './FinanceCharts';
import { FinancialRegister } from './FinancialRegister';
import styles from '../portfolio/Portfolio.module.css';

export function FinancePage() {
  const resource = usePortfolio(), data = resource.data;
  const difference = data ? Math.round((data.metrics.forecastCr - data.metrics.budgetCr) * 100) / 100 : 0;
  return <div data-testid="finance-page"><PortfolioHeading eyebrow="FINANCIAL OVERSIGHT" title="Finance" description="Follow the investment. Understand the spend. See the cost outlook clearly." context={data?.context} intent="costs" />
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <>
      <MetricCards items={[{ label: 'Approved budget', value: crore(data.metrics.budgetCr), detail: `${data.metrics.projectCount} projects in the portfolio`, icon: 'wallet' }, { label: 'Actual spend', value: crore(data.metrics.spendCr), detail: `${number(data.metrics.budgetCr ? data.metrics.spendCr / data.metrics.budgetCr * 100 : 0)}% of approved budget`, icon: 'check', tone: 'green' }, { label: 'Forecast final cost', value: crore(data.metrics.forecastCr), detail: 'Current estimate at completion', icon: 'flag', tone: 'gold' }, { label: 'Net forecast variance', value: `${difference >= 0 ? '+' : '−'}${crore(Math.abs(difference))}`, detail: `${data.projects.filter(project => project.spendCr > project.budgetCr).length} projects with actual overspend`, icon: 'shield', tone: 'gold' }]} />
      <div className={styles.twoColumns}><FundingOverview metrics={data.metrics} /><ProgramCostOutlook programs={data.programs} /></div><FinancialRegister projects={data.projects} /><ReportingNote />
    </>}
  </div>;
}
