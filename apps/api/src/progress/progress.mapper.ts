import type { CardProgressDto } from './dto/card-progress.dto.js';

/** Строка `main.card_progress` вместе с карточкой (SQL — snake_case). */
export interface ProgressRow {
  card_progress_card_id: string;
  card_progress_is_learned: boolean;
  card_progress_is_unlearned: boolean;
  card_progress_is_current: boolean;
  card_progress_updated_at: Date;
}

export function mapProgressRow(row: ProgressRow): CardProgressDto {
  return {
    cardId: row.card_progress_card_id,
    isLearned: row.card_progress_is_learned,
    isUnlearned: row.card_progress_is_unlearned,
    isCurrent: row.card_progress_is_current,
    updatedAt: row.card_progress_updated_at.toISOString(),
  };
}
