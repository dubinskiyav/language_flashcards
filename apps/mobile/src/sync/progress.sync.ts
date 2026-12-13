import {
  fetchModuleProgress,
  saveCardAnswerOnServer,
  setCurrentCardOnServer,
} from '@/src/api/progress';
import type { Module } from '@/src/api/types';
import {
  findModuleProgressUpdatedAt,
  replaceModuleProgressFromServer,
} from '@/src/db/progress.repo';
import type { CardProgress } from '@/src/db/progress.repo';
import { bumpLocalDataRevision } from '@/src/db/revision';
import { isIsoDateNewer } from '@/src/utils/datetime';

import { downloadCardsFromServer } from './cards.sync';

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

/** Параметры фонового применения серверного прогресса. */
export interface ServerProgressSyncOptions {
  /** Карточки только что скачаны (полная загрузка) — повторно их не тянем. */
  cardsAlreadyDownloaded?: boolean;
}

/**
 * Подтягивает с сервера прогресс модулей, который новее локального.
 *
 * Список модулей уже содержит серверную дату последнего ответа
 * (`progressUpdatedAt`), поэтому лишние запросы не нужны: прогресс запрашивается
 * только для модулей, где серверная дата больше локальной. Для такого модуля
 * сначала пересчитываются карточки (в снимке прогресса могут быть карточки,
 * добавленные на сайте), затем прогресс переустанавливается целиком.
 *
 * Работает в фоне и без уведомлений: ошибки по модулю проглатываются — при
 * следующем обновлении списка попробуем снова. Ответы, сделанные на устройстве
 * за время запроса, не затираются: дата локального прогресса перепроверяется в
 * очереди записи непосредственно перед заменой.
 */
export async function syncServerProgress(
  modules: readonly Module[],
  options: ServerProgressSyncOptions = {},
): Promise<void> {
  let changed = false;

  for (const module of modules) {
    if (module.progressUpdatedAt === null) {
      continue;
    }

    try {
      const localUpdatedAt = await findModuleProgressUpdatedAt(module.id);

      if (!isIsoDateNewer(module.progressUpdatedAt, localUpdatedAt)) {
        continue;
      }

      const progress = await fetchModuleProgress(module.id);

      if (!options.cardsAlreadyDownloaded) {
        const cards = await downloadCardsFromServer(module.id);

        if (!cards.ok) {
          continue;
        }
      }

      const replaced = await replaceModuleProgressFromServer(
        module.id,
        progress.cards,
        module.progressUpdatedAt,
      );

      if (replaced) {
        changed = true;
      }
    } catch {
      // Фоновая сверка: нет сети или база занята — модуль пропускаем молча,
      // остальные модули и обновление списка это не затрагивает.
    }
  }

  if (changed) {
    bumpLocalDataRevision();
  }
}
