import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import {
  isCheckViolation,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../database/database.errors.js';
import { LanguageService } from '../language/language.service.js';
import type { CreateModuleDto } from './dto/create-module.dto.js';
import type { ModuleDto } from './dto/module.dto.js';
import type { UpdateModuleDto } from './dto/update-module.dto.js';
import {
  MODULE_COLUMNS,
  MODULE_VIEW_COLUMNS_M,
  mapModuleRow,
  type ModuleRow,
} from './module.mapper.js';

const MODULE_STUDENT_TITLE_AK = 'module_student_title_ak';
const MODULE_NOT_FOUND = 'Модуль не найден';
const MODULE_TITLE_TAKEN = 'Модуль с таким названием уже есть';

@Injectable()
export class ModuleService {
  constructor(
    private readonly database: DatabaseService,
    private readonly languages: LanguageService,
  ) {}

  /** @throws ConflictException если у студента уже есть модуль с таким названием */
  async create(studentId: string, dto: CreateModuleDto): Promise<ModuleDto> {
    // Пара по умолчанию берётся из профиля; модуль её «запоминает», чтобы
    // смена профиля не переименовывала старые карточки.
    const defaults = await this.database.query<{ source: string; target: string }>(
      `SELECT student_source_language_code AS source, student_target_language_code AS target
         FROM student
        WHERE student_id = $1`,
      [studentId],
    );
    const source = dto.sourceLanguageCode ?? defaults.rows[0]?.source ?? 'ru';
    const target = dto.targetLanguageCode ?? defaults.rows[0]?.target ?? 'en';

    await this.languages.assertPair(source, target);

    try {
      const result = await this.database.query<ModuleRow>(
        `INSERT INTO module (
           module_student_id, module_title, module_description, module_is_public,
           module_source_language_code, module_target_language_code
         )
         VALUES ($1, $2, $3, false, $4, $5)
         RETURNING ${MODULE_COLUMNS}, 0 AS card_count,
                   0 AS learned_card_count,
                   NULL::timestamptz AS progress_updated_at`,
        [studentId, dto.title, dto.description ?? null, source, target],
      );

      return mapModuleRow(result.rows[0]!, studentId);
    } catch (error) {
      if (isUniqueViolation(error, MODULE_STUDENT_TITLE_AK)) {
        throw new ConflictException(MODULE_TITLE_TAKEN);
      }

      if (isCheckViolation(error, 'module_languages_ck')) {
        throw new BadRequestException('Исходный язык и язык перевода должны различаться');
      }

      if (isForeignKeyViolation(error)) {
        throw new BadRequestException('Неизвестный код языка');
      }

      throw error;
    }
  }

  /**
   * Модули студента: чужие не показываются вообще, флаг `module_is_public`
   * пока не используется (когда появится общий каталог — здесь вернётся
   * условие `OR m.module_is_public`). Новые изменения — выше.
   */
  async list(studentId: string): Promise<ModuleDto[]> {
    const result = await this.database.query<ModuleRow>(
      `SELECT ${MODULE_VIEW_COLUMNS_M}
         FROM module m
        WHERE m.module_student_id = $1
        ORDER BY m.module_updated_at DESC, m.module_id`,
      [studentId],
    );

    return result.rows.map((row) => mapModuleRow(row, studentId));
  }

  async findOwned(moduleId: string, studentId: string): Promise<ModuleDto> {
    return mapModuleRow(await this.requireOwnedRow(moduleId, studentId), studentId);
  }

  /**
   * Строка модуля студента. Чужой модуль неотличим от несуществующего.
   * @throws NotFoundException если модуля нет или он принадлежит другому студенту
   */
  async requireOwnedRow(moduleId: string, studentId: string): Promise<ModuleRow> {
    const result = await this.database.query<ModuleRow>(
      `SELECT ${MODULE_VIEW_COLUMNS_M}
         FROM module m
        WHERE m.module_id = $1
          AND m.module_student_id = $2`,
      [moduleId, studentId],
    );
    const row = result.rows[0];

    if (row === undefined) {
      throw new NotFoundException(MODULE_NOT_FOUND);
    }

    return row;
  }

  /** @throws NotFoundException если модуля нет или он принадлежит другому студенту */
  async update(moduleId: string, studentId: string, dto: UpdateModuleDto): Promise<ModuleDto> {
    // Отличаем «поле не передано» от «передан null».
    const descriptionProvided = dto.description !== undefined;
    const languagesProvided =
      dto.sourceLanguageCode !== undefined || dto.targetLanguageCode !== undefined;

    if (languagesProvided) {
      const current = await this.requireOwnedRow(moduleId, studentId);
      await this.languages.assertPair(
        dto.sourceLanguageCode ?? current.module_source_language_code,
        dto.targetLanguageCode ?? current.module_target_language_code,
      );
    }

    try {
      const result = await this.database.query<ModuleRow>(
        `WITH updated AS (
           UPDATE module
              SET module_title = COALESCE($3::text, module_title),
                  module_description = CASE
                    WHEN $4::boolean THEN $5::text
                    ELSE module_description
                  END,
                  module_source_language_code =
                    COALESCE($6::text, module_source_language_code),
                  module_target_language_code =
                    COALESCE($7::text, module_target_language_code),
                  module_updated_at = now()
            WHERE module_id = $1
              AND module_student_id = $2
          RETURNING ${MODULE_COLUMNS}
         )
         SELECT u.module_id, u.module_student_id, u.module_title, u.module_description,
                u.module_is_public, u.module_source_language_code,
                u.module_target_language_code, u.module_created_at, u.module_updated_at,
                (SELECT COUNT(*) FROM card c WHERE c.card_module_id = u.module_id) AS card_count,
                (SELECT COUNT(*)
                   FROM card_progress p
                  WHERE p.card_progress_student_id = u.module_student_id
                    AND p.card_progress_module_id = u.module_id
                    AND p.card_progress_is_learned) AS learned_card_count,
                (SELECT MAX(p.card_progress_updated_at)
                   FROM card_progress p
                  WHERE p.card_progress_student_id = u.module_student_id
                    AND p.card_progress_module_id = u.module_id
                    AND (p.card_progress_is_learned OR p.card_progress_is_unlearned))
                  AS progress_updated_at
           FROM updated u`,
        [
          moduleId,
          studentId,
          dto.title ?? null,
          descriptionProvided,
          dto.description ?? null,
          dto.sourceLanguageCode ?? null,
          dto.targetLanguageCode ?? null,
        ],
      );
      const row = result.rows[0];

      if (row === undefined) {
        throw new NotFoundException(MODULE_NOT_FOUND);
      }

      return mapModuleRow(row, studentId);
    } catch (error) {
      if (isUniqueViolation(error, MODULE_STUDENT_TITLE_AK)) {
        throw new ConflictException(MODULE_TITLE_TAKEN);
      }

      if (isCheckViolation(error, 'module_languages_ck')) {
        throw new BadRequestException('Исходный язык и язык перевода должны различаться');
      }

      if (isForeignKeyViolation(error)) {
        throw new BadRequestException('Неизвестный код языка');
      }

      throw error;
    }
  }

  /** @throws NotFoundException если модуля нет или он принадлежит другому студенту */
  async remove(moduleId: string, studentId: string): Promise<void> {
    const result = await this.database.query(
      'DELETE FROM module WHERE module_id = $1 AND module_student_id = $2',
      [moduleId, studentId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException(MODULE_NOT_FOUND);
    }
  }
}
