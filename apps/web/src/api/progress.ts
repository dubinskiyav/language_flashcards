import { apiRequest } from './http';
import type { ModuleProgress, SaveCardAnswerRequest } from './types';

/** Сохранённый прогресс изучения модуля. */
export function fetchModuleProgress(moduleId: string): Promise<ModuleProgress> {
  return apiRequest<ModuleProgress>(`/modules/${moduleId}/progress`);
}

/** Запоминает карточку, с которой продолжится изучение; null очищает текущую. */
export function setCurrentCard(moduleId: string, cardId: string | null): Promise<void> {
  return apiRequest<void>(`/modules/${moduleId}/progress/current`, {
    method: 'PUT',
    body: { cardId },
  });
}

/** Сохраняет ответ по карточке и переносит текущую позицию. */
export function saveCardAnswer(
  moduleId: string,
  input: SaveCardAnswerRequest,
): Promise<void> {
  return apiRequest<void>(`/modules/${moduleId}/progress/answers`, {
    method: 'POST',
    body: input,
  });
}

/** Очищает прогресс модуля. */
export function resetModuleProgress(moduleId: string): Promise<void> {
  return apiRequest<void>(`/modules/${moduleId}/progress`, { method: 'DELETE' });
}
