import { BadRequestException, Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import type { LanguageDto } from './dto/language.dto.js';
import { LANGUAGE_COLUMNS, mapLanguageRow, type LanguageRow } from './language.mapper.js';

/**
 * Языки интерфейса, для которых в приложении есть каталог строк.
 * Добавление нового языка интерфейса — это новый файл каталога и строка здесь.
 */
export const SUPPORTED_UI_LOCALES = ['ru', 'en'] as const;
export type UiLocale = (typeof SUPPORTED_UI_LOCALES)[number];

@Injectable()
export class LanguageService {
  constructor(private readonly database: DatabaseService) {}

  /** Весь справочник по алфавиту английских названий. */
  async list(): Promise<LanguageDto[]> {
    const result = await this.database.query<LanguageRow>(
      `SELECT ${LANGUAGE_COLUMNS} FROM language ORDER BY language_name_en, language_code`,
    );

    return result.rows.map(mapLanguageRow);
  }

  /** @throws BadRequestException если хотя бы одного кода нет в справочнике */
  async assertSupported(codes: readonly string[]): Promise<void> {
    const unique = [...new Set(codes)];
    const result = await this.database.query<{ language_code: string }>(
      'SELECT language_code FROM language WHERE language_code = ANY($1::text[])',
      [unique],
    );
    const known = new Set(result.rows.map((row) => row.language_code));
    const unknown = unique.filter((code) => !known.has(code));

    if (unknown.length > 0) {
      throw new BadRequestException(`Неизвестный код языка: ${unknown.join(', ')}`);
    }
  }

  /**
   * Проверяет пару языков профиля или модуля.
   * @throws BadRequestException если код неизвестен или языки совпадают
   */
  async assertPair(sourceLanguageCode: string, targetLanguageCode: string): Promise<void> {
    if (sourceLanguageCode === targetLanguageCode) {
      throw new BadRequestException('Исходный язык и язык перевода должны различаться');
    }

    await this.assertSupported([sourceLanguageCode, targetLanguageCode]);
  }

  /** @throws BadRequestException если для языка интерфейса нет каталога строк */
  assertUiLocale(uiLocale: string): void {
    if (!(SUPPORTED_UI_LOCALES as readonly string[]).includes(uiLocale)) {
      throw new BadRequestException(
        `Язык интерфейса пока поддерживает только: ${SUPPORTED_UI_LOCALES.join(', ')}`,
      );
    }
  }
}
