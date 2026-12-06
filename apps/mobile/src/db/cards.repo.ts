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
