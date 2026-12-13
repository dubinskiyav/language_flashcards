import type { CardProgress as ServerCardProgress } from '@/src/api/types';
import { isIsoDateNewer } from '@/src/utils/datetime';

import { getDatabase } from './client';
import { enqueueWrite } from './write-queue';

/**
 * Состояние карточки в модуле: выучена ли, отмечена ли как «не выучена»
 * свайпом вниз и показывалась ли последней.
 */
export interface CardProgress {
  isLearned: boolean;
  isUnlearned: boolean;
  isCurrent: boolean;
}

/** Строка таблицы `card_progress`. */
interface ProgressRow {
  card_progress_card_id: string;
  card_progress_is_learned: number;
  card_progress_is_unlearned: number;
  card_progress_is_current: number;
}

/** Прогресс изучения модуля: ключ — идентификатор карточки. */
export async function loadModuleProgress(moduleId: string): Promise<Map<string, CardProgress>> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<ProgressRow>(
    `SELECT card_progress_card_id, card_progress_is_learned,
            card_progress_is_unlearned, card_progress_is_current
       FROM card_progress
      WHERE card_progress_module_id = ?`,
    [moduleId],
  );

  const progress = new Map<string, CardProgress>();

  for (const row of rows) {
    progress.set(row.card_progress_card_id, {
      isLearned: row.card_progress_is_learned === 1,
      isUnlearned: row.card_progress_is_unlearned === 1,
      isCurrent: row.card_progress_is_current === 1,
    });
  }

  return progress;
}

/**
 * Дата последнего ответа по карточкам модуля в локальной базе — та же, что
 * показывает список модулей. `null` — ответов не было. Нужна синхронизации:
 * серверный прогресс применяется, только если он новее локального.
 */
export async function findModuleProgressUpdatedAt(moduleId: string): Promise<string | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ progress_updated_at: string | null }>(
    `SELECT MAX(card_progress.card_progress_answered_at) AS progress_updated_at
       FROM card_progress
       JOIN card ON card.card_id = card_progress.card_progress_card_id
      WHERE card_progress.card_progress_module_id = ?`,
    [moduleId],
  );

  return row?.progress_updated_at ?? null;
}

/**
 * Переустанавливает прогресс модуля из серверного снимка: локальные отметки
 * модуля заменяются целиком. Возвращает `false`, если локальный прогресс успел
 * стать новее серверного — тогда ничего не меняем (например, студент ответил на
 * карточку, пока шёл запрос).
 *
 * `updatedAt` серверной записи пишется и в дату ответа — для выученных и
 * отложенных карточек; у карточки, которую только открыли (текущая, без
 * ответа), дата ответа остаётся NULL, как и в локальной модели.
 *
 * Вызывается после пересчёта карточек модуля: в снимке прогресса могут быть
 * карточки, которых в локальной базе ещё нет, поэтому вставляем только те,
 * что уже есть в `card`.
 */
export function replaceModuleProgressFromServer(
  moduleId: string,
  cards: readonly ServerCardProgress[],
  serverUpdatedAt: string,
): Promise<boolean> {
  return enqueueWrite(async () => {
    const database = await getDatabase();
    let replaced = false;

    await database.withTransactionAsync(async () => {
      const localUpdatedAt = await findModuleProgressUpdatedAt(moduleId);

      if (!isIsoDateNewer(serverUpdatedAt, localUpdatedAt)) {
        return;
      }

      await database.runAsync('DELETE FROM card_progress WHERE card_progress_module_id = ?', [
        moduleId,
      ]);

      for (const card of cards) {
        if (!card.isLearned && !card.isUnlearned && !card.isCurrent) {
          continue;
        }

        const answeredAt = card.isLearned || card.isUnlearned ? card.updatedAt : null;

        await database.runAsync(
          `INSERT INTO card_progress (
             card_progress_card_id, card_progress_module_id, card_progress_is_learned,
             card_progress_is_unlearned, card_progress_is_current, card_progress_updated_at,
             card_progress_answered_at
           )
           SELECT ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (
              SELECT 1 FROM card WHERE card_id = ? AND card_module_id = ?
            )`,
          [
            card.cardId,
            moduleId,
            card.isLearned ? 1 : 0,
            card.isUnlearned ? 1 : 0,
            card.isCurrent ? 1 : 0,
            card.updatedAt,
            answeredAt,
            card.cardId,
            moduleId,
          ],
        );
      }

      replaced = true;
    });

    return replaced;
  });
}

/** Карточка, которую студент видел последней: с неё продолжится изучение. */
export async function findCurrentCardId(moduleId: string): Promise<string | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ card_progress_card_id: string }>(
    `SELECT card_progress_card_id
       FROM card_progress
      WHERE card_progress_module_id = ? AND card_progress_is_current = 1`,
    [moduleId],
  );

  return row?.card_progress_card_id ?? null;
}

/**
 * Отмечает карточку текущей, не меняя отметку «выучена». `cardId === null` —
 * текущей карточки нет (например, её удалили последней в модуле): отметка
 * «текущая» просто снимается со всех карточек модуля.
 *
 * `startNewRound` — начинается новый круг: отметки «не выучена» сбрасываются.
 * Так удаление последней карточки круга возвращает отложенные карточки в
 * «Осталось», не дожидаясь следующего ответа.
 *
 * `card_progress_updated_at` и `card_progress_answered_at` не обновляются:
 * простой просмотр не считается прогрессом — дата на карточке модуля это
 * время последнего ответа.
 */
