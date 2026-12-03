import type { ModuleDto } from './dto/module.dto.js';

/** Строка `main.module` вместе с числом карточек (SQL — snake_case). */
export interface ModuleRow {
  module_id: string;
  module_student_id: string;
  module_title: string;
  module_description: string | null;
  module_is_public: boolean;
  module_source_language_code: string;
  module_target_language_code: string;
  module_created_at: Date;
  module_updated_at: Date;
  /** COUNT(*) в PostgreSQL — bigint, `pg` отдаёт строкой. */
  card_count: string | number;
  /** Сколько карточек модуля студент отметил выученными (COUNT — bigint). */
  learned_card_count: string | number;
  /** Время последнего ответа по карточкам модуля; null — ответов ещё не было. */
  progress_updated_at: Date | null;
}

const MODULE_COLUMN_NAMES = [
  'module_id',
  'module_student_id',
  'module_title',
  'module_description',
  'module_is_public',
  'module_source_language_code',
  'module_target_language_code',
  'module_created_at',
  'module_updated_at',
] as const;

/** Колонки модуля для `RETURNING`/`SELECT` без алиаса. */
export const MODULE_COLUMNS = MODULE_COLUMN_NAMES.join(', ');

/** Те же колонки с алиасом `m` (для запросов с JOIN/подзапросами). */
export const MODULE_COLUMNS_M = MODULE_COLUMN_NAMES.map((column) => `m.${column}`).join(', ');

/**
 * Колонки модуля + число карточек и сводка прогресса студента-владельца.
 * `m` — обязательный алиас таблицы `module` в запросе.
 * Прогресс берётся по `m.module_student_id`: модуль отдаётся только владельцу.
 * Дата прогресса считается только по карточкам с ответом: запись «студент
 * просто открыл карточку» прогрессом не считается.
 */
export const MODULE_VIEW_COLUMNS_M = `${MODULE_COLUMNS_M},
  (SELECT COUNT(*) FROM card c WHERE c.card_module_id = m.module_id) AS card_count,
  (SELECT COUNT(*)
     FROM card_progress p
    WHERE p.card_progress_student_id = m.module_student_id
      AND p.card_progress_module_id = m.module_id
      AND p.card_progress_is_learned) AS learned_card_count,
  (SELECT MAX(p.card_progress_updated_at)
     FROM card_progress p
    WHERE p.card_progress_student_id = m.module_student_id
      AND p.card_progress_module_id = m.module_id
      AND (p.card_progress_is_learned OR p.card_progress_is_unlearned))
    AS progress_updated_at`;

export function mapModuleRow(row: ModuleRow, studentId: string): ModuleDto {
  return {
    id: row.module_id,
    authorId: row.module_student_id,
    title: row.module_title,
    description: row.module_description,
    isPublic: row.module_is_public,
    cardCount: Number(row.card_count),
    learnedCardCount: Number(row.learned_card_count),
    progressUpdatedAt:
      row.progress_updated_at === null ? null : row.progress_updated_at.toISOString(),
    sourceLanguageCode: row.module_source_language_code,
    targetLanguageCode: row.module_target_language_code,
    isOwner: row.module_student_id === studentId,
    createdAt: row.module_created_at.toISOString(),
    updatedAt: row.module_updated_at.toISOString(),
  };
}
