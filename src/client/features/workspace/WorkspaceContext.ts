import { createContext, useContext } from 'react';
import type { AssistantIntent, HomeResponse, ModuleId } from '../../../shared/contracts/dashboard';
import type { ApiResource } from '../../lib/useApiResource';
import type { CountryGroupKind } from '../../../shared/contracts/country';
export type WorkspacePanel = ({ kind: 'project'; id: string } | { kind: 'module'; id: ModuleId } | { kind: 'assistant'; id: AssistantIntent } | { kind: 'country-group'; groupKind: CountryGroupKind; id: string }) & { label?: string };
export interface Workspace { resource: ApiResource<HomeResponse>; refreshVersion: number; refresh: () => void; apiBase: string; homePath: string; isProjectManager: boolean; openPanel: (panel: WorkspacePanel) => void }
export const WorkspaceContext = createContext<Workspace | null>(null);
export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('Workspace provider is required.');
  return context;
}
