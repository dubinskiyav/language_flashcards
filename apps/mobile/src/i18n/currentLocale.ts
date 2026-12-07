import { isUiLocale, pluralKey, TRANSLATIONS } from './translations';
import type { TranslationKey, UiLocale } from './translations';

/**
 * Текущий язык интерфейса для модулей вне React: `http.ts` и подобных, где
 * нельзя вызвать хук. React-компоненты берут язык и перевод из `useI18n`;
 * провайдер держит это значение в актуальном состоянии.
 */
export type TranslationParams = Record<string, string | number>;

export const DEFAULT_UI_LOCALE: UiLocale = 'ru';

let currentLocale: UiLocale = DEFAULT_UI_LOCALE;

export function getCurrentLocale(): UiLocale {
  return currentLocale;
}

export function setCurrentLocale(locale: UiLocale): void {
  currentLocale = locale;
}

/** Подставляет параметры вида `{name}` в шаблон строки. */
export function interpolate(template: string, params?: TranslationParams): string {
  if (params === undefined) {
    return template;
  }

  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Перевод по текущему языку — для модулей вне React. */
export function translate(key: TranslationKey, params?: TranslationParams): string {
  return interpolate(TRANSLATIONS[currentLocale][key], params);
}

export { isUiLocale, pluralKey };
export type { TranslationKey, UiLocale };
