import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkspacePanel } from './WorkspaceContext';

export interface PanelEntry { key: number; panel: WorkspacePanel; focus?: HTMLElement | null }
const identity = (panel: WorkspacePanel) => `${panel.kind}:${panel.kind === 'country-group' ? panel.groupKind : ''}:${panel.id}`;

export function usePanelNavigation(pathname: string) {
  const [entries, setEntries] = useState<PanelEntry[]>([]);
  const nextKey = useRef(0);
  useEffect(() => { setEntries([]); }, [pathname]);
  const openPanel = useCallback((panel: WorkspacePanel) => {
    const entry = { key: ++nextKey.current, panel };
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEntries(previous => {
      const current = previous.at(-1);
      if (current && identity(current.panel) === identity(panel)) return previous;
      return [...previous.map(item => item.key === current?.key ? { ...item, focus } : item), entry];
    });
  }, []);
  const back = useCallback(() => setEntries(previous => previous.slice(0, -1)), []);
  const close = useCallback(() => setEntries([]), []);
  return { entries, openPanel, back, close };
}
