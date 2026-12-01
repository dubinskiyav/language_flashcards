import { apiRequest } from './http';
import type { SyncCardsResponse } from './types';

/** Полный список карточек модуля для локального изучения (офлайн-снимок). */
export function fetchSyncCards(moduleId: string): Promise<SyncCardsResponse> {
  return apiRequest<SyncCardsResponse>(`/sync/modules/${moduleId}/cards`);
}
