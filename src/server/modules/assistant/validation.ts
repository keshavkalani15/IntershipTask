import { ASSISTANT_QUESTION_LIMIT, type AssistantChatRequest, type AssistantSelectionKind } from '../../../shared/contracts/assistant';
import { ASSISTANT_INTENTS } from '../../../shared/contracts/dashboard';

const selectionIds: Record<AssistantSelectionKind, RegExp> = {
  project: /^PRJ-\d{3}$/, program: /^PGM-\d{2}$/, scheme: /^SCH-[A-Z]{2}$/,
  state: /^[A-Z]{2}$/, category: /^(corridors|border|partnership)$/, region: /^north-east$/,
};
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseChatRequest(value: unknown): AssistantChatRequest | null {
  if (!isObject(value) || Object.keys(value).some(key => !['intent', 'question', 'selection'].includes(key))) return null;
  if (typeof value.intent !== 'string' || !(ASSISTANT_INTENTS as readonly string[]).includes(value.intent)) return null;
  if (typeof value.question !== 'string' || !value.question.trim() || value.question.length > ASSISTANT_QUESTION_LIMIT || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value.question)) return null;
  if (value.selection !== undefined) {
    const selection = value.selection;
    if (!isObject(selection) || Object.keys(selection).some(key => !['kind', 'id'].includes(key)) || typeof selection.kind !== 'string' || typeof selection.id !== 'string') return null;
    if (!Object.prototype.hasOwnProperty.call(selectionIds, selection.kind) || !selectionIds[selection.kind as AssistantSelectionKind].test(selection.id)) return null;
  }
  return { intent: value.intent as AssistantChatRequest['intent'], question: value.question.trim(), ...(value.selection === undefined ? {} : { selection: value.selection as unknown as AssistantChatRequest['selection'] }) };
}
