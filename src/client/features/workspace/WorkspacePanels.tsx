import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Drawer } from '../../components/ui/Drawer';
import { moduleTitle } from '../../config/navigation';
import { AssistantAnswer } from '../assistant/AssistantAnswer';
import { CountryGroupPanel } from '../country-overview/components/CountryGroupPanel';
import { ProjectBriefPanel } from '../project-brief/ProjectBriefPanel';
import { ModulePanel } from './ModulePanel';
import type { WorkspacePanel } from './WorkspaceContext';
import type { PanelEntry } from './usePanelNavigation';
import styles from './WorkspacePanels.module.css';

function panelTitle(panel: WorkspacePanel) {
  if (panel.kind === 'project') return 'Project decision brief';
  if (panel.kind === 'assistant') return 'Ask the assistant';
  if (panel.kind === 'country-group') return 'Performance detail';
  return moduleTitle(panel.id);
}

function PanelContent({ panel }: { panel: WorkspacePanel }) {
  if (panel.kind === 'project') return <ProjectBriefPanel id={panel.id} />;
  if (panel.kind === 'assistant') return <AssistantAnswer intent={panel.id} />;
  if (panel.kind === 'country-group') return <CountryGroupPanel kind={panel.groupKind} id={panel.id} />;
  return <ModulePanel id={panel.id} />;
}

/** Keep earlier views mounted so Back restores their local state and scroll position. */
function PanelView({ entry, active, children }: { entry: PanelEntry; active: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<HTMLElement, number>());
  useLayoutEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      const target = entry.focus;
      if (target?.isConnected && root.current?.contains(target)) target.focus({ preventScroll: true });
      else document.querySelector<HTMLButtonElement>('dialog[open] [data-panel-back]')?.focus({ preventScroll: true });
      for (const [element, top] of positions.current) if (element.isConnected) element.scrollTop = top;
    });
    return () => cancelAnimationFrame(frame);
  }, [active, entry.focus]);
  return <div ref={root} data-panel-view={entry.key} hidden={!active} className={`${styles.view} ${entry.panel.kind === 'assistant' ? styles.conversation : ''}`} onScrollCapture={event => {
    if (active && event.target instanceof HTMLElement) positions.current.set(event.target, event.target.scrollTop);
  }}>{children}</div>;
}

export function WorkspacePanels({ entries, pageTitle, onBack, onClose }: {
  entries: PanelEntry[]; pageTitle: string; onBack: () => void; onClose: () => void;
}) {
  const current = entries.at(-1);
  if (!current) return null;
  const previous = entries.at(-2)?.panel;
  const backLabel = `Back to ${previous ? previous.label ?? panelTitle(previous) : pageTitle}`;
  return <Drawer title={panelTitle(current.panel)} fillContent onBack={onBack} backLabel={backLabel} onClose={onClose}>
    {entries.map(entry => <PanelView key={entry.key} entry={entry} active={entry.key === current.key}><PanelContent panel={entry.panel} /></PanelView>)}
  </Drawer>;
}
