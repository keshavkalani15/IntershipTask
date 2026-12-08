import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { HomeResponse } from '../../../shared/contracts/dashboard';
import type { SafeUser } from '../../../shared/types';
import { getRoleLabel } from '../../../shared/roles';
import { BRANDING } from '../../config/branding';
import { workspaceNavigation, workspacePageTitle } from '../../config/navigation';
import { dateLabel } from '../../lib/formatters';
import { RoadEmblem } from '../branding/RoadEmblem';
import { Icon } from '../ui/Icon';
import styles from './AppShell.module.css';

interface Props {
  user: SafeUser; data: HomeResponse | null; refreshing: boolean; signingOut: boolean;
  onSignOut: () => void; onRefresh: () => void;
  onProject: (id: string) => void; children: ReactNode;
}
export function AppShell({ user, data, refreshing, signingOut, onSignOut, onRefresh, onProject, children }: Props) {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const sidebarRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    const update = () => { setIsMobile(query.matches); if (!query.matches) setMobileMenu(false); };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!mobileMenu) return;
    sidebarRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    const dismiss = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileMenu(false); };
    window.addEventListener('keydown', dismiss);
    return () => { window.removeEventListener('keydown', dismiss); menuRef.current?.focus(); };
  }, [mobileMenu]);
  const location = useLocation();
  const pageTitle = workspacePageTitle(location.pathname);
  const pm = user.role === 'project_manager';
  const homePath = pm ? '/project-manager' : '/secretary';
  const home = location.pathname === homePath;
  const modules = workspaceNavigation(pm);
  const moduleActive = (path: string) => location.pathname === path || location.pathname.startsWith(`${path}/`);
  const initials = user.name.split(/\s+/).slice(0, 2).map(s => s[0]).join('');
  return <div className={styles.shell}>
    <a className={styles.skip} href="#workspace-content">Skip to content</a>
    {mobileMenu && <button className={styles.scrim} aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
    <aside ref={sidebarRef} inert={isMobile && !mobileMenu} aria-hidden={isMobile && !mobileMenu ? true : undefined} className={`${styles.sidebar} ${mobileMenu ? styles.sidebarOpen : ''}`} aria-label="Main navigation" onKeyDown={event => {
      if (!isMobile || !mobileMenu || event.key !== 'Tab') return;
      const items = sidebarRef.current?.querySelectorAll<HTMLElement>('a, button');
      if (!items?.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus(); }
    }}>
      <Link to={homePath} className={styles.brand} onClick={() => setMobileMenu(false)}><RoadEmblem size={34} variant="on-dark" /><span>ROAD & HIGHWAY<strong>PROJECT MONITOR</strong></span></Link>
      <div className={styles.sideLabel}>{pm ? 'PROJECT DELIVERY WORKSPACE' : 'EXECUTIVE WORKSPACE'}</div>
      <nav className={styles.nav}>
        <Link className={`${styles.navItem} ${home ? styles.active : ''}`} to={homePath} aria-current={home ? 'page' : undefined} onClick={() => setMobileMenu(false)}><Icon name="home" size={18} />{pm ? 'Dashboard' : 'Home'}{home && <span className={styles.navActiveDot} />}</Link>
        {modules.map(module => <Link key={module.id} className={`${styles.navItem} ${moduleActive(module.path) ? styles.active : ''}`} aria-current={moduleActive(module.path) ? 'page' : undefined} to={module.path} onClick={() => setMobileMenu(false)}><Icon name={module.icon} size={18} />{module.title}</Link>)}
      </nav>
      <div className={styles.sideBottom}><div className={styles.sideNote}><Icon name="shield" size={17} /><div>Authorised workspace<span>{getRoleLabel(user.role)} · {pm ? 'Assigned projects' : 'National oversight'}</span></div></div><div className={styles.sidePrototype}>INTERVIEW ASSIGNMENT<span>Fictional project portfolio</span></div></div>
    </aside>
    <div className={styles.mainColumn}>
      <header className={styles.header}>
        <div className={styles.headerLeft}><button ref={menuRef} className={`${styles.iconButton} ${styles.mobileToggle}`} aria-label="Open navigation" aria-expanded={mobileMenu} onClick={() => setMobileMenu(s => !s)}><Icon name="menu" /></button><span className={styles.breadcrumb}>{pm ? 'Assigned projects' : 'National oversight'} <span>/</span> <strong>{pageTitle}</strong></span></div>
        <div className={styles.headerRight}>
          <span className={styles.sampleLabel}><span />Sample data</span>
          <button className={styles.iconButton} aria-label="Refresh reporting data" title="Refresh reporting data" onClick={onRefresh} disabled={refreshing}><Icon name="refresh" size={17} /></button>
          <details className={styles.notifications}><summary aria-label={`${data?.updates.length ?? 0} recent project updates`} title="Recent project updates"><Icon name="bell" size={19} />{Boolean(data?.updates.length) && <span className={styles.notificationDot} />}</summary><div className={styles.notificationPopover}><div className={styles.notificationTitle}><strong>Portfolio updates</strong><span>Since {dateLabel(data?.context.previousReportingDate)}</span></div>{data?.updates.length ? data.updates.map(update => <button key={update.id} onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); onProject(update.projectId); }}><span>{update.type} · {dateLabel(update.date)}</span><strong>{update.summary}</strong></button>) : <p>No updates for this reporting period.</p>}</div></details>
          <div className={styles.user}><span className={styles.avatar} aria-hidden="true">{initials}</span><div><strong>{user.name}</strong><span>{getRoleLabel(user.role)}</span></div></div>
          <button className={styles.iconButton} title="Sign out" aria-label={signingOut ? 'Signing out' : 'Sign out'} onClick={onSignOut} disabled={signingOut}><Icon name="logout" size={18} /></button>
        </div>
      </header>
      <main id="workspace-content" className={styles.content} tabIndex={-1}>{children}</main>
      <footer className={styles.footer}><span>{BRANDING.prototypeLabel} · Road & Highway Project Monitor</span><span>{data ? `Reporting cut-off: ${dateLabel(data.context.reportingDate, true)}` : 'Executive workspace'}</span></footer>
    </div>
  </div>;
}
