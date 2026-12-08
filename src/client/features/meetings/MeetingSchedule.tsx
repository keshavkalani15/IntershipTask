import { useState } from 'react';
import type { PortfolioMeeting } from '../../../shared/contracts/portfolio';
import { Icon } from '../../components/ui/Icon';
import { dateLabel } from '../../lib/formatters';
import { EmptyResults, ProjectName, SectionCard } from '../portfolio/PortfolioUi';
import styles from '../portfolio/Portfolio.module.css';

const datePart = (value: string, option: 'day' | 'month') => new Intl.DateTimeFormat('en-IN', { [option]: option === 'day' ? '2-digit' : 'short', timeZone: 'Asia/Kolkata' }).format(new Date(value));
const time = (value: string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(value));

export function MeetingSchedule({ meetings, reportingDate }: { meetings: PortfolioMeeting[]; reportingDate: string }) {
  const [mode, setMode] = useState('Scheduled'), [selectedId, setSelectedId] = useState('');
  const visible = meetings.filter(meeting => mode === 'All' || meeting.status === mode);
  const selected = visible.find(meeting => meeting.id === selectedId) ?? visible[0];
  return <div className={styles.meetingGrid}><SectionCard title="Review calendar" subtitle="Reporting-period meetings and the projects on the agenda."><div className={styles.toolbar}><div className={styles.segment} aria-label="Meeting status">{['Scheduled', 'Completed', 'All'].map(status => <button key={status} aria-pressed={mode === status} onClick={() => setMode(status)}>{status}<span>{meetings.filter(meeting => status === 'All' || meeting.status === status).length}</span></button>)}</div></div>
    <div className={styles.meetingList} role="group" aria-label="Meeting schedule">{visible.map(meeting => <button key={meeting.id} className={styles.meetingCard} aria-pressed={selected?.id === meeting.id} onClick={() => setSelectedId(meeting.id)}><span className={styles.dateTile}><strong>{datePart(meeting.scheduledAt, 'day')}</strong><small>{datePart(meeting.scheduledAt, 'month')}</small></span><div><span className={styles.meetingMeta}>{meeting.scheduledAt.slice(0, 10) === reportingDate ? 'REPORTING DAY' : dateLabel(meeting.scheduledAt, true)}<i />{time(meeting.scheduledAt)} IST</span><h3>{meeting.title}</h3><p>{meeting.projects.length} linked projects · Chaired by {meeting.chairRole}</p></div><Icon name="chevron" size={17} /></button>)}</div>{!visible.length && <EmptyResults onReset={() => setMode('All')} />}
  </SectionCard><section className={styles.agendaCard} aria-label="Selected meeting agenda">{selected ? <><span className={styles.featureKicker}><Icon name="calendar" size={16} />MEETING BRIEF</span><span className={styles.agendaStatus}>{selected.status}</span><h2>{selected.title}</h2><p className={styles.agendaTime}>{dateLabel(selected.scheduledAt, true)} · {time(selected.scheduledAt)} IST</p><div className={styles.agendaRule} /><h3>On the agenda</h3><p>{selected.agenda}</p><h3>Projects for review <span>{selected.projects.length}</span></h3><div className={styles.agendaProjects}>{selected.projects.length ? selected.projects.map(project => <ProjectName key={project.id} project={project} />) : <p>No projects linked to this meeting.</p>}</div><div className={styles.agendaFoot}><Icon name="shield" size={13} />Chair: {selected.chairRole} · {selected.id}</div></> : <><span className={styles.featureKicker}>MEETING BRIEF</span><h2>No meeting selected</h2><p>Choose another status to see available reviews.</p></>}</section></div>;
}
