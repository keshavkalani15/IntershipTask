import { Icon } from './Icon';
import styles from './ReportingUi.module.css';
export function ResourceState({ loading, error, onRetry }: { loading?: boolean; error?: string | null; onRetry?: () => void }) {
  if (loading) return <div className={styles.loading} role="status"><span className={styles.loadingDot} />Loading your reporting brief…</div>;
  return <div className={styles.error} role="alert"><strong>We couldn’t load this information.</strong><p>{error || 'Please try again.'}</p>{onRetry && <button onClick={onRetry} className={styles.retry}><Icon name="refresh" size={16} />Try again</button>}</div>;
}
