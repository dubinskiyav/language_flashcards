import { apiRequest } from './http';
import type {
  CardAnswer,
  ModuleProgress,
  SaveCardAnswerRequest,
  SetCurrentCardRequest,
} from './types';

/** Сохранённый на сервере прогресс модуля текущего студента. */
export function fetchModuleProgress(moduleId: string): Promise<ModuleProgress> {
  return apiRequest<ModuleProgress>(`/modules/${moduleId}/progress`);
}

/**
 * Сохраняет ответ по карточке на сервере.
 *
 * `nextCardId` не передаём: выгрузка прогресса отправляет ответы отдельно от
 * текущей позиции, а после них экран отдельным запросом ставит текущую карточку.
 */
export function saveCardAnswerOnServer(
  moduleId: string,
  cardId: string,
  answer: CardAnswer,
): Promise<void> {
  const body: SaveCardAnswerRequest = { cardId, answer, nextCardId: null };

  return apiRequest<void>(`/modules/${moduleId}/progress/answers`, {
    method: 'POST',
    body,
  });
}

/** Запоминает текущую карточку изучения на сервере; null очищает текущую. */
export function setCurrentCardOnServer(
  moduleId: string,
  cardId: string | null,
): Promise<void> {
  const body: SetCurrentCardRequest = { cardId };

  return apiRequest<void>(`/modules/${moduleId}/progress/current`, {
    method: 'PUT',
    body,
  });
}
