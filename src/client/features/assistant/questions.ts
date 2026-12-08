import type { AssistantIntent } from '../../../shared/contracts/dashboard';
export const QUESTIONS: Array<{ id: AssistantIntent; short: string; question: string }> = [
  { id: 'priorities', short: 'What needs my attention?', question: 'What are the five most important matters requiring my attention today?' },
  { id: 'rajasthan', short: 'Summarise Rajasthan', question: 'Summarize the performance of all highway projects in Rajasthan.' },
  { id: 'costs', short: 'Where are costs rising?', question: 'Where are we seeing the highest cost overruns?' },
  { id: 'briefing', short: 'Draft a Minister’s briefing', question: 'Draft a note for the Minister on achievements, risks and actions required.' },
];
export function questionIntent(text: string): AssistantIntent | null {
  const query = text.trim().toLowerCase();
  if (/rajasthan/.test(query)) return 'rajasthan';
  if (/minister|briefing|draft|brief note/.test(query)) return 'briefing';
  if (/cost|budget|spend|finance|overrun/.test(query)) return 'costs';
  if (/attention|priorit|urgent|important|risk/.test(query)) return 'priorities';
  return null;
}
