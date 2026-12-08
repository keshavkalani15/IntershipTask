import type { CountryGroupKind } from './country';
import type { AssistantIntent, AssistantResponse } from './dashboard';

export const ASSISTANT_QUESTION_LIMIT = 400;
export type AssistantSelectionKind = CountryGroupKind | 'project';
export interface AssistantSelection { kind: AssistantSelectionKind; id: string }
export interface AssistantChatRequest {
  intent: AssistantIntent;
  question: string;
  selection?: AssistantSelection;
}
export interface AssistantChatResponse {
  answer: AssistantResponse;
  selection: AssistantSelection | null;
  supported: boolean;
}
