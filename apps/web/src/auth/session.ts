import { clearAuth } from '../api/auth';
import { ApiError, getStoredRefreshToken, refreshSession } from '../api/http';
import { fetchMe } from '../api/students';
import type { Student } from '../api/types';
import { logAuth } from '../utils/authLog';

/**
 * Восстанавливает сессию при старте приложения: refresh-токен из localStorage
 * меняется на новую пару, затем подтягивается профиль. `null` — сессии нет.
 *
 * Причину, по которой восстановить не удалось, пишет в журнал (`logAuth`):
 * по нему видно, это отозванный токен, чужая вкладка или недоступная сеть.
 */
export async function restoreSession(): Promise<Student | null> {
  if (getStoredRefreshToken() === null) {
    logAuth('restore:no-token');
    return null;
  }

  logAuth('restore:start');

  try {
    if (!(await refreshSession())) {
      // Причину отказа уже записал `requestRefresh` (`refresh:fail`).
      logAuth('restore:refresh-rejected');
      clearAuth();
      return null;
    }

    const student = await fetchMe();
    logAuth('restore:ok');

    return student;
  } catch (error) {
    // Токен точно недействителен — чистим. Сетевая ошибка (status 0) не повод
    // разлогинивать: пользователь может просто открыть сайт без сети.
    logAuth('restore:error', {
      status: error instanceof ApiError ? error.status : null,
      message: error instanceof Error ? error.message : String(error),
    });

    if (error instanceof ApiError && error.status === 401) {
      clearAuth();
    }

    return null;
  }
}
