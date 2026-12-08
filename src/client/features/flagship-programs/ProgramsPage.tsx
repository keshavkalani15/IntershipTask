import { useState } from 'react';
import type { CountryGroup } from '../../../shared/contracts/country';
import { HealthBadge } from '../../components/ui/HealthBadge';
import { Icon, type IconName } from '../../components/ui/Icon';
import { ResourceState } from '../../components/ui/ResourceState';
import { crore, number } from '../../lib/formatters';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { usePortfolio } from '../portfolio/usePortfolio';
import { EmptyResults, HealthSplit, MetricCards, PortfolioHeading, ProgressMeter, ReportingNote, SearchField, SectionCard } from '../portfolio/PortfolioUi';
import styles from '../portfolio/Portfolio.module.css';

function StrategicCategories({ groups }: { groups: CountryGroup[] }) {
  const { openPanel } = useWorkspace();
  const icons: IconName[] = ['road', 'shield', 'globe'];
  const captions = ['Connecting markets and communities', 'Strengthening access in strategic areas', 'Delivery through global partnerships'];
  return <div className={styles.categoryGrid}>{groups.map((group, index) => <button className={styles.categoryCard} key={group.id} aria-label={`Explore ${group.label}`} disabled={!group.metrics.projectCount} onClick={() => openPanel({ kind: 'country-group', groupKind: 'category', id: group.id, label: group.label })}>
    <div className={styles.categoryTop}><span><Icon name={icons[index] ?? 'flag'} size={21} /></span><span>{group.metrics.projectCount ? <HealthBadge health={group.health} /> : <small>No projects</small>}</span></div><h2>{group.label}</h2><p>{captions[index]}</p><ProgressMeter actual={group.metrics.actualProgress} planned={group.metrics.plannedProgress} /><HealthSplit group={group} /><div className={styles.categoryFooter}><span>{group.metrics.projectCount} projects · {crore(group.metrics.budgetCr)}</span><Icon name="arrow" size={16} /></div>
  </button>)}</div>;
}

function ProgramDirectory({ programs, schemes }: { programs: CountryGroup[]; schemes: CountryGroup[] }) {
  const [mode, setMode] = useState<'program' | 'scheme'>('program');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('attention');
  const { openPanel } = useWorkspace();
  const groups = (mode === 'program' ? programs : schemes).filter(group => `${group.label} ${group.id}`.toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === 'budget') groups.sort((a, b) => b.metrics.budgetCr - a.metrics.budgetCr);
  if (sort === 'progress') groups.sort((a, b) => a.metrics.actualProgress - b.metrics.actualProgress);
  return <SectionCard title="Delivery portfolio" subtitle="Compare health, physical progress and financial exposure.">
    <div className={styles.toolbar}><div className={styles.segment} aria-label="Portfolio grouping">{(['program', 'scheme'] as const).map(value => <button key={value} aria-pressed={mode === value} onClick={() => { setMode(value); setQuery(''); }}>{value === 'program' ? 'Programs' : 'Schemes'} <span>{value === 'program' ? programs.length : schemes.length}</span></button>)}</div><SearchField label="Search programs and schemes" value={query} onChange={setQuery} placeholder="Find a program or scheme…" /><label className={styles.selectLabel}>Sort by<select value={sort} onChange={event => setSort(event.target.value)}><option value="attention">Attention first</option><option value="budget">Largest budget</option><option value="progress">Lowest progress</option></select></label></div>
    {groups.length ? <div className={styles.tableScroll} tabIndex={0} aria-label="Program comparison table"><table className={styles.table}><caption className="sr-only">Programs and schemes with current reporting metrics</caption><thead><tr><th scope="col">{mode === 'program' ? 'Program' : 'Scheme'}</th><th scope="col">Coverage</th><th scope="col">Project health</th><th scope="col">Physical progress</th><th scope="col">Spend / budget</th><th scope="col">Forecast final cost</th><th scope="col"><span className="sr-only">Explore</span></th></tr></thead><tbody>{groups.map(group => <tr key={group.id}><th scope="row"><button className={styles.nameButton} aria-label={`Open ${mode} ${group.label}`} onClick={() => openPanel({ kind: 'country-group', groupKind: mode, id: group.id, label: group.label })}><strong>{group.label}</strong><span>{group.id}</span></button></th><td><strong>{group.metrics.projectCount} projects</strong><small>{group.metrics.stateCount} states</small></td><td><HealthSplit group={group} /></td><td><ProgressMeter compact actual={group.metrics.actualProgress} planned={group.metrics.plannedProgress} /></td><td><strong>{crore(group.metrics.spendCr)}</strong><small>of {crore(group.metrics.budgetCr)}</small></td><td>{crore(group.metrics.forecastCr)}</td><td><button className={styles.rowArrow} aria-label={`View projects in ${group.label}`} onClick={() => openPanel({ kind: 'country-group', groupKind: mode, id: group.id, label: group.label })}><Icon name="arrow" size={15} /></button></td></tr>)}</tbody></table></div> : <EmptyResults onReset={() => setQuery('')} />}
    <p className={styles.cardNote}>{groups.length} {mode === 'program' ? 'programs' : 'schemes'} shown · Categories and schemes overlap; their totals are not additive.</p>
  </SectionCard>;
}

export function ProgramsPage() {
  const resource = usePortfolio(), data = resource.data;
  return <div data-testid="programs-page"><PortfolioHeading eyebrow="STRATEGIC DELIVERY" title="Flagship Programs" description="The programs shaping the national road network. Every commitment, in view." context={data?.context} intent="country-flagship" />
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <>
      <MetricCards items={[{ label: 'Reporting programs', value: data.programs.length, detail: `${data.metrics.projectCount} projects across ${data.metrics.stateCount} states`, icon: 'flag' }, { label: 'Programs at risk', value: data.programs.filter(group => group.metrics.atRisk > 0).length, detail: 'Have at least one At Risk project', icon: 'shield', tone: 'risk' }, { label: 'Funding schemes', value: data.schemes.length, detail: 'Distinct scheme groupings', icon: 'globe', tone: 'green' }, { label: 'Approved investment', value: crore(data.metrics.budgetCr), detail: `${number(data.metrics.actualProgress)}% physical progress`, icon: 'wallet', tone: 'gold' }]} />
      <div className={styles.sectionIntro}><div><span className={styles.eyebrow}>STRATEGIC FOCUS</span><h2>Three perspectives. One national ambition.</h2></div><span>Explore a category to see its projects <Icon name="arrow" size={14} /></span></div>
      <StrategicCategories groups={data.categories} /><ProgramDirectory programs={data.programs} schemes={data.schemes} /><ReportingNote />
    </>}
  </div>;
}
