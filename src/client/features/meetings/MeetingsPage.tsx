import { ResourceState } from '../../components/ui/ResourceState';
import { MetricCards, PortfolioHeading, ReportingNote } from '../portfolio/PortfolioUi';
import { usePortfolio } from '../portfolio/usePortfolio';
import { MeetingSchedule } from './MeetingSchedule';
import { DirectiveRegister } from './DirectiveRegister';

export function MeetingsPage() {
  const resource = usePortfolio(), data = resource.data;
  return <div data-testid="meetings-page"><PortfolioHeading eyebrow="REVIEWS THAT MOVE DELIVERY" title="Meetings & Directives" description="Turn the portfolio picture into a focused review — and keep the follow-through visible." context={data?.context} intent="briefing" />
    {resource.loading || resource.error || !data ? <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} /> : <>
      <MetricCards items={[{ label: 'Scheduled reviews', value: data.meetings.filter(meeting => meeting.status === 'Scheduled').length, detail: 'In the sample meeting calendar', icon: 'calendar' }, { label: 'Open actions', value: data.directives.filter(d => d.status !== 'Closed').length, detail: 'Open or in progress', icon: 'flag', tone: 'gold' }, { label: 'Overdue directives', value: data.directives.filter(d => d.overdueDays > 0).length, detail: 'Past due at the reporting cut-off', icon: 'clock', tone: 'risk' }, { label: 'Closed directives', value: data.directives.filter(d => d.status === 'Closed').length, detail: 'Recorded as closed in the dataset', icon: 'check', tone: 'green' }]} />
      <MeetingSchedule meetings={data.meetings} reportingDate={data.context.reportingDate} /><DirectiveRegister directives={data.directives} /><ReportingNote />
    </>}
  </div>;
}
