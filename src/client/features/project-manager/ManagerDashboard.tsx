import { Link } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { ResourceState } from '../../components/ui/ResourceState';
import { crore, number } from '../../lib/formatters';
import { useAuth } from '../auth/hooks/useAuth';
import { usePortfolio } from '../portfolio/usePortfolio';
import { MetricCards, PortfolioHeading, ReportingNote } from '../portfolio/PortfolioUi';
import { ProjectActions } from './ProjectActions';
import { useWorkspace } from '../workspace/WorkspaceContext';
import styles from './Manager.module.css';

export function ManagerDashboard() {
  const resource = usePortfolio(), data = resource.data;
  const { user } = useAuth();
  const { homePath } = useWorkspace();
  return <div data-testid="manager-dashboard"><PortfolioHeading eyebrow="YOUR DELIVERY WORKSPACE" title={`Welcome back, ${user?.name.split(' ')[0] ?? 'Manager'}`} description="Your projects, your reporting commitments, and the next actions that matter." context={data?.context} intent="priorities" />
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <>
      <MetricCards items={[{ label: 'Assigned projects', value: data.projects.length, detail: `${data.metrics.stateCount} states in your portfolio`, icon: 'road' }, { label: 'At Risk', value: data.metrics.atRisk, detail: 'Review blockers and recovery actions', icon: 'shield', tone: 'risk' }, { label: 'Actual progress', value: `${number(data.metrics.actualProgress)}%`, detail: `${number(data.metrics.plannedProgress)}% planned · length-weighted`, icon: 'flag', tone: 'green' }, { label: 'Actual spend', value: crore(data.metrics.spendCr), detail: `of ${crore(data.metrics.budgetCr)} approved`, icon: 'wallet', tone: 'gold' }]} />
      <div className={styles.dashboardGrid}><section className={styles.hero}><span><Icon name="road" size={17} />PROJECT DELIVERY, IN FOCUS</span><h2>Clear reporting.<br /><em>Better decisions.</em></h2><p>Keep progress, expenditure and blockers current. Your saved reports feed the Secretary’s portfolio overview.</p><Link to={`${homePath}/projects`}>Go to my projects<Icon name="arrow" size={16} /></Link></section><ProjectActions projects={data.projects} /></div><ReportingNote />
    </>}
  </div>;
}
