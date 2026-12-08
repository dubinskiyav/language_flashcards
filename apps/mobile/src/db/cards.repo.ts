import type { Card } from '@/src/api/types';

import { getDatabase } from './client';
import { enqueueWrite } from './write-queue';

/** Карточка в локальной базе: серверные даты для изучения не нужны. */
export type StoredCard = Pick<
  Card,
  'id' | 'moduleId' | 'termSource' | 'termTarget' | 'position' | 'fileId'
>;

/** Строка таблицы `card`: имена полей = имя_таблицы_имя_поля. */
interface CardRow {
  card_id: string;
  card_module_id: string;
  card_term_source: string;
  card_term_target: string;
  card_position: number;
  card_file_id: string | null;
}

const CARD_COLUMNS = `
  card_id,
  card_module_id,
  card_term_source,
  card_term_target,
  card_position,
  card_file_id
`;

function mapCardRow(row: CardRow): StoredCard {
  return {
    id: row.card_id,
    moduleId: row.card_module_id,
    termSource: row.card_term_source,
    termTarget: row.card_term_target,
    position: row.card_position,
    fileId: row.card_file_id,
  };
}

/** Карточки модуля из локальной базы — единственный источник для изучения. */
export async function listCards(moduleId: string): Promise<StoredCard[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<CardRow>(
    `SELECT ${CARD_COLUMNS} FROM card WHERE card_module_id = ? ORDER BY card_position, card_id`,
    [moduleId],
  );

  return rows.map(mapCardRow);
}

/**
 * Идентификаторы изображений всех карточек в локальной базе — по ним качаются
 * картинки при полной загрузке данных на устройство. Карточки без картинки
 * в список не попадают.
 */
export async function listAllCardFileIds(): Promise<string[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<{ card_file_id: string }>(
    'SELECT DISTINCT card_file_id FROM card WHERE card_file_id IS NOT NULL',
  );

  return rows.map((row) => row.card_file_id);
}

/**
 * Удаляет карточку из локальной базы: и снимок `card`, и её прогресс.
 * Так экран изучения и счётчики модуля сразу перестают видеть карточку.
 */
export function removeCardLocally(cardId: string): Promise<void> {
  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      await database.runAsync('DELETE FROM card_progress WHERE card_progress_card_id = ?', [cardId]);
      await database.runAsync('DELETE FROM card WHERE card_id = ?', [cardId]);
    });
  });
}

/**
 * Возвращает карточку в локальную базу после неудачного удаления на сервере
 * и сразу помечает её выученной: пользователь уже убрал её свайпом, и второй
 * раз отвечать по ней не нужно.
 */
export function restoreCardAsLearned(card: StoredCard): Promise<void> {
  const answeredAt = new Date().toISOString();

  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      await database.runAsync(
        `INSERT INTO card (
           card_id, card_module_id, card_term_source, card_term_target,
           card_position, card_file_id, card_synced_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(card_id) DO UPDATE SET
           card_module_id = excluded.card_module_id,
           card_term_source = excluded.card_term_source,
           card_term_target = excluded.card_term_target,
           card_position = excluded.card_position,
           card_file_id = excluded.card_file_id,
           card_synced_at = excluded.card_synced_at`,
        [
          card.id,
          card.moduleId,
          card.termSource,
          card.termTarget,
          card.position,
          card.fileId,
          answeredAt,
        ],
      );

      await database.runAsync(
        `INSERT INTO card_progress (
           card_progress_card_id, card_progress_module_id, card_progress_is_learned,
           card_progress_is_unlearned, card_progress_is_current, card_progress_updated_at,
           card_progress_answered_at
         ) VALUES (?, ?, 1, 0, 0, ?, ?)
         ON CONFLICT(card_progress_card_id) DO UPDATE SET
           card_progress_module_id = excluded.card_progress_module_id,
           card_progress_is_learned = 1,
           card_progress_is_unlearned = 0,
           card_progress_is_current = 0,
           card_progress_updated_at = excluded.card_progress_updated_at,
           card_progress_answered_at = excluded.card_progress_answered_at`,
        [card.id, card.moduleId, answeredAt, answeredAt],
      );
    });
  });
}

/**
 * Приводит локальные карточки модуля к снимку сервера: карточки модуля
 * заменяются целиком. Прогресс в `card_progress` не затрагивается.
 */
export function replaceCardsFromServer(
  moduleId: string,
  cards: readonly Card[],
): Promise<void> {
  const syncedAt = new Date().toISOString();

  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      await database.runAsync('DELETE FROM card WHERE card_module_id = ?', [moduleId]);

      for (const card of cards) {
        await database.runAsync(
          `INSERT INTO card (
             card_id, card_module_id, card_term_source, card_term_target,
             card_position, card_file_id, card_synced_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            card.id,
            moduleId,
            card.termSource,
            card.termTarget,
            card.position,
            card.fileId,
            syncedAt,
          ],
        );
      }
    });
  });
}
