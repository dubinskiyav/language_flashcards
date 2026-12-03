import { apiRequest } from './http';

interface TranslateResult {
  translated: string;
}

/**
 * Перевод термина между языками справочника (коды ISO 639-1).
 *
 * Кэша нет: каждый вызов уходит на сервер и дальше в сервис перевода.
 */
export function translateText(text: string, from: string, to: string): Promise<TranslateResult> {
  return apiRequest<TranslateResult>('/translate', { method: 'POST', body: { text, from, to } });
}
