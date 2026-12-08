import type { PortfolioResponse } from '../../../shared/contracts/portfolio';
import { useApiResource } from '../../lib/useApiResource';
import { useWorkspace } from '../workspace/WorkspaceContext';

export function usePortfolio() {
  const { refreshVersion, apiBase } = useWorkspace();
  return useApiResource<PortfolioResponse>(`${apiBase}/portfolio`, refreshVersion);
}
