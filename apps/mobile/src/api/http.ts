import * as SecureStore from 'expo-secure-store';

import { translate } from '@/src/i18n/currentLocale';

import type { ApiErrorBody, AuthResponse } from './types';

/**
 * Абсолютный адрес API: на телефоне относительные пути не работают, поэтому
 * база берётся из EXPO_PUBLIC_API_BASE_URL (см. `.env.example`).
 */
const API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://langflash.xyz/api/v1')
  .replace(/\/+$/, '');

const REFRESH_TOKEN_STORAGE_KEY = 'languageFlashcards.refreshToken';

/**
 * Предельное время ожидания ответа. Без него «зависший» запрос (например, к
 * недоступному адресу в эмуляторе) держал бы экран в состоянии загрузки
 * бесконечно: fetch в React Native по умолчанию не имеет таймаута.
 */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Итог обмена refresh-токена на новый access:
 * `ok` — сессия обновлена; `no-token` — на устройстве токена нет;
 * `rejected` — сервер отозвал токен, сессия действительно закончилась;
 * `unavailable` — сервер не ответил или ответил ошибкой: токен остаётся,
 * обмен повторится при следующем запросе.
 */
export type RefreshOutcome = 'ok' | 'no-token' | 'rejected' | 'unavailable';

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
  body?: unknown;
  /** Подставлять access-токен и обновлять сессию при 401 (по умолчанию да). */
  auth?: boolean;
}

/** Access-токен живёт только в памяти; на диск попадает лишь refresh. */
let accessToken: string | null = null;
/**
 * Один общий refresh на все параллельные 401: лишние обмены не нужны, а
 * ожидающие запросы получают уже готовый access-токен.
 */
let refreshPromise: Promise<RefreshOutcome> | null = null;
let onSessionExpired: (() => void) | null = null;

/** Кэш refresh-токена: SecureStore читается один раз за запуск приложения. */
let refreshTokenCache: string | null = null;
let refreshTokenLoaded = false;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export async function getStoredRefreshToken(): Promise<string | null> {
  if (!refreshTokenLoaded) {
    try {
      refreshTokenCache = await SecureStore.getItemAsync(REFRESH_TOKEN_STORAGE_KEY);
    } catch {
      refreshTokenCache = null;
    }

    refreshTokenLoaded = true;
  }

  return refreshTokenCache;
}

export async function storeRefreshToken(token: string | null): Promise<void> {
  refreshTokenCache = token;
  refreshTokenLoaded = true;

  try {
    if (token === null) {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_STORAGE_KEY);
    } else {
      await SecureStore.setItemAsync(REFRESH_TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Хранилище недоступно: сессия проживёт до перезапуска приложения.
  }
}

/** Вызывается, когда refresh-токен отозван или истёк: сессия завершена. */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

async function send(path: string, options: RequestOptions, withAuth: boolean): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: string | undefined;

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  if (withAuth && accessToken !== null) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(`${API_BASE}${path}`, {
      method: options.method ?? (body === undefined ? 'GET' : 'POST'),
      headers,
      body,
      signal: controller.signal,
    });
  } catch (error) {
    if (__DEV__) {
      // Помогает понять, почему нет сети (таймаут, отмена, DNS) — только в dev.
      console.warn('[http] request failed', `${API_BASE}${path}`, error);
    }

    throw new ApiError(0, translate('error.network'), null);
  } finally {
    clearTimeout(timeout);
  }
}

async function requestRefresh(): Promise<RefreshOutcome> {
  const refreshToken = await getStoredRefreshToken();

  if (refreshToken === null) {
    return 'no-token';
  }

  let response: Response;

  try {
    response = await send(
      '/auth/refresh',
      { method: 'POST', body: { refreshToken }, auth: false },
      false,
    );
  } catch {
    // Сеть недоступна: refresh-токен не отзываем, попробуем в следующий раз.
    return 'unavailable';
  }

  if (response.status === 400 || response.status === 401) {
    // Сервер сам отказал: токен отозван (выход, смена пароля) или истёк срок.
    await storeRefreshToken(null);
    setAccessToken(null);
    return 'rejected';
  }

  if (!response.ok) {
    // 5xx и прочие ответы (деплой, прокси, перегрузка): токен, скорее всего,
    // жив. Стирать его нельзя — иначе одно неудачное обновление разлогинит
    // пользователя навсегда.
    return 'unavailable';
  }

  const data = (await response.json()) as AuthResponse;
  setAccessToken(data.tokens.accessToken);
  await storeRefreshToken(data.tokens.refreshToken);

  return 'ok';
}

/** Обновляет пару токенов; параллельные вызовы ждут один запрос. */
export function refreshSession(): Promise<RefreshOutcome> {
  refreshPromise ??= requestRefresh().finally(() => {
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

  // 5xx — сбой на стороне сервера: NestJS отдаёт английское «Internal server
  // error», а прокси (Caddy) или упавшая база — HTML без JSON. Внутреннюю
  // формулировку пользователю не показываем: он видит понятный текст на языке
  // интерфейса (тост «Карточка удалена» / ошибка загрузки и т.п.).
  if (response.status >= 500) {
    return new ApiError(response.status, translate('error.server'), body);
  }

  const rawMessage = body?.message;
  const message = Array.isArray(rawMessage)
    ? rawMessage.join('; ')
    : typeof rawMessage === 'string' && rawMessage.length > 0
      ? rawMessage
      : translate('error.request', { status: response.status });

  return new ApiError(response.status, message, body);
}

/**
 * Выполняет запрос к API. При `401` один раз обновляет сессию и повторяет
 * запрос; если сервер отказал в обмене токена — сообщает об истечении сессии.
 * Недоступность сети или ошибка сервера сессию не завершают.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  let response = await send(path, options, auth);

  if (response.status === 401 && auth) {
    const outcome = await refreshSession();

    if (outcome === 'ok') {
      response = await send(path, options, true);
    } else if (outcome === 'unavailable') {
      // Сессия, возможно, жива — сервер просто не ответил. Не разлогиниваем:
      // показываем сетевую ошибку, обмен повторит следующий запрос.
      throw new ApiError(0, translate('error.network'), null);
    } else {
      onSessionExpired?.();
    }
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

/** Абсолютный адрес ресурса API — например, байтов изображения карточки. */
export function getApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

/**
 * Текущий access-токен. Нужен запросам, которые идут мимо `apiRequest`:
 * изображение грузит сам `<Image>`, у которого свои заголовки.
 */
export function getAccessToken(): string | null {
  return accessToken;
}
