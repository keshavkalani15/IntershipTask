import { useWorkspace } from '../workspace/WorkspaceContext';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ASSISTANT_QUESTION_LIMIT } from '../../../shared/contracts/assistant';
import type { AssistantIntent, AssistantResponse } from '../../../shared/contracts/dashboard';
import { Icon } from '../../components/ui/Icon';
import { ResourceState } from '../../components/ui/ResourceState';
import { useApiResource } from '../../lib/useApiResource';
import { AssistantMessage } from './AssistantMessage';
import { useAssistantChat } from './useAssistantChat';
import styles from './Assistant.module.css';

const suggestions: Record<AssistantIntent, string[]> = {
  'country-overall': ['Why are projects at risk?', 'What is the national budget?', 'Summarise Assam'],
  'country-flagship': ['Summarise Bharatmala', 'What is the budget for Green Highways?', 'Which programs need attention?'],
  'country-regional': ['How is the North-East progressing?', 'What is the budget for Assam?', 'Which states need attention?'],
  priorities: ['Why are projects at risk?', 'Summarise Rajasthan', 'What is the national budget?'],
  rajasthan: ['What about its budget?', 'Why are its projects at risk?', 'How is the North-East progressing?'],
  costs: ['What is the national budget?', 'What is the budget for Assam?', 'Which projects need attention?'],
  briefing: ['Which projects need attention?', 'What is the national progress?', 'Summarise Rajasthan'],
};

export function AssistantAnswer({ intent }: { intent: AssistantIntent }) {
  const { apiBase, isProjectManager } = useWorkspace();
  const { data, loading, error, reload } = useApiResource<AssistantResponse>(`${apiBase}/assistant/${intent}`);
  const chat = useAssistantChat(intent);
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();
  useEffect(() => {
    if (chat.turns.length || chat.pending || chat.error) log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [chat.turns.length, chat.pending, chat.error]);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || chat.pending) return;
    void chat.send(draft);
    setDraft('');
  }
  if (loading || error || !data) return <ResourceState loading={loading} error={error} onRetry={reload} />;
  return <div className={styles.conversation}>
    <div ref={log} className={styles.messages} role="log" aria-label="Assistant conversation" aria-live="polite" aria-relevant="additions" tabIndex={0}>
      <AssistantMessage answer={data} />
      {chat.turns.map((turn, index) => <div className={styles.turn} key={index}><div className={styles.question}><span>YOU</span><p>{turn.question}</p></div><AssistantMessage answer={turn.response.answer} /></div>)}
      {(chat.pending || chat.error) && <div className={styles.question}><span>YOU</span><p>{chat.pending ?? chat.error?.question}</p></div>}
      {chat.pending && <p className={styles.pending} role="status"><span />Checking the reporting data…</p>}
      {chat.error && <div className={styles.error} role="alert"><p>{chat.error.message}</p><button type="button" onClick={() => void chat.send(chat.error!.question)}>Try again</button></div>}
    </div>
    <div className={styles.composer}>
      {!chat.turns.length && <div className={styles.suggestions} aria-label="Suggested follow-up questions">{(isProjectManager ? ['Which projects need attention?', 'What is the budget?', 'How is progress against plan?'] : suggestions[intent]).map(question => <button key={question} type="button" disabled={Boolean(chat.pending)} onClick={() => { void chat.send(question); input.current?.focus(); }}>{question}<Icon name="arrow" size={12} /></button>)}</div>}
      <form onSubmit={submit}>
        <label htmlFor={inputId}>Ask a follow-up question</label>
        <div className={styles.inputRow}><textarea ref={input} id={inputId} rows={2} value={draft} maxLength={ASSISTANT_QUESTION_LIMIT} placeholder="Ask about progress, budgets, risks or a state…" onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} aria-describedby={`${inputId}-hint`} /><button type="submit" aria-label="Send message" disabled={!draft.trim() || Boolean(chat.pending)}><Icon name="arrow" size={20} /></button></div>
        <div className={styles.inputHint} id={`${inputId}-hint`}><span>Enter to send · Shift + Enter for a new line</span><span>{draft.length}/{ASSISTANT_QUESTION_LIMIT}</span></div>
      </form>
      <p className={styles.demoNote}><span />Demo mode · Sample reporting data. No external AI connected.</p>
    </div>
  </div>;
}
