import { apiRequest } from './http';

/** Сколько ждём перевод, прежде чем показать ошибку и разблокировать кнопку. */
export const TRANSLATE_TIMEOUT_MS = 5_000;

interface TranslateResult {
  translated: string;
}

/**
 * Перевод не уложился в отведённое время.
 *
 * Отдельный тип, а не `ApiError(0, ...)`: интерфейс должен показать понятный
 * текст на выбранном языке, а не сообщение про отсутствие связи.
 */
export class TranslateTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Перевод не ответил за ${timeoutMs / 1000} с`);
    this.name = 'TranslateTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Перевод термина между языками справочника (коды ISO 639-1).
 *
 * Кэша нет: каждый вызов уходит на сервер и дальше в сервис перевода. Запрос
 * обрывается через `TRANSLATE_TIMEOUT_MS`: внешний сервис иногда не отвечает
 * минутами, и без таймаута кнопка навсегда оставалась на «…».
 */
export async function translateText(
  text: string,
  from: string,
  to: string,
): Promise<TranslateResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TRANSLATE_TIMEOUT_MS);

  try {
    return await apiRequest<TranslateResult>('/translate', {
      method: 'POST',
      body: { text, from, to },
      signal: controller.signal,
    });
  } catch (error) {
    // `send` превращает обрыв в `ApiError`, поэтому смотрим на сам контроллер.
    if (controller.signal.aborted) {
      throw new TranslateTimeoutError(TRANSLATE_TIMEOUT_MS);
    }

    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

