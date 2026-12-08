import { apiRequest } from './http';
import type { SyncCardsResponse } from './types';

/** Полный список карточек модуля для локального изучения (офлайн-снимок). */
export function fetchSyncCards(moduleId: string): Promise<SyncCardsResponse> {
  return apiRequest<SyncCardsResponse>(`/sync/modules/${moduleId}/cards`);
}

/**
 * Удаляет карточку на сервере. Доступно только автору модуля: сервер отвечает
 * `403`, если карточка чужая.
 */
export function deleteCard(cardId: string): Promise<void> {
  return apiRequest<void>(`/cards/${cardId}`, { method: 'DELETE' });
}