export function setCurrentCard(
  moduleId: string,
  cardId: string | null,
  startNewRound = false,
): Promise<void> {
  const updatedAt = new Date().toISOString();

  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      await database.runAsync(
        'UPDATE card_progress SET card_progress_is_current = 0 WHERE card_progress_module_id = ?',
        [moduleId],
      );

      if (cardId !== null) {
        await database.runAsync(
          `INSERT INTO card_progress (
             card_progress_card_id, card_progress_module_id, card_progress_is_learned,
             card_progress_is_unlearned, card_progress_is_current, card_progress_updated_at
           ) VALUES (?, ?, 0, 0, 1, ?)
           ON CONFLICT(card_progress_card_id) DO UPDATE SET
             card_progress_module_id = excluded.card_progress_module_id,
             card_progress_is_current = 1`,
          [cardId, moduleId, updatedAt],
        );
      }

      // Новый круг всегда начинается с «Не изучено = 0»: отметки прошлого круга
      // больше не нужны, их карточки снова считаются работой на этот круг.
      if (startNewRound) {
        await database.runAsync(
          `UPDATE card_progress
              SET card_progress_is_unlearned = 0
            WHERE card_progress_module_id = ?`,
          [moduleId],
        );
      }
    });
  });
}

/** Ответ студента по карточке: выучена или «не выучена». */
export type CardAnswer = 'learned' | 'unlearned';

/**
 * Записывает ответ по карточке и переносит отметку «текущая» на следующую.
 * `nextCardId === null` — круг закончен, текущей карточки нет.
 * `startNewRound` — начинается новый круг: прошлые отметки «не выучена»
 * сбрасываются, эти карточки снова попадают в «Осталось».
 *
 * `card_progress_answered_at` пишется при любом ответе и новым кругом
 * не сбрасывается: дата на карточке модуля — время последнего ответа.
 */
export function saveCardAnswer(
  moduleId: string,
  cardId: string,
  answer: CardAnswer,
  nextCardId: string | null,
  startNewRound = false,
): Promise<void> {
  const updatedAt = new Date().toISOString();
  const isLearned = answer === 'learned' ? 1 : 0;
  const isUnlearned = answer === 'unlearned' ? 1 : 0;

  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      await database.runAsync(
        `INSERT INTO card_progress (
           card_progress_card_id, card_progress_module_id, card_progress_is_learned,
           card_progress_is_unlearned, card_progress_is_current, card_progress_updated_at,
           card_progress_answered_at
         ) VALUES (?, ?, ?, ?, 0, ?, ?)
         ON CONFLICT(card_progress_card_id) DO UPDATE SET
           card_progress_module_id = excluded.card_progress_module_id,
           card_progress_is_learned = excluded.card_progress_is_learned,
           card_progress_is_unlearned = excluded.card_progress_is_unlearned,
           card_progress_is_current = 0,
           card_progress_updated_at = excluded.card_progress_updated_at,
           card_progress_answered_at = excluded.card_progress_answered_at`,
        [cardId, moduleId, isLearned, isUnlearned, updatedAt, updatedAt],
      );

      await database.runAsync(
        'UPDATE card_progress SET card_progress_is_current = 0 WHERE card_progress_module_id = ?',
        [moduleId],
      );

      if (nextCardId !== null) {
        await database.runAsync(
          `INSERT INTO card_progress (
             card_progress_card_id, card_progress_module_id,
             card_progress_is_learned, card_progress_is_current, card_progress_updated_at
           ) VALUES (?, ?, 0, 1, ?)
           ON CONFLICT(card_progress_card_id) DO UPDATE SET
             card_progress_module_id = excluded.card_progress_module_id,
             card_progress_is_current = 1`,
          [nextCardId, moduleId, updatedAt],
        );
      }

      // Новый круг всегда начинается с «Не изучено = 0»: отметки прошлого круга
      // больше не нужны, их карточки снова считаются работой на этот круг.
      if (startNewRound) {
        await database.runAsync(
          `UPDATE card_progress
              SET card_progress_is_unlearned = 0
            WHERE card_progress_module_id = ?`,
          [moduleId],
        );
      }
    });
  });
}

/** Очищает прогресс модуля: все карточки снова невыученные. */
export function resetModuleProgress(moduleId: string): Promise<void> {
  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.runAsync('DELETE FROM card_progress WHERE card_progress_module_id = ?', [
      moduleId,
    ]);
  });
}

/**
 * Возвращает карточки в «Осталось»: снимает отметки «выучена» и «не выучена»
 * и стирает дату ответа (карточка изменилась на сервере), не трогая остальные
 * карточки модуля и текущую позицию изучения.
 */
export function resetCardsProgress(
  moduleId: string,
  cardIds: readonly string[],
): Promise<void> {
  if (cardIds.length === 0) {
    return Promise.resolve();
  }

  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      for (const cardId of cardIds) {
        await database.runAsync(
          `UPDATE card_progress
              SET card_progress_is_learned = 0,
                  card_progress_is_unlearned = 0,
                  card_progress_answered_at = NULL
            WHERE card_progress_module_id = ? AND card_progress_card_id = ?`,
          [moduleId, cardId],
        );
      }
    });
  });
}
