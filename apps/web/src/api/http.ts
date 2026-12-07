import { logAuth } from '../utils/authLog';
import type { ApiErrorBody, AuthResponse } from './types';

/** Все запросы идут относительным путём: в dev — прокси Vite, в prod — nginx. */
const API_BASE = '/api/v1';
/** Ключ, под которым refresh-токен лежит в `localStorage` (одна сессия на браузер). */
export const REFRESH_TOKEN_STORAGE_KEY = 'languageFlashcards.refreshToken';
/** Имя блокировки Web Locks: refresh выполняется по очереди во всех вкладках. */
const REFRESH_LOCK_NAME = 'languageFlashcards.auth.refresh';

/**
 * Ошибка API. `status === 0` — сеть недоступна, ответа от сервера не было;
 * `status === 401` — сессию восстановить не удалось.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;

  constructor(status: number, message: string, body: ApiErrorBody | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** JSON-тело или `FormData` для загрузки файлов (multipart/form-data). */
  body?: unknown;
  /** Подставлять access-токен и обновлять сессию при 401 (по умолчанию да). */
  auth?: boolean;
  /** Прервать запрос: используется таймаутами (перевод текста). */
  signal?: AbortSignal;
}

/** Access-токен живёт только в памяти вкладки; на диск попадает лишь refresh. */
let accessToken: string | null = null;
/**
 * Один общий refresh на все параллельные 401: лишние обмены не нужны, а
 * ожидающие запросы получают уже готовый access-токен.
 */
let refreshPromise: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getStoredRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeRefreshToken(token: string | null): void {
  try {
    if (token === null) {
      window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    } else {
      window.localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Приватный режим или запрет storage: сессия проживёт до перезагрузки.
  }
}

/** Вызывается, когда refresh-токен отозван или истёк: сессия завершена. */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

async function send(path: string, options: RequestOptions, withAuth: boolean): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: string | FormData | undefined;

  if (options.body instanceof FormData) {
    // Multipart: `Content-Type` с boundary браузер выставляет сам, вручную
    // выставленный заголовок сломал бы разбор формы на сервере.
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  if (withAuth && accessToken !== null) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  try {
    return await fetch(`${API_BASE}${path}`, {
      method: options.method ?? (body === undefined ? 'GET' : 'POST'),
      headers,
      body,
      signal: options.signal,
    });
  } catch {
    throw new ApiError(0, 'Нет соединения с сервером', null);
  }
}

async function requestRefresh(): Promise<boolean> {
  const refreshToken = getStoredRefreshToken();

  if (refreshToken === null) {
    logAuth('refresh:no-token');
    return false;
  }

  let response: Response;

  try {
    response = await send(
      '/auth/refresh',
      { method: 'POST', body: { refreshToken }, auth: false },
      false,
    );
  } catch (error) {
    // Сервер недоступен: сессия не отозвана, токен не трогаем — сеть вернётся,
    // и следующая попытка пройдёт. Это не повод показывать форму входа.
    logAuth('refresh:network-error', {
      message: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }

  if (!response.ok) {
    const error = await toApiError(response);

    // 5xx — сервер временно недоступен (деплой, перегрузка, упавшая база):
    // refresh-токен в силе, поэтому не стираем его и не считаем сессию
    // завершённой. Клиент покажет «Нет связи» и предложит повторить.
    if (error.status >= 500) {
      logAuth('refresh:server-error', { status: error.status, message: error.message });
      throw error;
    }

    // 401 значит, что сессии больше нет: refresh-токен отозван (выход или смена
    // пароля на другом устройстве) либо просрочен. Повторный обмен того же
    // токена сервер не считает ошибкой, поэтому держать его в localStorage
    // бессмысленно — выходим на форму входа.
    storeRefreshToken(null);
    setAccessToken(null);
    logAuth('refresh:fail', {
      status: error.status,
      message: error.message,
      refreshTokenCleared: true,
    });

    return false;
  }

  const data = (await response.json()) as AuthResponse;
  setAccessToken(data.tokens.accessToken);
  storeRefreshToken(data.tokens.refreshToken);
  logAuth('refresh:ok');

  return true;
}

/**
 * Один refresh на все вкладки: без блокировки каждая вкладка при загрузке
 * отправляла бы свой запрос. Блокировка не обязательна для корректности
 * (обмен идемпотентен и токен не меняется), но экономит запросы.
 * `navigator.locks` есть во всех современных браузерах; без него — как раньше.
 */
async function withRefreshLock(task: () => Promise<boolean>): Promise<boolean> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;

  if (locks === undefined || typeof locks.request !== 'function') {
    return task();
  }

  return locks.request(REFRESH_LOCK_NAME, () => task());
}

/** Обновляет пару токенов; параллельные вызовы ждут один запрос. */
export function refreshSession(): Promise<boolean> {
  refreshPromise ??= withRefreshLock(requestRefresh).finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: ApiErrorBody | null = null;

  try {
    body = (await response.json()) as ApiErrorBody;
  } catch {
    body = null;
  }

  const rawMessage = body?.message;
  const message = Array.isArray(rawMessage)
    ? rawMessage.join('; ')
    : typeof rawMessage === 'string' && rawMessage.length > 0
      ? rawMessage
      : `Ошибка запроса (${response.status})`;

  return new ApiError(response.status, message, body);
}

/**
 * Выполняет запрос и при `401` один раз обновляет сессию и повторяет его.
 * Возвращает ответ как есть: тело читает вызывающий — JSON или байты файла.
 */
async function perform(path: string, options: RequestOptions): Promise<Response> {
  const auth = options.auth ?? true;
  let response = await send(path, options, auth);

  if (response.status === 401 && auth) {
    const refreshed = await refreshSession();

    if (refreshed) {
      response = await send(path, options, true);

      // Повторный 401 после успешного refresh: access-токен не принят
      // (например, сервер перезапущен с другим JWT_SECRET).
      if (response.status === 401) {
        logAuth('request:401-after-refresh', { path });
      }
    } else {
      logAuth('session:expired', { path });
      onSessionExpired?.();
    }
  }

  return response;
}

/** Выполняет запрос к API и разбирает ответ как JSON. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await perform(path, options);

  if (!response.ok) {
    throw await toApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

/**
 * Выполняет запрос к API и возвращает тело как `Blob` (изображения карточек).
 *
 * Требуется отдельный путь, потому что содержимое файла — не JSON, а `Blob`
 * из ответа нужен, чтобы показать картинку через `URL.createObjectURL`.
 */
export async function apiRequestBlob(
  path: string,
  options: RequestOptions = {},
): Promise<Blob> {
  const response = await perform(path, options);

  if (!response.ok) {
    throw await toApiError(response);
  }

  return await response.blob();
}

