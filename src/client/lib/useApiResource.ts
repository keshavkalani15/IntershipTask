import { useCallback, useEffect, useState } from 'react';
import { requestJson } from './api-client';

export interface ApiResource<T> { data: T | null; loading: boolean; error: string | null; reload: () => void }
export function useApiResource<T>(path: string, revision = 0): ApiResource<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ path: string; data: T | null; loading: boolean; error: string | null }>({ path, data: null, loading: true, error: null });
  useEffect(() => {
    const controller = new AbortController();
    setResult({ path, data: null, loading: true, error: null });
    requestJson<T>(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult({ path, data, loading: false, error: null });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, data: null, loading: false, error: error instanceof Error ? error.message : 'Information could not be loaded.' });
    });
    return () => controller.abort();
  }, [path, attempt, revision]);
  const reload = useCallback(() => setAttempt(n => n + 1), []);
  return result.path === path ? { ...result, reload } : { data: null, loading: true, error: null, reload };
}
