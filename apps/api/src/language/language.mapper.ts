import type { LanguageDto } from './dto/language.dto.js';

/** Строка `main.language` (SQL — snake_case). */
export interface LanguageRow {
  language_code: string;
  language_name_en: string;
  language_name_native: string;
  language_dir: 'ltr' | 'rtl';
}

/** Колонки справочника языков в порядке, ожидаемом `mapLanguageRow`. */
export const LANGUAGE_COLUMNS = [
  'language_code',
  'language_name_en',
  'language_name_native',
  'language_dir',
].join(', ');

export function mapLanguageRow(row: LanguageRow): LanguageDto {
  return {
    code: row.language_code,
    nameEn: row.language_name_en,
    nameNative: row.language_name_native,
    dir: row.language_dir,
  };
}
