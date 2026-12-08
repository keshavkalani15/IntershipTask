import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { BLOCKER_SEVERITIES, validateReport, type ProjectReportResponse, type ReportErrors, type ReportValues } from '../../../shared/contracts/project-report';
import { HealthBadge } from '../../components/ui/HealthBadge';
import { ResourceState } from '../../components/ui/ResourceState';
import { Icon } from '../../components/ui/Icon';
import { requestJson, HttpApiError } from '../../lib/api-client';
import { useApiResource } from '../../lib/useApiResource';
import { crore, dateLabel, number } from '../../lib/formatters';
import { PortfolioHeading, SectionCard } from '../portfolio/PortfolioUi';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { ReportHistoryList } from './ReportHistory';
import styles from './Report.module.css';

type Draft = Omit<ReportValues,'actualProgress'|'spendCr'|'forecastCr'> & { actualProgress: string; spendCr: string; forecastCr: string; note: string };
const draftOf = (report: ProjectReportResponse): Draft => ({ ...report.values,actualProgress:String(report.values.actualProgress),spendCr:String(report.values.spendCr),forecastCr:String(report.values.forecastCr),note:'' });
function ReportForm({ initial, id }: { initial: ProjectReportResponse; id: string }) {
  const { apiBase, homePath, refresh } = useWorkspace();
  const [report,setReport] = useState(initial), [draft,setDraft] = useState(() => draftOf(initial)), [errors,setErrors] = useState<ReportErrors>({});
  const [busy,setBusy] = useState(false), [message,setMessage] = useState<string|null>(null), [success,setSuccess] = useState(false), [conflict,setConflict] = useState(false);
  function change<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft(current => ({ ...current,[key]:value })); setErrors(current => ({ ...current,[key]:undefined })); setSuccess(false); }
  async function reload() {
    setBusy(true);setMessage(null);
    try { const latest=await requestJson<ProjectReportResponse>(`${apiBase}/projects/${id}/report`);setReport(latest);setDraft(draftOf(latest));setErrors({});setConflict(false);setSuccess(false); }
    catch(error) { setMessage(error instanceof Error ? error.message : 'Could not reload the report.'); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();if(busy)return;
    const parsed=validateReport({ ...draft,actualProgress:draft.actualProgress.trim()===''?NaN:Number(draft.actualProgress),spendCr:draft.spendCr.trim()===''?NaN:Number(draft.spendCr),forecastCr:draft.forecastCr.trim()===''?NaN:Number(draft.forecastCr),version:report.version,reportingDate:report.context.reportingDate });
    if(draft.completedDate && draft.completedDate<report.startDate) parsed.errors.completedDate='Completion cannot precede project start.';
    setErrors(parsed.errors);setMessage(null);setSuccess(false);
    if(!parsed.data || Object.keys(parsed.errors).length) { const field=Object.keys(parsed.errors)[0];requestAnimationFrame(()=>document.getElementById(`report-${field}`)?.focus());return; }
    setBusy(true);
    try { const saved=await requestJson<ProjectReportResponse>(`${apiBase}/projects/${id}/report`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(parsed.data)});setReport(saved);setDraft(draftOf(saved));setSuccess(true);setConflict(false);refresh(); }
    catch(error) { setMessage(error instanceof Error ? error.message : 'Your report could not be saved.');setConflict(error instanceof HttpApiError && error.status===409); }
    finally { setBusy(false); }
  }
  const fieldError=(key:keyof ReportErrors)=>errors[key]&&<span id={`error-${key}`} className={styles.fieldError}>{errors[key]}</span>;
  return <><div className={styles.projectHeading}><div><span>{report.project.id} · {report.project.state}</span><h2>{report.project.name.replace(/ - Demo [A-Z]$/,'')}</h2><p>{report.project.program} · {report.project.contractor}</p></div><HealthBadge health={report.project.health} /></div>
    {success&&<div className={styles.success} role="status"><Icon name="check" size={18} /><div><strong>Report saved</strong><p>Your updated figures are now available in the portfolio reports.</p></div></div>}
    {message&&<div className={styles.error} role="alert"><p>{message}</p>{conflict&&<button disabled={busy} onClick={() => void reload()}>Reload latest values</button>}</div>}
    <div className={styles.reportGrid}><SectionCard title="Submit a project report" subtitle={`Reporting cut-off: ${dateLabel(report.context.reportingDate,true)}. Health is calculated from the reported values.`}><form className={styles.form} onSubmit={submit} noValidate>
      <fieldset disabled={busy}><legend>Delivery & expenditure</legend><div className={styles.fieldGrid}>
        {([['actualProgress','Actual progress (%)',100],['spendCr','Actual spend (₹ crore)',1e9],['forecastCr','Forecast final cost (₹ crore)',1e9]] as const).map(([key,label,max])=><label className={styles.field} key={key} htmlFor={`report-${key}`}><span>{label}</span><input id={`report-${key}`} type="number" inputMode="decimal" min="0" max={max} step="0.01" value={draft[key]} onChange={event=>change(key,event.target.value)} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key]?`error-${key}`:undefined} />{fieldError(key)}</label>)}
        <label className={styles.field} htmlFor="report-completedDate"><span>Completion date <small>when progress is 100%</small></span><input id="report-completedDate" type="date" min={report.startDate} max={report.context.reportingDate} value={draft.completedDate??''} onChange={event=>change('completedDate',event.target.value||null)} aria-invalid={Boolean(errors.completedDate)} aria-describedby={errors.completedDate?'error-completedDate':undefined} />{fieldError('completedDate')}</label>
      </div></fieldset>
      <fieldset disabled={busy}><legend>Blockers & next actions</legend><div className={styles.fieldGrid}><label className={styles.field} htmlFor="report-blockerSeverity"><span>Blocker severity</span><select id="report-blockerSeverity" value={draft.blockerSeverity} onChange={event=>change('blockerSeverity',event.target.value as Draft['blockerSeverity'])}>{BLOCKER_SEVERITIES.map(value=><option key={value}>{value}</option>)}</select>{fieldError('blockerSeverity')}</label><label className={styles.checkbox}><input id="report-safetyHold" type="checkbox" checked={draft.safetyHold} onChange={event=>change('safetyHold',event.target.checked)} /><span>Safety hold in effect<small>Included in the calculated project health.</small></span></label></div>
      <label className={styles.field} htmlFor="report-issue"><span>Current issue / status note</span><textarea id="report-issue" rows={3} maxLength={1500} value={draft.issue} onChange={event=>change('issue',event.target.value)} aria-invalid={Boolean(errors.issue)} aria-describedby={errors.issue?'error-issue':undefined} />{fieldError('issue')}</label>
      <label className={styles.field} htmlFor="report-action"><span>Recommended next action <small>optional</small></span><textarea id="report-action" rows={2} maxLength={1000} value={draft.action} onChange={event=>change('action',event.target.value)} />{fieldError('action')}</label>
      <label className={styles.field} htmlFor="report-actionDueDate"><span>Action due date <small>optional</small></span><input id="report-actionDueDate" type="date" value={draft.actionDueDate??''} onChange={event=>change('actionDueDate',event.target.value||null)} />{fieldError('actionDueDate')}</label></fieldset>
      <fieldset disabled={busy}><legend>Update summary</legend><label className={styles.field} htmlFor="report-note"><span>What changed, and why?</span><textarea id="report-note" rows={3} maxLength={1000} placeholder="Explain this reporting update for the review history…" value={draft.note} onChange={event=>change('note',event.target.value)} aria-invalid={Boolean(errors.note)} aria-describedby={errors.note?'error-note':undefined} />{fieldError('note')}<small>10–1,000 characters. Recorded with your name and the submission time.</small></label></fieldset>
      <div className={styles.formFooter}><Link to={`${homePath}/projects`}>Back to My Projects</Link><button type="submit" disabled={busy||conflict}>{busy?'Saving…':'Save report'}<Icon name="arrow" size={15} /></button></div>
    </form></SectionCard><aside><SectionCard title="Reporting baseline" subtitle="The reference values for this project."><dl className={styles.baseline}><div><dt>Planned progress</dt><dd>{number(report.project.plannedProgress)}%</dd></div><div><dt>Approved budget</dt><dd>{crore(report.project.budgetCr)}</dd></div><div><dt>Target completion</dt><dd>{dateLabel(report.project.targetDate,true)}</dd></div><div><dt>Current health</dt><dd><HealthBadge health={report.project.health} /></dd></div></dl></SectionCard><SectionCard title="Reporting history" subtitle="Latest 50 recorded updates."><ReportHistoryList entries={report.history} /></SectionCard></aside></div>
  </>;
}
export function ProjectUpdatePage() {
  const { projectId='' }=useParams();const { apiBase }=useWorkspace();
  const resource=useApiResource<ProjectReportResponse>(`${apiBase}/projects/${encodeURIComponent(projectId)}/report`);
  return <div data-testid="project-update-page"><PortfolioHeading eyebrow="PROJECT REPORTING" title="Update Project" description="Record delivery progress, financial figures and the next steps for your assigned project." context={resource.data?.context} />{resource.loading||resource.error||!resource.data?<ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload} />:<ReportForm key={projectId} id={projectId} initial={resource.data} />}</div>;
}
