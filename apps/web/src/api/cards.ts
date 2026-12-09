import { apiRequest } from './http';
import type { Card, CreateCardRequest, UpdateCardRequest } from './types';

/** Карточки модуля по порядку (`position`). */
export function fetchCards(moduleId: string): Promise<Card[]> {
  return apiRequest<Card[]>(`/modules/${moduleId}/cards`);
}

/** Новая карточка добавляется в конец модуля. */
export function createCard(moduleId: string, input: CreateCardRequest): Promise<Card> {
  return apiRequest<Card>(`/modules/${moduleId}/cards`, { method: 'POST', body: input });
}

export function updateCard(cardId: string, input: UpdateCardRequest): Promise<Card> {
  return apiRequest<Card>(`/cards/${cardId}`, { method: 'PATCH', body: input });
}

/** Копия карточки встаёт сразу за оригиналом; тексты и изображение те же. */
export function duplicateCard(cardId: string): Promise<Card> {
  return apiRequest<Card>(`/cards/${cardId}/duplicate`, { method: 'POST' });
}

export function deleteCard(cardId: string): Promise<void> {
  return apiRequest<void>(`/cards/${cardId}`, { method: 'DELETE' });
}
