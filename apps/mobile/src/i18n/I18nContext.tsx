import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/src/auth/AuthContext';
import { formatCompactDateTime as formatCompact } from '@/src/utils/datetime';

import { DEFAULT_UI_LOCALE, interpolate, setCurrentLocale } from './currentLocale';
import type { TranslationParams } from './currentLocale';
import { isUiLocale, pluralKey, TRANSLATIONS } from './translations';
import type { TranslationKey, UiLocale } from './translations';

const UI_LOCALE_STORAGE_KEY = 'languageFlashcards.uiLocale';

/** Прошлый выбор языка: на телефоне — SecureStore, в вебе — localStorage. */
async function readStoredLocale(): Promise<UiLocale | null> {
  try {
    const stored =
      Platform.OS === 'web'
        ? window.localStorage.getItem(UI_LOCALE_STORAGE_KEY)
        : await SecureStore.getItemAsync(UI_LOCALE_STORAGE_KEY);

    return isUiLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

async function storeLocale(locale: UiLocale): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      window.localStorage.setItem(UI_LOCALE_STORAGE_KEY, locale);
    } else {
      await SecureStore.setItemAsync(UI_LOCALE_STORAGE_KEY, locale);
    }
  } catch {
    // Хранилище недоступно: выбор проживёт до перезапуска приложения.
  }
}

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
  const { student, updateStudent } = useAuth();
  const [storedLocale, setStoredLocale] = useState<UiLocale>(DEFAULT_UI_LOCALE);
  /** Явный выбор пользователя в этом сеансе: применяется сразу, даже офлайн. */
  const [localChoice, setLocalChoice] = useState<UiLocale | null>(null);

  // Сохранённый выбор подтягиваем после монтирования: SecureStore асинхронный.
  useEffect(() => {
    let cancelled = false;

    void readStoredLocale().then((stored) => {
      if (!cancelled && stored !== null) {
        setStoredLocale(stored);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Профиль — источник истины для вошедшего студента: если пользователь ещё не
  // выбрал язык в этом сеансе, показываем язык из профиля.
  const profileLocale: UiLocale | null = isUiLocale(student?.uiLocale) ? student.uiLocale : null;
  const locale: UiLocale = localChoice ?? profileLocale ?? storedLocale;

  // Держим язык для модулей вне React (например, тексты ошибок в `http.ts`).
  useEffect(() => {
    setCurrentLocale(locale);
  }, [locale]);

  const setLocale = useCallback(
    (next: UiLocale) => {
      setLocalChoice(next);
      setCurrentLocale(next);
      void storeLocale(next);

      // Вошедшему студенту выбор синхронизируется с профилем; гость — только локально.
      if (student !== null) {
        void updateStudent({ uiLocale: next }).catch(() => undefined);
      }
    },
    [student, updateStudent],
  );

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams): string =>
      interpolate(TRANSLATIONS[locale][key], params),
    [locale],
  );

  const cardsCount = useCallback(
    (count: number): string => t(pluralKey(locale, count), { count }),
    [locale, t],
  );

  const formatDate = useCallback(
    (iso: string): string => new Date(iso).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US'),
    [locale],
  );

  const formatCompactDateTime = useCallback(
    (iso: string): string => formatCompact(iso, locale),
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
