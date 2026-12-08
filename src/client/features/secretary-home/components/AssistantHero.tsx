import { useState, type FormEvent } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { QUESTIONS, questionIntent } from '../../assistant/questions';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import styles from '../Home.module.css';

export function AssistantHero() {
  const { openPanel } = useWorkspace();
  const [question, setQuestion] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  function ask(event: FormEvent) {
    event.preventDefault();
    const intent = questionIntent(question);
    if (!intent) { setMessage('This demo supports priorities, Rajasthan, costs and a Minister’s briefing. Try a suggested question below.'); return; }
    setMessage(null); openPanel({ kind: 'assistant', id: intent });
  }
  return <section className={styles.hero} aria-labelledby="assistant-title">
    <div className={styles.heroContour} aria-hidden="true"><svg viewBox="0 0 650 400" fill="none"><path d="M230 430C100 230 700 280 590-30M270 450C140 250 740 300 630-10M310 470C180 270 780 320 670 10M350 490C220 290 820 340 710 30M390 510C260 310 860 360 750 50" stroke="currentColor" strokeWidth="1" /></svg></div>
    <div className={styles.heroLabel}><span><Icon name="spark" size={16} /></span>YOUR PORTFOLIO, IN CONVERSATION<i>Demo assistant</i></div>
    <h2 id="assistant-title">A clearer picture.<br /><span>A more informed decision.</span></h2>
    <p className={styles.heroDescription}>Ask about progress, rising costs or the matters<br className={styles.desktopBreak} /> that need your attention.</p>
    <form className={styles.askForm} onSubmit={ask}><label className="sr-only" htmlFor="portfolio-question">Ask about your road project portfolio</label><Icon name="spark" size={18} /><input id="portfolio-question" value={question} maxLength={240} onChange={e => { setQuestion(e.target.value); setMessage(null); }} placeholder="What would you like to know?" /><button type="submit" aria-label="Ask the assistant" disabled={!question.trim()}><Icon name="arrow" size={19} /></button></form>
    {message && <p className={styles.questionMessage} role="status">{message}</p>}
    <div className={styles.suggestedLabel}>A FEW PLACES TO START</div><div className={styles.suggestions}>{QUESTIONS.map(item => <button key={item.id} title={item.question} onClick={() => { setMessage(null); openPanel({ kind: 'assistant', id: item.id }); }}><span>{item.short}</span><Icon name="arrow" size={14} /></button>)}</div>
    <div className={styles.heroFootnote}><span />Answers use your sample reporting data. No external AI connected.</div>
  </section>;
}
