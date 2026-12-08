import { Link } from 'react-router';
import type { ProjectBrief } from '../../../shared/contracts/dashboard';
import { HealthBadge } from '../../components/ui/HealthBadge';
import { Icon } from '../../components/ui/Icon';
import { ProjectName, SectionCard } from '../portfolio/PortfolioUi';
import { useWorkspace } from '../workspace/WorkspaceContext';
import styles from './Manager.module.css';

export function ProjectActions({ projects }: { projects: ProjectBrief[] }) {
  const { homePath } = useWorkspace();
  // The portfolio API already ranks At Risk before To Watch projects.
  const attention = projects.filter(project => project.health !== 'On Track');
  const visible = attention.slice(0, 3);
  return <div className={styles.actionSummary} data-testid="manager-action-summary"><SectionCard title="Projects needing action" subtitle={attention.length ? `${attention.length} ${attention.length === 1 ? 'project needs' : 'projects need'} a closer look.` : 'Keep the next delivery decision in focus.'}>
    {visible.length ? <ul className={styles.actionList}>{visible.map(project => <li key={project.id} data-action-project={project.id}>
      <div className={styles.actionHeading}><ProjectName project={project} /><HealthBadge health={project.health} /></div>
      <p className={styles.actionIssue}>{project.issue}</p>
      <div className={styles.actionFooter}><span>{project.safetyHold ? 'Safety hold' : project.overdueDays ? `${project.overdueDays} days overdue` : project.health === 'At Risk' ? 'Review recovery actions' : 'Monitor emerging issues'}</span><Link to={`${homePath}/projects/${project.id}/update`}>Update report<Icon name="arrow" size={13} /></Link></div>
    </li>)}</ul> : <div className={styles.actionEmpty}><Icon name={projects.length ? 'check' : 'road'} size={25} /><strong>{projects.length ? 'No projects currently need attention' : 'No projects assigned yet'}</strong><p>{projects.length ? 'Your assigned projects are On Track in this reporting snapshot.' : 'Assigned projects will appear here when they need attention.'}</p></div>}
    <div className={styles.actionSummaryFooter}><span>{attention.length > 3 ? `Showing 3 of ${attention.length}` : `${projects.length} assigned ${projects.length === 1 ? 'project' : 'projects'}`}</span><Link to={`${homePath}/projects`}>View all projects<Icon name="arrow" size={13} /></Link></div>
  </SectionCard></div>;
}
