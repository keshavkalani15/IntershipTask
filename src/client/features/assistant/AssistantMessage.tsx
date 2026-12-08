import type { AssistantResponse } from '../../../shared/contracts/dashboard';
import { Icon } from '../../components/ui/Icon';
import { dateLabel } from '../../lib/formatters';
import { useWorkspace } from '../workspace/WorkspaceContext';
import styles from './Assistant.module.css';

export function AssistantMessage({ answer }: { answer: AssistantResponse }) {
  const { openPanel } = useWorkspace();
  return <article className={styles.answer} aria-label="Assistant reply">
    <div className={styles.answerLabel}><Icon name="spark" size={14} /><span>ASSISTANT</span><small>{dateLabel(answer.context.reportingDate, true)}</small></div>
    <h3>{answer.title}</h3><p className={styles.introduction}>{answer.introduction}</p>
    <ul className={styles.facts}>{answer.facts.map((fact, index) => <li key={index}>{fact}</li>)}</ul>
    {answer.projects.length > 0 && <details className={styles.sources}><summary>Source projects <span>{answer.projects.length}</span></summary><div>{answer.projects.map(project => <button key={project.id} onClick={() => openPanel({ kind: 'project', id: project.id, label: project.name })}><strong>{project.name}</strong><span>{project.id} · {project.state} · Open project brief →</span></button>)}</div></details>}
  </article>;
}
