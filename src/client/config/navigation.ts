import type { ModuleId } from '../../shared/contracts/dashboard';
import type { IconName } from '../components/ui/Icon';
export interface ModuleDefinition { id: ModuleId; title: string; icon: IconName; description: string; path: string }
export const MODULES: ModuleDefinition[] = [
  { id: 'country', title: 'Country at a Glance', icon: 'globe', description: 'The national picture', path: '/secretary/country' },
  { id: 'programs', title: 'Flagship Programs', icon: 'flag', description: 'Delivery by program', path: '/secretary/programs' },
  { id: 'regions', title: 'Regional View', icon: 'map', description: 'Performance across states', path: '/secretary/regions' },
  { id: 'projects', title: 'Projects', icon: 'road', description: 'Every project, in focus', path: '/secretary/projects' },
  { id: 'finance', title: 'Finance', icon: 'wallet', description: 'Spend and cost outlook', path: '/secretary/finance' },
  { id: 'meetings', title: 'Meetings & Directives', icon: 'calendar', description: 'Reviews and follow-through', path: '/secretary/meetings' },
];
export const moduleTitle = (id: ModuleId) => MODULES.find(m => m.id === id)?.title ?? 'Portfolio';
export const workspaceNavigation = (isProjectManager: boolean) => MODULES.map(module => ({ ...module, path: isProjectManager ? module.path.replace('/secretary','/project-manager') : module.path, title: isProjectManager && module.id === 'country' ? 'My Portfolio' : isProjectManager && module.id === 'projects' ? 'My Projects' : module.title }));
export const workspacePageTitle = (pathname: string) => {
  const pm = pathname.startsWith('/project-manager');
  if (/\/projects\/PRJ-\d{3}\/update$/.test(pathname)) return 'Update Project';
  return workspaceNavigation(pm).find(module => module.path === pathname.replace(/\/$/, ''))?.title ?? (pm ? 'Dashboard' : 'Home');
};
