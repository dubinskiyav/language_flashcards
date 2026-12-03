import { useQuery } from '@tanstack/react-query';

import { apiRequest } from './http';
import { languageKeys } from './queryKeys';

/** Язык из справочника `GET /languages` (код ISO 639-1). */
export interface Language {
  code: string;
  nameEn: string;
  nameNative: string;
  dir: 'ltr' | 'rtl';
}

/** Справочник языков публичный: нужен и на странице регистрации. */
export function fetchLanguages(): Promise<Language[]> {
  return apiRequest<Language[]>('/languages', { auth: false });
}

export function useLanguages() {
  return useQuery({
    queryKey: languageKeys.list(),
    queryFn: fetchLanguages,
    staleTime: 5 * 60_000,
  });
}

/** Название языка для подписи поля: родное, иначе код. */
export function languageLabel(languages: readonly Language[], code: string): string {
  return languages.find((language) => language.code === code)?.nameNative ?? code;
}
