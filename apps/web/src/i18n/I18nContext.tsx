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

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t, cardsCount, formatDate }),
    [locale, setLocale, t, cardsCount, formatDate],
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
