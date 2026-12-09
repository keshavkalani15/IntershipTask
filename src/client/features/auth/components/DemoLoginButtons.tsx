import { useState } from 'react';
import { useNavigate } from 'react-router';
import { getHomePathForRole, type UserRole } from '../../../../shared/roles';
import { Button } from '../../../components/ui/Button';
import { InlineAlert } from '../../../components/ui/InlineAlert';
import { useApiResource } from '../../../lib/useApiResource';
import { useAuth } from '../hooks/useAuth';
import styles from './DemoLoginButtons.module.css';

export function DemoLoginButtons() {
  const { data } = useApiResource<{ enabled: boolean }>('/api/auth/demo');
  const { refreshSession } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<UserRole | null>(null);
  const [error, setError] = useState('');
  if (!data?.enabled) return null;

  async function login(role: UserRole) {
    if (busy) return;
    setBusy(role); setError('');
    try {
      const response = await fetch('/api/auth/demo', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }),
      });
      if (!response.ok) throw new Error(response.status === 429 ? 'Too many attempts. Please wait a moment.' : 'Demo sign-in failed. Please try again.');
      const user = await refreshSession();
      if (!user) throw new Error('Could not verify demo sign-in. Please try again.');
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Demo sign-in failed.');
    } finally { setBusy(null); }
  }

  return <section className={styles.demo} aria-label="Temporary demo access">
    <p>Try the demo</p>
    <div className={styles.buttons}>
      <Button variant="secondary" fullWidth disabled={busy !== null} onClick={() => void login('secretary')}>{busy === 'secretary' ? 'Signing in…' : 'Login as Secretary'}</Button>
      <Button variant="secondary" fullWidth disabled={busy !== null} onClick={() => void login('project_manager')}>{busy === 'project_manager' ? 'Signing in…' : 'Login as Project Manager'}</Button>
    </div>
    {error && <InlineAlert message={error} />}
  </section>;
}
