import type { ReactNode } from 'react';
import type { CountryAssistantIntent } from '../../../../shared/contracts/country';
import { Icon } from '../../../components/ui/Icon';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import styles from '../Country.module.css';

export function CountrySection({ letter, title, subtitle, intent, children }: {
  letter: string; title: string; subtitle: string; intent: CountryAssistantIntent; children: ReactNode;
}) {
  const { openPanel } = useWorkspace();
  return <section className={styles.sectionCard} aria-labelledby={`country-section-${letter}`}>
    <header className={styles.sectionHeader}><span className={styles.sectionLetter}>{letter}</span><div><h2 id={`country-section-${letter}`}>{title}</h2><p>{subtitle}</p></div></header>
    <div className={styles.sectionBody}>{children}</div>
    <button className={styles.askButton} aria-label={`Ask AI about ${title.toLowerCase()}`} onClick={() => openPanel({ kind: 'assistant', id: intent })}><Icon name="spark" size={15} />Ask AI for more details<Icon name="arrow" size={14} /></button>
  </section>;
}
