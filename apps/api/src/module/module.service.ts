import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';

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
  MODULE_COLUMNS_M,
  MODULE_VIEW_COLUMNS_M,
  mapModuleRow,
  type ModuleRow,
} from './module.mapper.js';

const MODULE_STUDENT_TITLE_AK = 'module_student_title_ak';
const MODULE_NOT_FOUND = 'Модуль не найден';
const MODULE_TITLE_TAKEN = 'Модуль с таким названием уже есть';

/** Служебный студент — владелец общих модулей библиотеки. */
const LIBRARY_OWNER_LOGIN = 'system';
const LIBRARY_MODULE_NOT_FOUND = 'Модуль библиотеки не найден';

/** Поля модуля библиотеки, которые переносятся в личную копию. */
interface LibrarySourceRow {
  module_title: string;
  module_description: string | null;
  module_source_language_code: string;
  module_target_language_code: string;
}

interface SourceCardRow {
  card_term_source: string;
  card_term_target: string;
  card_position: number;
  card_file_id: string | null;
}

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

  /**
   * Общие модули служебного студента `system` — только для просмотра.
   *
   * Прогресс не подставляем: модули принадлежат другому студенту, поэтому
   * `learnedCardCount = 0`, `progressUpdatedAt = null`. Открыть такой модуль
   * нельзя — его можно только скопировать себе (`copyFromLibrary`).
   */
  async listLibrary(viewerStudentId: string): Promise<ModuleDto[]> {
    const result = await this.database.query<ModuleRow>(
      `SELECT ${MODULE_COLUMNS_M},
              (SELECT COUNT(*) FROM card c WHERE c.card_module_id = m.module_id) AS card_count,
              0 AS learned_card_count,
              NULL::timestamptz AS progress_updated_at
         FROM module m
         JOIN student s ON s.student_id = m.module_student_id
        WHERE s.student_login = $1
        ORDER BY m.module_title, m.module_id`,
      [LIBRARY_OWNER_LOGIN],
    );

    return result.rows.map((row) => mapModuleRow(row, viewerStudentId));
  }

  /**
   * Копирует модуль библиотеки студенту вместе с карточками и изображениями.
   *
   * Название должно быть уникальным в пределах автора (`module_student_title_ak`),
   * поэтому при повторном копировании к нему добавляется «(копия)», «(копия 2)»…
   * Файл принадлежит ровно одной карточке, поэтому байты дублируются в новую
   * строку с владельцем-студентом: ссылаться на чужой файл нельзя.
   *
   * @throws NotFoundException если модуля нет в библиотеке
   */
  async copyFromLibrary(moduleId: string, studentId: string): Promise<ModuleDto> {
    return this.database.transaction(async (client) => {
      const sourceResult = await client.query<LibrarySourceRow>(
        `SELECT m.module_title, m.module_description,
                m.module_source_language_code, m.module_target_language_code
           FROM module m
           JOIN student s ON s.student_id = m.module_student_id
          WHERE m.module_id = $1
            AND s.student_login = $2`,
        [moduleId, LIBRARY_OWNER_LOGIN],
      );
      const source = sourceResult.rows[0];

      if (source === undefined) {
        throw new NotFoundException(LIBRARY_MODULE_NOT_FOUND);
      }

      // Копии одного студента выполняются по очереди: иначе два параллельных
      // запроса выберут одинаковое свободное название и один упадёт на
      // `module_student_title_ak`.
      await client.query('SELECT 1 FROM student WHERE student_id = $1 FOR UPDATE', [studentId]);

      const title = await this.uniqueModuleTitle(client, studentId, source.module_title);

      const created = await client.query<{ module_id: string }>(
        `INSERT INTO module (
           module_student_id, module_title, module_description, module_is_public,
           module_source_language_code, module_target_language_code
         )
         VALUES ($1, $2, $3, false, $4, $5)
         RETURNING ${MODULE_COLUMNS}`,
        [
          studentId,
          title,
          source.module_description,
          source.module_source_language_code,
          source.module_target_language_code,
        ],
      );
      const copyId = created.rows[0]!.module_id;

      const cards = await client.query<SourceCardRow>(
        `SELECT card_term_source, card_term_target, card_position, card_file_id
           FROM card
          WHERE card_module_id = $1
          ORDER BY card_position, card_id`,
        [moduleId],
      );

      for (const card of cards.rows) {
        let fileId: string | null = null;

        if (card.card_file_id !== null) {
          const file = await client.query<{ file_id: string }>(
            `INSERT INTO file (
               file_student_id, file_name, file_mime_type, file_size, file_sha256,
               file_width, file_height, file_content
             )
             SELECT $2, file_name, file_mime_type, file_size, file_sha256,
                    file_width, file_height, file_content
               FROM file
              WHERE file_id = $1
             RETURNING file_id`,
            [card.card_file_id, studentId],
          );
          fileId = file.rows[0]?.file_id ?? null;
        }

        await client.query(
          `INSERT INTO card (
             card_module_id, card_term_source, card_term_target, card_position, card_file_id
           )
           VALUES ($1, $2, $3, $4, $5)`,
          [copyId, card.card_term_source, card.card_term_target, card.card_position, fileId],
        );
      }

      const result = await client.query<ModuleRow>(
        `SELECT ${MODULE_VIEW_COLUMNS_M}
           FROM module m
          WHERE m.module_id = $1`,
        [copyId],
      );

      return mapModuleRow(result.rows[0]!, studentId);
    });
  }

  /**
   * Делит модуль на два: первые `keepCount` карточек остаются, остальные
   * переезжают в новый модуль. Второй модуль получает то же название с «(2)»,
   * «(3)»… — названия у одного студента уникальны (`module_student_title_ak`).
   *
   * Порядок карточек сохраняется: в новом модуле позиции начинаются с 0 и идут
   * подряд. Изображения остаются привязанными к своим карточкам (владелец —
   * тот же студент), прогресс изучения переезжает вместе с карточками, чтобы
   * выученное не потерялось.
   *
   * @throws NotFoundException если модуля нет или он принадлежит другому студенту
   * @throws BadRequestException если `keepCount` не оставляет карточек на обе части
   */
  async split(moduleId: string, studentId: string, keepCount: number): Promise<ModuleDto> {
    return this.database.transaction(async (client) => {
      const own = await client.query<{
        module_title: string;
        module_description: string | null;
        module_is_public: boolean;
        module_source_language_code: string;
        module_target_language_code: string;
      }>(
        `SELECT module_title, module_description, module_is_public,
                module_source_language_code, module_target_language_code
           FROM module
          WHERE module_id = $1
            AND module_student_id = $2
          FOR UPDATE`,
        [moduleId, studentId],
      );
      const source = own.rows[0];

      if (source === undefined) {
        throw new NotFoundException(MODULE_NOT_FOUND);
      }

      // Карточки читаем по порядку показа: граница считается по ним, а не по
      // значениям `card_position` (они могут быть неплотными).
      const cards = await client.query<{ card_id: string }>(
        `SELECT card_id
           FROM card
          WHERE card_module_id = $1
          ORDER BY card_position, card_id`,
        [moduleId],
      );

      if (keepCount >= cards.rows.length) {
        throw new BadRequestException(
          'Номер должен оставить карточки в обоих модулях: от 1 до числа карточек минус 1',
        );
      }

      const moving = cards.rows.slice(keepCount).map((row) => row.card_id);

      // Новые модули одного студента создаются по очереди: иначе параллельные
      // разделения выберут одинаковое свободное название.
      await client.query('SELECT 1 FROM student WHERE student_id = $1 FOR UPDATE', [studentId]);

      const title = await this.splitModuleTitle(client, studentId, source.module_title);

      const created = await client.query<{ module_id: string }>(
        `INSERT INTO module (
           module_student_id, module_title, module_description, module_is_public,
           module_source_language_code, module_target_language_code
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING module_id`,
        [
          studentId,
          title,
          source.module_description,
          source.module_is_public,
          source.module_source_language_code,
          source.module_target_language_code,
        ],
      );
      const targetId = created.rows[0]!.module_id;

      // Позиции переносим подряд с нуля; уникальность (модуль, позиция) не
      // мешает: новый модуль пока пуст.
      for (const [index, cardId] of moving.entries()) {
        await client.query(
          `UPDATE card
              SET card_module_id = $2,
                  card_position = $3
            WHERE card_id = $1`,
          [cardId, targetId, index],
        );
      }

      // Прогресс привязан к модулю: без переноса выученные карточки «потерялись»
      // бы в старом модуле, а в новом начались бы с нуля.
      await client.query(
        `UPDATE card_progress
            SET card_progress_module_id = $2,
                card_progress_updated_at = now()
          WHERE card_progress_module_id = $1
            AND card_progress_card_id = ANY($3::uuid[])`,
        [moduleId, targetId, moving],
      );

      await client.query('UPDATE module SET module_updated_at = now() WHERE module_id = $1', [
        moduleId,
      ]);

      const result = await client.query<ModuleRow>(
        `SELECT ${MODULE_VIEW_COLUMNS_M}
           FROM module m
          WHERE m.module_id = $1`,
        [targetId],
      );

      return mapModuleRow(result.rows[0]!, studentId);
    });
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
                (SELECT MAX(p.card_progress_answered_at)
                   FROM card_progress p
                  WHERE p.card_progress_student_id = u.module_student_id
                    AND p.card_progress_module_id = u.module_id) AS progress_updated_at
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

  /**
   * Свободное название для копии: исходное, а при занятости — «(копия)»,
   * «(копия 2)» и так далее. Названия читаем в транзакции копирования.
   */
  private async uniqueModuleTitle(
    client: PoolClient,
    studentId: string,
    baseTitle: string,
  ): Promise<string> {
    const result = await client.query<{ module_title: string }>(
      'SELECT module_title FROM module WHERE module_student_id = $1',
      [studentId],
    );
    const taken = new Set(result.rows.map((row) => row.module_title));

    if (!taken.has(baseTitle)) {
      return baseTitle;
    }

    let counter = 1;

    while (true) {
      const suffix = counter === 1 ? ' (копия)' : ` (копия ${counter})`;
      const candidate = `${baseTitle}${suffix}`;

      if (!taken.has(candidate)) {
        return candidate;
      }

      counter += 1;
    }
  }

  /**
   * Название второго модуля при разделении: «(2)», «(3)» и так далее.
   * Студент держим заблокированным (`FOR UPDATE`) — см. `split`.
   */
  private async splitModuleTitle(
    client: PoolClient,
    studentId: string,
    baseTitle: string,
  ): Promise<string> {
    const result = await client.query<{ module_title: string }>(
      'SELECT module_title FROM module WHERE module_student_id = $1',
      [studentId],
    );
    const taken = new Set(result.rows.map((row) => row.module_title));

    let counter = 2;

    while (true) {
      const candidate = `${baseTitle} (${counter})`;

      if (!taken.has(candidate)) {
        return candidate;
      }

      counter += 1;
    }
  }
}
