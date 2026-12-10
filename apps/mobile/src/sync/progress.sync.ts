import { saveCardAnswerOnServer, setCurrentCardOnServer } from '@/src/api/progress';
import type { CardProgress } from '@/src/db/progress.repo';

/**
 * Выгружает локальный прогресс модуля на сервер.
 *
 * Отправляем только ответы: карточка без отметки «выучена»/«не выучена» — это
 * просто просмотренная карточка, ответом она не считается. Текущую позицию
 * ставим последним запросом, иначе каждый ответ сбрасывал бы её заново.
 *
 * Прогресс не заменяет серверный снимок целиком, а накладывается на него:
 * отметки карточек, которых нет в локальной базе (например, ответы с сайта),
 * остаются как были. Повторная отправка безопасна — ответы идемпотентны.
 */
export async function uploadModuleProgress(
  moduleId: string,
  progress: ReadonlyMap<string, CardProgress>,
  currentCardId: string | null,
): Promise<void> {
  for (const [cardId, state] of progress) {
    if (!state.isLearned && !state.isUnlearned) {
      continue;
    }

    await saveCardAnswerOnServer(moduleId, cardId, state.isLearned ? 'learned' : 'unlearned');
  }

  await setCurrentCardOnServer(moduleId, currentCardId);
}
