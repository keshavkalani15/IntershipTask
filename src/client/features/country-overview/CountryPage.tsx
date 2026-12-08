import { AssignedPrograms } from './components/AssignedPrograms';
import { Link } from 'react-router';
import type { CountryResponse } from '../../../shared/contracts/country';
import { Icon } from '../../components/ui/Icon';
import { ResourceState } from '../../components/ui/ResourceState';
import { dateLabel, number } from '../../lib/formatters';
import { useApiResource } from '../../lib/useApiResource';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { CountrySection } from './components/CountrySection';
import { FlagshipPrograms } from './components/FlagshipPrograms';
import { NationalMetrics } from './components/NationalMetrics';
import { ProgramTable } from './components/ProgramTable';
import { RegionalView } from './components/RegionalView';
import styles from './Country.module.css';

export function CountryPage() {
  const { refreshVersion, apiBase, homePath, isProjectManager } = useWorkspace();
  const resource = useApiResource<CountryResponse>(`${apiBase}/country`, refreshVersion);
  const data = resource.data;
  return <div className={styles.page} data-testid="country-overview"><header className={styles.pageHeading}><div><div className={styles.eyebrow}>{isProjectManager ? 'ASSIGNED DELIVERY OVERVIEW' : 'NATIONAL DELIVERY OVERVIEW'}</div><h1>{isProjectManager ? 'My Portfolio' : 'Country at a Glance'}<span>.</span></h1><p>{data ? `${data.metrics.projectCount} projects · ${data.metrics.stateCount} states · ${data.metrics.programCount} programs · ${number(data.totalLengthKm)} km` : 'Your national road and highway portfolio.'}</p></div><div className={styles.headingActions}>{data && <span><Icon name="calendar" size={14} />As of {dateLabel(data.context.reportingDate, true)}</span>}<Link to={homePath}><Icon name="arrow" size={14} />Home</Link></div></header>
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <><NationalMetrics metrics={data.metrics} /><div className={`${styles.overviewGrid} ${isProjectManager ? styles.managerGrid : ''}`}><CountrySection letter="A" title="Overarching view" subtitle={`${data.programs.length} ${data.programs.length === 1 ? 'program' : 'programs'} · ranked by risk, then budget`} intent="country-overall">{isProjectManager && data.programs.length <= 3 ? <AssignedPrograms programs={data.programs} /> : <ProgramTable programs={data.programs} />}</CountrySection><CountrySection letter="B" title="Flagship programs" subtitle="Strategic categories and leading schemes" intent="country-flagship"><FlagshipPrograms categories={data.flagshipCategories} schemes={data.schemes} assignedOnly={isProjectManager} /></CountrySection><CountrySection letter="C" title="Regional view" subtitle="Where delivery needs a closer look" intent="country-regional"><RegionalView states={data.states} northEast={data.northEast} assignedOnly={isProjectManager} /></CountrySection></div><p className={styles.pageNote}><Icon name="shield" size={12} />Fictional sample data · Progress is length-weighted · Mini-view figures are rounded; open a row for exact values.</p></>}
  </div>;
}
