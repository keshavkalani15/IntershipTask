import type { ProjectBrief, ReportingContext } from './dashboard';
export const BLOCKER_SEVERITIES = ['None', 'Medium', 'High', 'Critical'] as const;
export interface ReportValues {
  actualProgress: number; spendCr: number; forecastCr: number;
  blockerSeverity: typeof BLOCKER_SEVERITIES[number]; safetyHold: boolean;
  issue: string; action: string; actionDueDate: string | null; completedDate: string | null;
}
export interface ReportSubmission extends ReportValues { version: number; reportingDate: string; note: string }
export interface ReportHistoryEntry { id: string; reportingDate: string; version: number; author: string; submittedAt: string; note: string; before: ReportValues; after: ReportValues }
export interface ProjectReportResponse { context: ReportingContext; project: ProjectBrief; values: ReportValues; version: number; startDate: string; history: ReportHistoryEntry[] }
export type ReportErrors = Partial<Record<keyof ReportSubmission, string>>;
const date = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function validateReport(value: unknown): { data: ReportSubmission | null; errors: ReportErrors } {
  const errors: ReportErrors = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { data: null, errors: { note: 'Enter valid reporting information.' } };
  const input = value as Record<string, unknown>;
  const keys = ['actualProgress', 'spendCr', 'forecastCr', 'blockerSeverity', 'safetyHold', 'issue', 'action', 'actionDueDate', 'completedDate', 'version', 'reportingDate', 'note'];
  if (Object.keys(input).some(key => !keys.includes(key))) errors.note = 'Only reporting fields may be changed.';
  for (const key of ['actualProgress', 'spendCr', 'forecastCr'] as const) if (typeof input[key] !== 'number' || !Number.isFinite(input[key]) || input[key] < 0 || input[key] > (key === 'actualProgress' ? 100 : 1e9)) errors[key] = key === 'actualProgress' ? 'Enter progress between 0 and 100.' : 'Enter a valid non-negative amount.';
  if (!errors.forecastCr && !errors.spendCr && (input.forecastCr as number) < (input.spendCr as number)) errors.forecastCr = 'Forecast final cost cannot be below actual spend.';
  if (!(BLOCKER_SEVERITIES as readonly unknown[]).includes(input.blockerSeverity)) errors.blockerSeverity = 'Choose a blocker severity.';
  if (typeof input.safetyHold !== 'boolean') errors.safetyHold = 'Choose a valid safety-hold status.';
  for (const [key, min, max] of [['issue', 3, 1500], ['action', 0, 1000], ['note', 10, 1000]] as const) if (typeof input[key] !== 'string' || input[key].trim().length < min || input[key].length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(input[key])) errors[key] = key === 'note' ? 'Explain the update in 10–1,000 characters.' : `Use ${min}–${max} characters.`;
  if (!Number.isInteger(input.version) || (input.version as number) < 0) errors.version = 'Reload the latest report before saving.';
  if (!date(input.reportingDate)) errors.reportingDate = 'Choose a valid reporting date.';
  if (input.actionDueDate !== null && !date(input.actionDueDate)) errors.actionDueDate = 'Enter a valid action due date.';
  if (input.completedDate !== null && !date(input.completedDate)) errors.completedDate = 'Enter a valid completion date.';
  if (input.actualProgress === 100 && !input.completedDate) errors.completedDate = 'Enter the completion date for a finished project.';
  if (input.actualProgress !== 100 && input.completedDate !== null) errors.completedDate = 'Completion date applies only at 100% progress.';
  if (date(input.completedDate) && date(input.reportingDate) && (input.completedDate as string) > (input.reportingDate as string)) errors.completedDate = 'Completion cannot be after the reporting date.';
  return { data: Object.keys(errors).length ? null : { ...(input as unknown as ReportSubmission), issue: (input.issue as string).trim(), action: (input.action as string).trim(), note: (input.note as string).trim() }, errors };
}
