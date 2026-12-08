import { useWorkspace } from '../workspace/WorkspaceContext';
import { ResourceState } from '../../components/ui/ResourceState';
import { MetricCards, PortfolioHeading, ReportingNote } from '../portfolio/PortfolioUi';
import { usePortfolio } from '../portfolio/usePortfolio';
import { ProjectDirectory } from './ProjectDirectory';

export function ProjectsPage() {
  const { isProjectManager } = useWorkspace();
  const resource = usePortfolio(), data = resource.data;
  return <div data-testid="projects-page"><PortfolioHeading eyebrow="THE DELIVERY REGISTER" title={isProjectManager ? 'My Projects' : 'Projects'} description="Every road. Every milestone. The details behind the national picture." context={data?.context} intent="priorities" />
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <><MetricCards items={[{ label: 'Projects monitored', value: data.metrics.projectCount, detail: `${data.metrics.stateCount} states · ${data.metrics.programCount} programs`, icon: 'road' }, { label: 'At Risk', value: data.metrics.atRisk, detail: 'Intervention may be required', icon: 'shield', tone: 'risk' }, { label: 'To Watch', value: data.metrics.toWatch, detail: 'Keep emerging issues in view', icon: 'clock', tone: 'gold' }, { label: 'Completed', value: data.projects.filter(project => project.actualProgress === 100).length, detail: 'Reached 100% physical progress', icon: 'check', tone: 'green' }]} /><ProjectDirectory projects={data.projects} /><ReportingNote /></>}
  </div>;
}
