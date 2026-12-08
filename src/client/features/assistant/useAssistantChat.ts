import { useWorkspace } from '../workspace/WorkspaceContext';
import { useEffect, useRef, useState } from 'react';
import type { AssistantChatResponse, AssistantSelection } from '../../../shared/contracts/assistant';
import type { AssistantIntent } from '../../../shared/contracts/dashboard';
import { requestJson } from '../../lib/api-client';

export interface ChatTurn { question: string; response: AssistantChatResponse }
export function useAssistantChat(intent: AssistantIntent) {
  const { apiBase } = useWorkspace();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<{ question: string; message: string } | null>(null);
  const [selection, setSelection] = useState<AssistantSelection | null>(intent === 'rajasthan' ? { kind: 'state', id: 'RJ' } : null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => { const active = controller.current; controller.current = null; active?.abort(); }, []);

  async function send(question: string) {
    if (controller.current || !question.trim()) return;
    const request = new AbortController();
    controller.current = request;
    setPending(question.trim());
    setError(null);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; request.abort(); }, 20000);
    try {
      const response = await requestJson<AssistantChatResponse>(`${apiBase}/assistant/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: request.signal,
        body: JSON.stringify({ intent, question: question.trim(), ...(selection ? { selection } : {}) }),
      });
      if (request.signal.aborted) return;
      setTurns(items => [...items, { question: question.trim(), response }]);
      setSelection(response.selection);
    } catch (error) {
      if (!request.signal.aborted || timedOut) setError({ question: question.trim(), message: timedOut ? 'The reply took too long. Please try again.' : error instanceof Error ? error.message : 'Your question could not be sent.' });
    } finally {
      clearTimeout(timer);
      if (controller.current === request) {
        controller.current = null;
        setPending(null);
      }
    }
  }
  return { turns, pending, error, send };
}
