import type { Card } from '@/src/api/types';

import { getDatabase } from './client';

/** Карточка в локальной базе: серверные даты для изучения не нужны. */
export type StoredCard = Pick<Card, 'id' | 'moduleId' | 'termRu' | 'termEn' | 'position'>;

/** Строка таблицы `card`: имена полей = имя_таблицы_имя_поля. */
interface CardRow {
  card_id: string;
  card_module_id: string;
  card_term_ru: string;
  card_term_en: string;
  card_position: number;
}

const CARD_COLUMNS = `
  card_id,
  card_module_id,
  card_term_ru,
  card_term_en,
  card_position
`;

function mapCardRow(row: CardRow): StoredCard {
  return {
    id: row.card_id,
    moduleId: row.card_module_id,
    termRu: row.card_term_ru,
    termEn: row.card_term_en,
    position: row.card_position,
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
 * Приводит локальные карточки модуля к снимку сервера: карточки модуля
 * заменяются целиком. Прогресс в `card_progress` не затрагивается.
 */
export async function replaceCardsFromServer(
  moduleId: string,
  cards: readonly Card[],
): Promise<void> {
  const database = await getDatabase();
  const syncedAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM card WHERE card_module_id = ?', [moduleId]);

    for (const card of cards) {
      await database.runAsync(
        `INSERT INTO card (
           card_id, card_module_id, card_term_ru, card_term_en, card_position, card_synced_at
         ) VALUES (?, ?, ?, ?, ?, ?)`,
        [card.id, moduleId, card.termRu, card.termEn, card.position, syncedAt],
      );
    }
  });
}
