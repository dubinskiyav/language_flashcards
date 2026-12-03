import { apiRequest } from './http';

export type TranslateLanguage = 'ru' | 'en';

interface TranslateResult {
  translated: string;
}

/**
 * Перевод термина между русским и английским.
 *
 * Кэша нет: каждый вызов уходит на сервер и дальше в сервис перевода.
 */
export function translateText(
  text: string,
  from: TranslateLanguage,
  to: TranslateLanguage,
): Promise<TranslateResult> {
  return apiRequest<TranslateResult>('/translate', { method: 'POST', body: { text, from, to } });
}
