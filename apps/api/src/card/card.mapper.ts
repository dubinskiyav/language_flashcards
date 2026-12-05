import type { CardDto } from './dto/card.dto.js';

/** Строка `main.card` (SQL — snake_case). */
export interface CardRow {
  card_id: string;
  card_module_id: string;
  card_term_source: string;
  card_term_target: string;
  card_position: number;
  card_file_id: string | null;
  card_created_at: Date;
  card_updated_at: Date;
}

const CARD_COLUMN_NAMES = [
  'card_id',
  'card_module_id',
  'card_term_source',
  'card_term_target',
  'card_position',
  'card_file_id',
  'card_created_at',
  'card_updated_at',
] as const;

/** Колонки карточки для `RETURNING`/`SELECT` без алиаса. */
export const CARD_COLUMNS = CARD_COLUMN_NAMES.join(', ');

/** Те же колонки с алиасом `c` (для `UPDATE ... FROM`). */
export const CARD_COLUMNS_C = CARD_COLUMN_NAMES.map((column) => `c.${column}`).join(', ');

export function mapCardRow(row: CardRow): CardDto {
  return {
    id: row.card_id,
    moduleId: row.card_module_id,
    termSource: row.card_term_source,
    termTarget: row.card_term_target,
    position: row.card_position,
    fileId: row.card_file_id,
    createdAt: row.card_created_at.toISOString(),
    updatedAt: row.card_updated_at.toISOString(),
  };
}
