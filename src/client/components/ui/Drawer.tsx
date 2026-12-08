import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import styles from './ReportingUi.module.css';
export function Drawer({ title, onClose, children, fillContent = false, onBack, backLabel = 'Back' }: { title: string; onClose: () => void; children: ReactNode; fillContent?: boolean; onBack?: () => void; backLabel?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); previous?.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={ref} className={`${styles.drawer} ${fillContent ? styles.drawerFill : ''}`} aria-labelledby={titleId} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => {
    if (e.target === e.currentTarget) { const rect = e.currentTarget.getBoundingClientRect(); if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onClose(); }
  }}>
    <div className={styles.drawerHeader}><div className={styles.drawerHeading}>{onBack ? <button type="button" className={styles.drawerBack} data-panel-back onClick={onBack} aria-label={backLabel} title={backLabel}><Icon name="arrow" size={14} /><span>{backLabel}</span></button> : <span className={styles.eyebrow}>PORTFOLIO WORKSPACE</span>}<h2 id={titleId}>{title}</h2></div><button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close panel" autoFocus><Icon name="close" /></button></div>
    <div className={styles.drawerContent}>{children}</div>
  </dialog>;
}
