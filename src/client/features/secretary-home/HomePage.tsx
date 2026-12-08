import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { ResourceState } from '../../components/ui/ResourceState';
import { dateLabel } from '../../lib/formatters';
import { useAuth } from '../auth/hooks/useAuth';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { AssistantHero } from './components/AssistantHero';
import { AttentionList } from './components/AttentionList';
import { ModuleGrid } from './components/ModuleGrid';
import styles from './Home.module.css';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { resource } = useWorkspace();
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'Secretary';
  const data = resource.data;
  return <div data-testid="secretary-home"><div className={styles.pageHeading}><div><div className={styles.pageEyebrow}>YOUR EXECUTIVE BRIEF</div><h1>Welcome back, {firstName}<span>.</span></h1><p>The decisions ahead. The progress behind them.</p></div>{data && <div className={styles.reportingDate}><Icon name="calendar" size={15} /><div><span>REPORTING CUT-OFF</span><strong>{dateLabel(data.context.reportingDate, true)}</strong></div></div>}</div>
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <>
      <div className={styles.contextStrip}><span className={styles.contextIntro}><Icon name="clock" size={14} />Since {dateLabel(data.context.previousReportingDate)}</span><span><i className={styles.riskDot} /><strong>{data.changes.newlyAtRisk}</strong> moved to At Risk</span><span><i className={styles.healthyDot} /><strong>{data.changes.recovered}</strong> back on track</span><span><Icon name="check" size={13} /><strong>{data.changes.completed}</strong> completed</span><span className={styles.contextPeriod}>Reporting-period comparison</span></div>
      <div className={styles.mainGrid}><div className={styles.primaryColumn}><AssistantHero /><section className={styles.healthStrip} aria-labelledby="health-title"><div className={styles.healthIntro}><span className={styles.lightEyebrow}>PORTFOLIO PULSE</span><h2 id="health-title">{data.metrics.projectCount} projects. One view.</h2><button onClick={() => navigate('/secretary/projects')}>Explore project health<Icon name="arrow" size={13} /></button></div><div className={styles.healthNumbers}><div><span className={styles.healthyDot} /><strong>{data.metrics.onTrack}</strong><small>On Track</small></div><div><span className={styles.watchDot} /><strong>{data.metrics.toWatch}</strong><small>To Watch</small></div><div><span className={styles.riskDot} /><strong>{data.metrics.atRisk}</strong><small>At Risk</small></div></div></section><ModuleGrid metrics={data.modules} /></div><AttentionList projects={data.attention} total={data.metrics.atRisk} /></div>
      <div className={styles.pageNote}><Icon name="shield" size={13} /><span>Fictional assignment data · Values are calculated from the reporting snapshot. Suggested actions require review.</span></div>
    </>}
  </div>;
}
