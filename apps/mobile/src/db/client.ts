import * as SQLite from 'expo-sqlite';

/**
 * Локальная база — основное хранилище списка модулей для UI.
 * Имена таблиц и полей: имя_поля = имя_таблицы_имя_поля.
 */
const DATABASE_NAME = 'language_flashcards.db';

/**
 * Миграции применяются по порядку; индекс в массиве — версия схемы.
 * Текущая версия хранится в `PRAGMA user_version`.
 */
const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE IF NOT EXISTS module (
    module_id          TEXT PRIMARY KEY NOT NULL,
    module_author_id   TEXT NOT NULL,
    module_title       TEXT NOT NULL,
    module_description TEXT,
    module_is_public   INTEGER NOT NULL,
    module_card_count  INTEGER NOT NULL,
    module_is_owner    INTEGER NOT NULL,
    module_created_at  TEXT NOT NULL,
    module_updated_at  TEXT NOT NULL,
    module_synced_at   TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS ix_module_updated_at ON module (module_updated_at);
  `,
  `
  CREATE TABLE IF NOT EXISTS card (
    card_id        TEXT PRIMARY KEY NOT NULL,
    card_module_id TEXT NOT NULL,
    card_term_ru   TEXT NOT NULL,
    card_term_en   TEXT NOT NULL,
    card_position  INTEGER NOT NULL,
    card_synced_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS ix_card_module_id ON card (card_module_id, card_position);

  CREATE TABLE IF NOT EXISTS card_progress (
    card_progress_card_id    TEXT PRIMARY KEY NOT NULL,
    card_progress_module_id  TEXT NOT NULL,
    card_progress_is_learned INTEGER NOT NULL,
    card_progress_is_current INTEGER NOT NULL DEFAULT 0,
    card_progress_updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS ix_card_progress_module_id
    ON card_progress (card_progress_module_id);
  `,
  `
  ALTER TABLE card_progress
    ADD COLUMN card_progress_is_unlearned INTEGER NOT NULL DEFAULT 0;
  `,
  `
  ALTER TABLE card RENAME COLUMN card_term_ru TO card_term_source;
  ALTER TABLE card RENAME COLUMN card_term_en TO card_term_target;
  `,
  `
  ALTER TABLE module ADD COLUMN module_source_language_code TEXT NOT NULL DEFAULT 'ru';
  ALTER TABLE module ADD COLUMN module_target_language_code TEXT NOT NULL DEFAULT 'en';
  `,
  `
  ALTER TABLE card_progress ADD COLUMN card_progress_answered_at TEXT;

  UPDATE card_progress
     SET card_progress_answered_at = card_progress_updated_at
   WHERE card_progress_is_learned = 1 OR card_progress_is_unlearned = 1;
  `,
  `
  ALTER TABLE card ADD COLUMN card_file_id TEXT;
  `,
  `
  CREATE TABLE IF NOT EXISTS app_flag (
    app_flag_key   TEXT PRIMARY KEY NOT NULL,
    app_flag_value TEXT NOT NULL
  );
  `,
];

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(database: SQLite.SQLiteDatabase): Promise<void> {
  const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version]!;

    await database.withTransactionAsync(async () => {
      await database.execAsync(sql);
      await database.execAsync(`PRAGMA user_version = ${version + 1}`);
    });

    version += 1;
  }
}

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await database.execAsync('PRAGMA journal_mode = WAL');
  await migrate(database);

  return database;
}

/** Единственное подключение на всё приложение. */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  databasePromise ??= openDatabase().catch((error: unknown) => {
    databasePromise = null;
    throw error;
  });

  return databasePromise;
}
