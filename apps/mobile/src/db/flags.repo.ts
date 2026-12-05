import { getDatabase } from './client';

/**
 * Флаги устройства. Хранят поведение самого приложения (что уже переснято,
 * что уже показано), а не данные сервера, поэтому лежат отдельно от модулей и
 * карточек и не участвуют в синхронизации.
 */
export async function getFlag(key: string): Promise<string | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ app_flag_value: string }>(
    'SELECT app_flag_value FROM app_flag WHERE app_flag_key = ?',
    [key],
  );

  return row?.app_flag_value ?? null;
}

/** Ставит флаг устройства: повторный вызов перезаписывает значение. */
export async function setFlag(key: string, value: string): Promise<void> {
  const database = await getDatabase();

  await database.runAsync(
    `INSERT INTO app_flag (app_flag_key, app_flag_value) VALUES (?, ?)
     ON CONFLICT(app_flag_key) DO UPDATE SET app_flag_value = excluded.app_flag_value`,
    [key, value],
  );
}
