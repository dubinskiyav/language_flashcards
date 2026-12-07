import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { useAuth } from '../auth/AuthContext';
import {
  isUiLocale,
  pluralKey,
  TRANSLATIONS,
  type TranslationKey,
  type UiLocale,
} from './translations';

const UI_LOCALE_STORAGE_KEY = 'languageFlashcards.uiLocale';
const DEFAULT_UI_LOCALE: UiLocale = 'ru';

/**
 * Короткие названия месяцев для компактной даты. Для `ru` — 3-буквенные
 * формы в родительном падеже, как в мобильном приложении («6 ноя»), а не
 * 4-буквенные, которые вернул бы Intl («6 нояб.»).
 */
const MONTHS_SHORT: Record<UiLocale, readonly string[]> = {
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

function readStoredLocale(): UiLocale {
  try {
    const stored = window.localStorage.getItem(UI_LOCALE_STORAGE_KEY);

    return isUiLocale(stored) ? stored : DEFAULT_UI_LOCALE;
  } catch {
    return DEFAULT_UI_LOCALE;
  }
}

function storeLocale(locale: UiLocale): void {
  try {
    window.localStorage.setItem(UI_LOCALE_STORAGE_KEY, locale);
  } catch {
    // Приватный режим: выбор проживёт до перезагрузки.
  }
}

export type TranslationParams = Record<string, string | number>;

export interface I18nContextValue {
  locale: UiLocale;
  /** Локальный выбор; для авторизованного студента сохраняется в профиль. */
  setLocale: (locale: UiLocale) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
  /** «1 карточка», «2 карточки», «1 card», «2 cards». */
  cardsCount: (count: number) => string;
  formatDate: (iso: string) => string;
  /**
   * Компактная дата-время в часовом поясе устройства:
   * «11:21» (сегодня), «вчера 11:21», «позавчера 11:21»,
   * «6 ноя 11:21» (тот же год), «6 ноя 2025 11:21» (другой год).
   */
  formatCompactDateTime: (iso: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const { student } = useAuth();
  const [storedLocale, setStoredLocale] = useState<UiLocale>(readStoredLocale);

  // Профиль — источник истины для вошедшего студента; выбор гостя живёт локально.
  const locale: UiLocale = isUiLocale(student?.uiLocale) ? student.uiLocale : storedLocale;

  const setLocale = useCallback((next: UiLocale) => {
    storeLocale(next);
    setStoredLocale(next);
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams): string => {
      const template = TRANSLATIONS[locale][key];

      if (params === undefined) {
        return template;
      }

      return template.replace(/\{(\w+)\}/g, (match, name: string) =>
        name in params ? String(params[name]) : match,
      );
    },
    [locale],
  );

  const cardsCount = useCallback(
    (count: number): string => t(pluralKey(locale, count), { count }),
    [locale, t],
  );

  const formatDate = useCallback(
    (iso: string): string =>
      new Date(iso).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US'),
    [locale],
  );

  // Относительные подписи и компактный вид задаём сами, а не через Intl:
  // «11:21» (сегодня), «вчера 11:21», «позавчера 11:21», «6 ноя 11:21»
  // (тот же год), «6 ноя 2025 11:21» (другой год). Время локальное для
  // устройства: прогресс хранится в UTC, а показываем его в поясе пользователя.
  const formatCompactDateTime = useCallback(
    (iso: string): string => {
      const date = new Date(iso);

      if (Number.isNaN(date.getTime())) {
        return '';
      }

      const pad = (value: number) => String(value).padStart(2, '0');
      const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;

      const startOfDay = (value: Date) =>
        new Date(value.getFullYear(), value.getMonth(), value.getDate());
      const dayDiff = Math.round(
        (startOfDay(new Date()).getTime() - startOfDay(date).getTime()) / 86_400_000,
      );

      if (dayDiff === 0) {
        return time;
      }

      const relative =
        locale === 'ru'
          ? { yesterday: 'вчера', dayBefore: 'позавчера' }
          : { yesterday: 'yesterday', dayBefore: 'day before yesterday' };

      if (dayDiff === 1) {
        return `${relative.yesterday} ${time}`;
      }

      if (dayDiff === 2) {
        return `${relative.dayBefore} ${time}`;
      }

      const month = MONTHS_SHORT[locale][date.getMonth()];
      const day = String(date.getDate());
      const year = date.getFullYear();

      if (year === new Date().getFullYear()) {
        return `${day} ${month} ${time}`;
      }

      return `${day} ${month} ${year} ${time}`;
    },
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t, cardsCount, formatDate, formatCompactDateTime }),
    [locale, setLocale, t, cardsCount, formatDate, formatCompactDateTime],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);

  if (context === null) {
    throw new Error('useI18n используется вне I18nProvider');
  }

  return context;
}
