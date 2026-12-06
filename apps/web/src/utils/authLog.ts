/**
 * Журнал событий авторизации.
 *
 * Нужен, чтобы разобрать жалобу «сайт снова просит пароль»: записи видны
 * в консоли, а на телефоне (где консоль не открыть) — на самой странице входа,
 * куда пользователя выбросило. Полный журнал лежит в localStorage под ключом
 * `languageFlashcards.authLog`.
 */

const STORAGE_KEY = 'languageFlashcards.authLog';
/** Кольцевой буфер: старые записи вытесняются, чтобы журнал не рос бесконечно. */
const MAX_ENTRIES = 50;

/**
 * События, из-за которых пользователь попадает на форму входа не по своей воле:
 * именно их показывает страница входа.
 */
const FAILURE_EVENTS: ReadonlySet<string> = new Set([
  'refresh:fail',
  'refresh:network-error',
  'refresh:server-error',
  'restore:error',
  'session:expired',
  'request:401-after-refresh',
]);

export interface AuthLogEntry {
  /** ISO-время события. */
  at: string;
  /** Что произошло: `refresh:ok`, `session:expired` и т. п. */
  event: string;
  /** Подробности: код ответа, текст ошибки, путь запроса. */
  details: Record<string, unknown> | null;
}

/** Читает журнал; битые или чужие данные трактуются как пустой журнал. */
function readEntries(): AuthLogEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) ? (parsed as AuthLogEntry[]) : [];
  } catch {
    return [];
  }
}

/** Записывает событие в консоль и в журнал localStorage. */
export function logAuth(event: string, details?: Record<string, unknown>): void {
  const entry: AuthLogEntry = {
    at: new Date().toISOString(),
    event,
    details: details ?? null,
  };

  if (entry.details === null) {
    console.warn(`[auth] ${event}`);
  } else {
    console.warn(`[auth] ${event}`, entry.details);
  }

  try {
    const entries = readEntries();
    entries.push(entry);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch {
    // Приватный режим или запрет storage: журнал остаётся только в консоли.
  }
}

/**
 * Недавние события сессии, объясняющие, почему пользователь оказался на входе.
 *
 * Пустой массив — обычный первый визит или осознанный выход: показывать нечего.
 * Блок появляется, если был сбой (`refresh:fail` и т. п.) либо если сессия
 * раньше работала, а токен внезапно исчез из localStorage (чистка данных
 * браузером, приватный режим) — тогда в журнале видно `restore:ok`, затем
 * `restore:no-token`.
 */
export function recentSessionDiagnostics(withinMs = 24 * 60 * 60_000, limit = 10): AuthLogEntry[] {
  const entries = readEntries();
  const since = Date.now() - withinMs;
  const lastLogout = entries.map((entry) => entry.event).lastIndexOf('logout:user');
  // Всё до последнего явного выхода к текущей ситуации не относится.
  const recent = entries.slice(lastLogout + 1).filter((entry) => Date.parse(entry.at) >= since);

  const hasFailure = recent.some((entry) => FAILURE_EVENTS.has(entry.event));
  const hadSession = recent.some(
    (entry) => entry.event === 'restore:ok' || entry.event === 'login:ok',
  );
  const tokenLost = recent.some((entry) => entry.event === 'restore:no-token');

  return hasFailure || (hadSession && tokenLost) ? recent.slice(-limit) : [];
}

/** Строка для показа: `12:03:44 refresh:fail {"status":401}`. */
export function formatAuthLogEntry(entry: AuthLogEntry): string {
  const time = new Date(entry.at).toLocaleTimeString();
  const details = entry.details === null ? '' : ` ${JSON.stringify(entry.details)}`;

  return `${time} ${entry.event}${details}`;
}
