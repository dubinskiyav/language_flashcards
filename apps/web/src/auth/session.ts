import { clearAuth } from '../api/auth';
import { ApiError, getStoredRefreshToken, refreshSession } from '../api/http';
import { fetchMe } from '../api/students';
import type { Student } from '../api/types';

/**
 * Восстанавливает сессию при старте приложения: refresh-токен из localStorage
 * меняется на новую пару, затем подтягивается профиль. `null` — сессии нет.
 */
export async function restoreSession(): Promise<Student | null> {
  if (getStoredRefreshToken() === null) {
    return null;
  }

  try {
    if (!(await refreshSession())) {
      clearAuth();
      return null;
    }

    return await fetchMe();
  } catch (error) {
    // Токен точно недействителен — чистим. Сетевая ошибка (status 0) не повод
    // разлогинивать: пользователь может просто открыть сайт без сети.
    if (error instanceof ApiError && error.status === 401) {
      clearAuth();
    }

    return null;
  }
}
