import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import type { HomeResponse } from '../../../shared/contracts/dashboard';
import { AppShell } from '../../components/app-shell/AppShell';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { useApiResource } from '../../lib/useApiResource';
import { useAuth } from '../auth/hooks/useAuth';
import { WorkspaceContext } from './WorkspaceContext';
import { usePanelNavigation } from './usePanelNavigation';
import { WorkspacePanels } from './WorkspacePanels';
import { workspacePageTitle } from '../../config/navigation';

export function WorkspaceLayout() {
  const { user, signOut } = useAuth();
  const isProjectManager = user?.role === 'project_manager';
  const homePath = isProjectManager ? '/project-manager' : '/secretary';
  const apiBase = `/api${homePath}`;
  const resource = useApiResource<HomeResponse>(`${apiBase}/home`);
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); document.getElementById('workspace-content')?.focus({ preventScroll: true }); }, [location.pathname]);
  const panels = usePanelNavigation(location.pathname);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const navigate = useNavigate();
  if (!user) return null;
  async function logout() {
    if (signingOut) return;
    setSigningOut(true); setSignOutError(null);
    try { const result = await signOut(); if (!result.ok) setSignOutError(result.message); else navigate('/login', { replace: true }); }
    finally { setSigningOut(false); }
  }
  const refresh = () => { resource.reload(); setRefreshVersion(n => n + 1); };
  return <WorkspaceContext.Provider value={{ resource, refreshVersion, refresh, apiBase, homePath, isProjectManager, openPanel: panels.openPanel }}><AppShell user={user} data={resource.data} refreshing={resource.loading} signingOut={signingOut} onSignOut={() => void logout()} onRefresh={refresh} onProject={id => panels.openPanel({ kind: 'project', id })}>
    {signOutError && <div style={{ marginBottom: 20 }}><InlineAlert variant="warning" message={signOutError} /></div>}
    {isProjectManager && <div className="workspace-scope-note">Assigned-project workspace <span>Only projects assigned to you are included in these reports.</span></div>}
    <Outlet />
  </AppShell><WorkspacePanels entries={panels.entries} pageTitle={workspacePageTitle(location.pathname)} onBack={panels.back} onClose={panels.close} /></WorkspaceContext.Provider>;
}
