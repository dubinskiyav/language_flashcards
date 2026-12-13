import { fetchModules } from '@/src/api/modules';
import { replaceModulesFromServer } from '@/src/db/modules.repo';

import { syncServerProgress } from './progress.sync';

/** Итог обновления списка модулей с сервера. */
export type ModulesSyncOutcome =
  | { ok: true; count: number }
  | { ok: false; error: unknown };

/**
 * Забирает список модулей с сервера и приводит к нему локальную таблицу.
 * Вызывающий код после успеха перечитывает список из SQLite — UI всегда
 * показывает локальные данные, а не ответ сервера.
 */
export async function syncModulesFromServer(): Promise<ModulesSyncOutcome> {
  try {
    const modules = await fetchModules();
    await replaceModulesFromServer(modules);

    // Прогресс, сделанный на других устройствах, подтягиваем после списка и в
    // фоне: список показывается сразу, ошибки прогресса пользователю не видны.
    void syncServerProgress(modules);

    return { ok: true, count: modules.length };
  } catch (error) {
    return { ok: false, error };
  }
}
