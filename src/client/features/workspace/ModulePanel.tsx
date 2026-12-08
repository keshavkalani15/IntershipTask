import type { ModuleId, ModuleResponse } from '../../../shared/contracts/dashboard';
import { ResourceState } from '../../components/ui/ResourceState';
import { useApiResource } from '../../lib/useApiResource';
import { useWorkspace } from './WorkspaceContext';
import styles from '../../components/ui/ReportingUi.module.css';
export function ModulePanel({ id }: { id: ModuleId }) {
  const { apiBase } = useWorkspace();
  const { data, loading, error, reload } = useApiResource<ModuleResponse>(`${apiBase}/modules/${id}`);
  const { openPanel } = useWorkspace();
  if (loading || error || !data) return <ResourceState loading={loading} error={error} onRetry={reload} />;
  return <div><p className={styles.intro}>{data.description}</p><div className={styles.previewList}>{data.rows.length ? data.rows.map(row => {
    const content = <><strong>{row.title}</strong><span>{row.detail}</span><em>{row.value}</em></>;
    return row.projectId ? <button key={row.id} className={styles.previewRow} onClick={() => openPanel({ kind: 'project', id: row.projectId!, label: row.title })}>{content}</button> : <div key={row.id} className={styles.previewRow}>{content}</div>;
  }) : <p className={styles.muted}>No records for this reporting period.</p>}</div><p className={styles.note}>{data.note}</p></div>;
}
