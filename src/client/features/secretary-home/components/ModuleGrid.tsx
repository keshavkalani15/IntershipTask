import { Link } from 'react-router';
import type { ModuleMetric } from '../../../../shared/contracts/dashboard';
import { MODULES } from '../../../config/navigation';
import { Icon } from '../../../components/ui/Icon';
import { number } from '../../../lib/formatters';
import styles from '../Home.module.css';
export function ModuleGrid({ metrics }: { metrics: ModuleMetric[] }) {
  return <section aria-labelledby="explore-title" className={styles.modules}><div className={styles.modulesHeading}><div><span className={styles.lightEyebrow}>THE BIGGER PICTURE</span><h2 id="explore-title">Explore your portfolio</h2></div><span>One place. Every perspective.</span></div><div className={styles.moduleGrid}>{MODULES.map(module => {
    const metric = metrics.find(m => m.id === module.id);
    const content = <><div className={styles.moduleTop}><span className={styles.moduleIcon}><Icon name={module.icon} size={19} /></span><Icon name="arrow" size={16} /></div><h3>{module.title}</h3><div className={styles.moduleValue}>{metric ? `${metric.unit === 'crore' ? '₹' : ''}${number(metric.value)}` : '—'}{metric?.unit === 'crore' && <small> Cr</small>}</div><p>{metric?.label ?? module.description}</p></>;
    return <Link key={module.id} to={module.path} className={styles.moduleCard}>{content}</Link>;
  })}</div></section>;
}
