import { getDatabase } from './client';

/** Состояние карточки в модуле: выучена ли и показывалась ли последней. */
export interface CardProgress {
  isLearned: boolean;
  isCurrent: boolean;
}

/** Строка таблицы `card_progress`. */
interface ProgressRow {
  card_progress_card_id: string;
  card_progress_is_learned: number;
  card_progress_is_current: number;
}

/** Прогресс изучения модуля: ключ — идентификатор карточки. */
export async function loadModuleProgress(moduleId: string): Promise<Map<string, CardProgress>> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<ProgressRow>(
    `SELECT card_progress_card_id, card_progress_is_learned, card_progress_is_current
       FROM card_progress
      WHERE card_progress_module_id = ?`,
    [moduleId],
  );

  const progress = new Map<string, CardProgress>();

  for (const row of rows) {
    progress.set(row.card_progress_card_id, {
      isLearned: row.card_progress_is_learned === 1,
      isCurrent: row.card_progress_is_current === 1,
    });
  }

  return progress;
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

/** Отмечает карточку текущей, не меняя отметку «выучена». */
export async function setCurrentCard(moduleId: string, cardId: string): Promise<void> {
  const database = await getDatabase();
  const updatedAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await database.runAsync(
      'UPDATE card_progress SET card_progress_is_current = 0 WHERE card_progress_module_id = ?',
      [moduleId],
    );

    await database.runAsync(
      `INSERT INTO card_progress (
         card_progress_card_id, card_progress_module_id,
         card_progress_is_learned, card_progress_is_current, card_progress_updated_at
       ) VALUES (?, ?, 0, 1, ?)
       ON CONFLICT(card_progress_card_id) DO UPDATE SET
         card_progress_module_id = excluded.card_progress_module_id,
         card_progress_is_current = 1,
         card_progress_updated_at = excluded.card_progress_updated_at`,
      [cardId, moduleId, updatedAt],
    );
  });
}

/**
 * Записывает ответ по карточке и переносит отметку «текущая» на следующую.
 * `nextCardId === null` — круг закончен, текущей карточки нет.
 */
export async function saveCardAnswer(
  moduleId: string,
  cardId: string,
  isLearned: boolean,
  nextCardId: string | null,
): Promise<void> {
  const database = await getDatabase();
  const updatedAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await database.runAsync(
      `INSERT INTO card_progress (
         card_progress_card_id, card_progress_module_id,
         card_progress_is_learned, card_progress_is_current, card_progress_updated_at
       ) VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(card_progress_card_id) DO UPDATE SET
         card_progress_module_id = excluded.card_progress_module_id,
         card_progress_is_learned = excluded.card_progress_is_learned,
         card_progress_is_current = 0,
         card_progress_updated_at = excluded.card_progress_updated_at`,
      [cardId, moduleId, isLearned ? 1 : 0, updatedAt],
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
           card_progress_is_current = 1,
           card_progress_updated_at = excluded.card_progress_updated_at`,
        [nextCardId, moduleId, updatedAt],
      );
    }
  });
}

/** Очищает прогресс модуля: все карточки снова невыученные. */
export async function resetModuleProgress(moduleId: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM card_progress WHERE card_progress_module_id = ?', [
    moduleId,
  ]);
}

/** Очищает прогресс всех модулей — кнопка «Очистить прогресс» в нижнем меню. */
export async function resetAllProgress(): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM card_progress');
}
