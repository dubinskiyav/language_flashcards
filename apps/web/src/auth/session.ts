import { clearAuth } from '../api/auth';
import { ApiError, getStoredRefreshToken, refreshSession } from '../api/http';
import { fetchMe } from '../api/students';
import type { Student } from '../api/types';
import { logAuth } from '../utils/authLog';

/**
 * Итог восстановления сессии при старте приложения.
 *
 * `anonymous` — сессии нет (первый визит, выход, отозванный или просроченный
 * токен): показываем форму входа. `unavailable` — сеть или сервер недоступны:
 * refresh-токен остался в `localStorage`, разлогинивать нельзя, пользователю
 * предлагается «Повторить».
 */
export type RestoreResult =
  | { status: 'authenticated'; student: Student }
  | { status: 'anonymous' }
  | { status: 'unavailable' };

/** Ответа нет вовсе (status 0) или сервер ответил 5xx: сессия не отозвана. */
function isUnreachable(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}

function errorDetails(error: unknown, stage: 'refresh' | 'profile'): Record<string, unknown> {
  return {
    stage,
    status: error instanceof ApiError ? error.status : null,
    message: error instanceof Error ? error.message : String(error),
  };
}

/**
 * Восстанавливает сессию при старте приложения: refresh-токен из localStorage
 * меняется на новую пару, затем подтягивается профиль.
 *
 * Причину, по которой восстановить не удалось, пишет в журнал (`logAuth`):
 * по нему видно, это отозванный токен, чужая вкладка или недоступная сеть.
 * Токен чистится только когда сервер явно отказал в сессии; сетевой сбой
 * оставляет его на месте — иначе пользователь терял бы вход без интернета.
 */
export async function restoreSession(): Promise<RestoreResult> {
  if (getStoredRefreshToken() === null) {
    logAuth('restore:no-token');
    return { status: 'anonymous' };
  }

  logAuth('restore:start');

  try {
    if (!(await refreshSession())) {
      // Причину отказа уже записал `requestRefresh` (`refresh:fail`).
      logAuth('restore:refresh-rejected');
      clearAuth();
      return { status: 'anonymous' };
    }
  } catch (error) {
    logAuth('restore:error', errorDetails(error, 'refresh'));

    if (!isUnreachable(error)) {
      clearAuth();
      return { status: 'anonymous' };
    }

    return { status: 'unavailable' };
  }

  try {
    const student = await fetchMe();
    logAuth('restore:ok');

    return { status: 'authenticated', student };
  } catch (error) {
    logAuth('restore:error', errorDetails(error, 'profile'));

    // Токен не принят — сессии действительно нет.
    if (error instanceof ApiError && error.status === 401) {
      clearAuth();
      return { status: 'anonymous' };
    }

    // Пара токенов уже обновлена, поэтому сеть/5xx — не повод выбрасывать
    // пользователя на форму входа: сессия жива, профиль догрузим позже.
    return { status: 'unavailable' };
  }
}

