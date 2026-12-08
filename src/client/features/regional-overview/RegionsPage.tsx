import { useState } from 'react';
import type { PortfolioResponse } from '../../../shared/contracts/portfolio';
import { HealthBadge } from '../../components/ui/HealthBadge';
import { Icon } from '../../components/ui/Icon';
import { ResourceState } from '../../components/ui/ResourceState';
import { crore, number } from '../../lib/formatters';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { usePortfolio } from '../portfolio/usePortfolio';
import { EmptyResults, HealthSplit, MetricCards, PortfolioHeading, ProgressMeter, ReportingNote, SearchField, SectionCard } from '../portfolio/PortfolioUi';
import styles from '../portfolio/Portfolio.module.css';

function StateDirectory({ data, region, onRegion }: { data: PortfolioResponse; region: string; onRegion: (region: string) => void }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('attention');
  const { openPanel } = useWorkspace();
  const states = data.states.filter(state => (!region || state.region === region) && state.label.toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === 'name') states.sort((a, b) => a.label.localeCompare(b.label));
  if (sort === 'progress') states.sort((a, b) => a.metrics.actualProgress - b.metrics.actualProgress);
  return <SectionCard title="State delivery directory" subtitle="A clearer view of local delivery, from the national picture.">
    <div className={styles.toolbar}><SearchField label="Search states" placeholder="Find a state…" value={query} onChange={setQuery} /><label className={styles.selectLabel}>Region<select value={region} onChange={event => onRegion(event.target.value)}><option value="">All regions</option>{data.regions.map(item => <option key={item.id} value={item.label}>{item.label}</option>)}</select></label><label className={styles.selectLabel}>Sort by<select value={sort} onChange={event => setSort(event.target.value)}><option value="attention">Attention first</option><option value="name">State name</option><option value="progress">Lowest progress</option></select></label><span className={styles.resultCount}>{states.length} states</span></div>
    <div className={styles.stateGrid}>{states.map(state => <button className={styles.stateCard} key={state.id} aria-label={`Explore state ${state.label}`} onClick={() => openPanel({ kind: 'country-group', groupKind: 'state', id: state.id, label: state.label })}><div className={styles.stateCardTop}><span>{state.region}{state.isNorthEast && <i>NE</i>}</span><Icon name="arrow" size={15} /></div><div className={styles.stateTitle}><h3>{state.label}</h3><HealthBadge health={state.health} /></div><p>{state.metrics.projectCount} projects · {state.metrics.programCount} programs</p><ProgressMeter actual={state.metrics.actualProgress} planned={state.metrics.plannedProgress} /><HealthSplit group={state} /><div className={styles.stateFooter}><span>Actual spend<strong>{crore(state.metrics.spendCr)}</strong></span><span>Approved budget<strong>{crore(state.metrics.budgetCr)}</strong></span></div></button>)}</div>
    {!states.length && <EmptyResults onReset={() => { setQuery(''); onRegion(''); }} />}
  </SectionCard>;
}

export function RegionsPage() {
  const resource = usePortfolio(), data = resource.data;
  const [region, setRegion] = useState('');
  const { openPanel, isProjectManager } = useWorkspace();
  const northEast = data?.regions.find(group => group.id === 'north-east');
  const focusRegion = northEast ?? (isProjectManager ? data?.regions[0] : undefined);
  return <div data-testid="regions-page"><PortfolioHeading eyebrow="DELIVERY ACROSS THE COUNTRY" title="Regional View" description="Every region has a different story. See where progress needs a closer look." context={data?.context} intent="country-regional" />
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <>
      <MetricCards items={[{ label: 'States in view', value: data.states.length, detail: `${data.regions.length} reporting regions`, icon: 'map' }, { label: 'States at risk', value: data.states.filter(state => state.metrics.atRisk > 0).length, detail: 'With at least one At Risk project', icon: 'shield', tone: 'risk' }, { label: 'North-East projects', value: northEast?.metrics.projectCount ?? 0, detail: `${northEast?.metrics.stateCount ?? 0} states in the portfolio`, icon: 'road', tone: 'green' }, { label: isProjectManager ? 'Assigned progress' : 'National progress', value: `${number(data.metrics.actualProgress)}%`, detail: `${number(data.metrics.plannedProgress)}% planned · length-weighted`, icon: 'flag', tone: 'gold' }]} />
      <div className={styles.regionalGrid}><section className={styles.northEastFeature}><div className={styles.featureContour} aria-hidden="true" /><span className={styles.featureKicker}><Icon name="map" size={17} />{northEast ? 'NORTH-EAST IN FOCUS' : 'YOUR REGIONAL COVERAGE'}</span><h2>Closer connections.<br /><em>Stronger delivery.</em></h2><p>{northEast ? 'A dedicated perspective on access, resilience and progress across the North-East.' : 'Delivery performance across the states in your assigned portfolio.'}</p>{focusRegion && <><div className={styles.featureNumbers}><div><strong>{focusRegion.metrics.projectCount}</strong><span>projects</span></div><div><strong>{focusRegion.metrics.atRisk}</strong><span>at risk</span></div><div><strong>{number(focusRegion.metrics.actualProgress)}%</strong><span>actual progress</span></div></div><button onClick={() => northEast ? openPanel({ kind: 'country-group', groupKind: 'region', id: 'north-east', label: 'North-East' }) : setRegion(focusRegion.label)}>{northEast ? 'Explore North-East projects' : `View ${focusRegion.label} states`}<Icon name="arrow" size={16} /></button></>}</section>
        <SectionCard title="Regional delivery" subtitle="Actual progress with a marker for planned progress."><div className={styles.regionBars}>{data.regions.map(group => <button key={group.id} className={styles.regionBar} aria-pressed={region === group.label} onClick={() => setRegion(region === group.label ? '' : group.label)}><div><strong>{group.label}</strong><span>{group.metrics.projectCount} projects · {group.metrics.atRisk} at risk</span></div><ProgressMeter compact actual={group.metrics.actualProgress} planned={group.metrics.plannedProgress} /><Icon name="chevron" size={14} /></button>)}</div></SectionCard></div>
      <StateDirectory data={data} region={region} onRegion={setRegion} /><ReportingNote />
    </>}
  </div>;
}
