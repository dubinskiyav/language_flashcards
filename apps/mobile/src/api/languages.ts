import { apiRequest } from './http';

/** Язык из справочника `GET /languages` (код ISO 639-1). */
export interface Language {
  code: string;
  nameEn: string;
  nameNative: string;
  dir: 'ltr' | 'rtl';
}

/**
 * Стартовый набор из миграции: показывается, пока справочник грузится или
 * недоступен (без сети регистрация всё равно не пройдёт).
 */
export const FALLBACK_LANGUAGES: readonly Language[] = [
  { code: 'ru', nameEn: 'Russian', nameNative: 'Русский', dir: 'ltr' },
  { code: 'en', nameEn: 'English', nameNative: 'English', dir: 'ltr' },
  { code: 'tr', nameEn: 'Turkish', nameNative: 'Türkçe', dir: 'ltr' },
];

/** Справочник языков публичный: нужен и на экране регистрации. */
export function fetchLanguages(): Promise<Language[]> {
  return apiRequest<Language[]>('/languages', { auth: false });
}
