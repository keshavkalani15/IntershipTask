import { number } from '../../../lib/formatters';
import styles from '../Country.module.css';

interface ComparisonBarsProps {
  actual: number;
  planned: number;
  maximum?: number;
  actualLabel: string;
  plannedLabel: string;
  format?: (n: number) => string;
}
export function ComparisonBars({ actual, planned, maximum = 100, actualLabel, plannedLabel, format = number }: ComparisonBarsProps) {
  const max = Math.max(maximum, planned, actual, 1);
  return <div className={styles.comparison} role="img" aria-label={`${actualLabel}: ${format(actual)}. ${plannedLabel}: ${format(planned)}.`}>
    <div><span>{plannedLabel}</span><div className={styles.barTrack}><i className={styles.plannedBar} style={{ width: `${Math.min(planned / max * 100, 100)}%` }} /></div><strong>{format(planned)}</strong></div>
    <div><span>{actualLabel}</span><div className={styles.barTrack}><i className={styles.actualBar} style={{ width: `${Math.min(actual / max * 100, 100)}%` }} /></div><strong>{format(actual)}</strong></div>
  </div>;
}
