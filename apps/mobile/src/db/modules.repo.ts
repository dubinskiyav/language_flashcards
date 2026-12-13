import type { Module } from '@/src/api/types';

import { getDatabase } from './client';
import { enqueueWrite } from './write-queue';

/** Строка таблицы `module`: имена полей = имя_таблицы_имя_поля. */
interface ModuleRow {
  module_id: string;
  module_author_id: string;
  module_title: string;
  module_description: string | null;
  module_is_public: number;
  module_card_count: number;
  module_source_language_code: string;
  module_target_language_code: string;
  module_is_owner: number;
  /** Выучено карточек — из локальной таблицы прогресса. */
  module_learned_card_count: number;
  /** Последний ответ по карточкам модуля; null — ответов не было. */
  module_progress_updated_at: string | null;
  module_created_at: string;
  module_updated_at: string;
}

/**
 * Колонки модуля вместе с прогрессом, посчитанным по локальной таблице
 * `card_progress`. Прогресс ведёт устройство; серверный снимок только заменяет
 * локальный, когда он новее (см. `sync/progress.sync.ts`), поэтому дата и число
 * выученных карточек в списке всегда локальные.
 *
 * Дата прогресса — последний ответ по карточкам (`card_progress_answered_at`):
 * запись «студент просто открыл карточку» прогрессом не считается.
 *
 * Джойн с `card` отбрасывает прогресс удалённых карточек: сверка карточек
 * заменяет таблицу `card` целиком, а строки прогресса при этом остаются.
 *
 * «Всего карточек» тоже считается по локальному снимку `card`: он скачивается
 * отдельно от списка модулей и сам не обновляется. Серверное число карточек
 * (`module_card_count`) берётся, только пока карточек на устройстве нет совсем.
 * Иначе модуль, выученный здесь на 100%, навсегда оставался бы «красным» из-за
 * карточки, добавленной на сайте после скачивания снимка: выучено 5, а «всего 6».
 */
const MODULE_COLUMNS = `
  module_id,
  module_author_id,
  module_title,
  module_description,
  module_is_public,
  (
    SELECT CASE WHEN COUNT(*) > 0 THEN COUNT(*) ELSE module.module_card_count END
      FROM card
     WHERE card.card_module_id = module.module_id
  ) AS module_card_count,
  module_source_language_code,
  module_target_language_code,
  module_is_owner,
  (
    SELECT COUNT(*)
      FROM card_progress
      JOIN card ON card.card_id = card_progress.card_progress_card_id
     WHERE card_progress.card_progress_module_id = module.module_id
       AND card_progress.card_progress_is_learned = 1
  ) AS module_learned_card_count,
  (
    SELECT MAX(card_progress.card_progress_answered_at)
      FROM card_progress
      JOIN card ON card.card_id = card_progress.card_progress_card_id
     WHERE card_progress.card_progress_module_id = module.module_id
  ) AS module_progress_updated_at,
  module_created_at,
  module_updated_at
`;

function mapModuleRow(row: ModuleRow): Module {
  return {
    id: row.module_id,
    authorId: row.module_author_id,
    title: row.module_title,
    description: row.module_description,
    isPublic: row.module_is_public === 1,
    cardCount: row.module_card_count,
    sourceLanguageCode: row.module_source_language_code,
    targetLanguageCode: row.module_target_language_code,
    isOwner: row.module_is_owner === 1,
    learnedCardCount: row.module_learned_card_count,
    progressUpdatedAt: row.module_progress_updated_at,
    createdAt: row.module_created_at,
    updatedAt: row.module_updated_at,
  };
}

/**
 * Список модулей из локальной базы — единственный источник для UI.
 * Порядок совпадает с сервером (`module_updated_at DESC`): сначала самые
 * свежие — только что созданные или недавно изменённые.
 */
export async function listModules(): Promise<Module[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<ModuleRow>(
    `SELECT ${MODULE_COLUMNS} FROM module ORDER BY module_updated_at DESC, module_id`,
  );

  return rows.map(mapModuleRow);
}

/**
 * Модуль по идентификатору из локальной базы — например, для заголовка
 * экрана изучения. `null` — модуля в кэше нет.
 */
export async function getModule(moduleId: string): Promise<Module | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<ModuleRow>(
    `SELECT ${MODULE_COLUMNS} FROM module WHERE module_id = ?`,
    [moduleId],
  );

  return row === null ? null : mapModuleRow(row);
}

/**
 * Приводит локальную таблицу к снимку сервера в одной транзакции:
 * новые записи вставляются, изменившиеся обновляются, отсутствующие в снимке
 * удаляются (сервер уже не отдаёт мягко удалённые модули).
 */
export function replaceModulesFromServer(modules: readonly Module[]): Promise<void> {
  const syncedAt = new Date().toISOString();
  const ids = JSON.stringify(modules.map((module) => module.id));

  return enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      for (const module of modules) {
        await database.runAsync(
          `INSERT INTO module (
             module_id, module_author_id, module_title, module_description,
             module_is_public, module_card_count,
             module_source_language_code, module_target_language_code,
             module_is_owner, module_created_at, module_updated_at, module_synced_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(module_id) DO UPDATE SET
             module_author_id = excluded.module_author_id,
             module_title = excluded.module_title,
             module_description = excluded.module_description,
             module_is_public = excluded.module_is_public,
             module_card_count = excluded.module_card_count,
             module_source_language_code = excluded.module_source_language_code,
             module_target_language_code = excluded.module_target_language_code,
             module_is_owner = excluded.module_is_owner,
             module_created_at = excluded.module_created_at,
             module_updated_at = excluded.module_updated_at,
             module_synced_at = excluded.module_synced_at`,
          [
            module.id,
            module.authorId,
            module.title,
            module.description,
            module.isPublic ? 1 : 0,
            module.cardCount,
            module.sourceLanguageCode,
            module.targetLanguageCode,
            module.isOwner ? 1 : 0,
            module.createdAt,
            module.updatedAt,
            syncedAt,
          ],
        );
      }

      await database.runAsync(
        'DELETE FROM module WHERE module_id NOT IN (SELECT value FROM json_each(?))',
        [ids],
      );
    });
  });
}
