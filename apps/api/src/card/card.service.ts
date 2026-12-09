import { Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service.js';
import { FileService } from '../file/file.service.js';
import { ModuleService } from '../module/module.service.js';
import { CARD_COLUMNS, mapCardRow, type CardRow } from './card.mapper.js';
import type { CreateCardDto } from './dto/create-card.dto.js';
import type { CardDto } from './dto/card.dto.js';
import type { UpdateCardDto } from './dto/update-card.dto.js';

const MODULE_NOT_FOUND = 'Модуль не найден';
const CARD_NOT_FOUND = 'Карточка не найдена';

@Injectable()
export class CardService {
  constructor(
    private readonly database: DatabaseService,
    private readonly module: ModuleService,
    private readonly files: FileService,
  ) {}

  /** Карточки модуля по порядку; доступ — как к самому модулю. */
  async list(moduleId: string, studentId: string): Promise<CardDto[]> {
    await this.module.requireOwnedRow(moduleId, studentId);

    const result = await this.database.query<CardRow>(
      `SELECT ${CARD_COLUMNS}
         FROM card
        WHERE card_module_id = $1
        ORDER BY card_position, card_id`,
      [moduleId],
    );

    return result.rows.map(mapCardRow);
  }

  /**
   * Добавляет карточку в конец модуля.
   *
   * Позиция считается как `COALESCE(MAX(card_position) + 1, 0)` в той же
   * транзакции, что и вставка. Строка модуля блокируется (`FOR UPDATE`),
   * иначе две параллельные вставки получат одну позицию и вторая упадёт
   * на `card_module_position_ak`.
   *
   * @throws NotFoundException если модуля нет или он принадлежит другому студенту
   */
  async create(moduleId: string, studentId: string, dto: CreateCardDto): Promise<CardDto> {
    return this.database.transaction(async (client) => {
      const owned = await client.query(
        `SELECT module_id
           FROM module
          WHERE module_id = $1
            AND module_student_id = $2
          FOR UPDATE`,
        [moduleId, studentId],
      );

      if (owned.rowCount === 0) {
        throw new NotFoundException(MODULE_NOT_FOUND);
      }

      const next = await client.query<{ next_position: number }>(
        `SELECT COALESCE(MAX(card_position) + 1, 0) AS next_position
           FROM card
          WHERE card_module_id = $1`,
        [moduleId],
      );

      const fileId = dto.fileId ?? null;

      if (fileId !== null) {
        await this.files.assertAttachable(client, fileId, studentId, null);
      }

      const inserted = await client.query<CardRow>(
        `INSERT INTO card (card_module_id, card_term_source, card_term_target, card_position, card_file_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${CARD_COLUMNS}`,
        [moduleId, dto.termSource, dto.termTarget, next.rows[0]!.next_position, fileId],
      );

      await this.touchModule(client, moduleId);

      return mapCardRow(inserted.rows[0]!);
    });
  }

  /**
   * Меняет термины карточки.
   *
   * Если термин действительно изменился, прогресс этой карточки у всех
   * студентов сбрасывается: старая оценка относится к другому тексту.
   *
   * @throws NotFoundException если карточки нет или её модуль принадлежит другому студенту
   */
  async update(cardId: string, studentId: string, dto: UpdateCardDto): Promise<CardDto> {
    return this.database.transaction(async (client) => {
      const target = await client.query<{
        card_term_source: string;
        card_term_target: string;
        card_file_id: string | null;
      }>(
        `SELECT c.card_term_source, c.card_term_target, c.card_file_id
           FROM card c
           JOIN module m ON m.module_id = c.card_module_id
          WHERE c.card_id = $1
            AND m.module_student_id = $2
          FOR UPDATE OF c`,
        [cardId, studentId],
      );
      const previous = target.rows[0];

      if (previous === undefined) {
        throw new NotFoundException(CARD_NOT_FOUND);
      }

      const termSource = dto.termSource ?? previous.card_term_source;
      const termTarget = dto.termTarget ?? previous.card_term_target;
      // Отличаем «поле не передано» (не менять) от «передан null» (убрать картинку).
      const fileProvided = dto.fileId !== undefined;
      const fileId = fileProvided ? (dto.fileId ?? null) : previous.card_file_id;

      if (fileProvided && fileId !== null) {
        await this.files.assertAttachable(client, fileId, studentId, cardId);
      }

      const updated = await client.query<CardRow>(
        `UPDATE card
            SET card_term_source = $2,
                card_term_target = $3,
                card_file_id = $4,
                card_updated_at = now()
          WHERE card_id = $1
        RETURNING ${CARD_COLUMNS}`,
        [cardId, termSource, termTarget, fileId],
      );
      const row = updated.rows[0]!;

      // Старое изображение принадлежало только этой карточке: байты удаляем.
      if (previous.card_file_id !== null && previous.card_file_id !== fileId) {
        await this.files.remove(client, previous.card_file_id);
      }

      if (
        termSource !== previous.card_term_source ||
        termTarget !== previous.card_term_target
      ) {
        await client.query(
          `UPDATE card_progress
              SET card_progress_is_learned = false,
                  card_progress_is_unlearned = false,
                  card_progress_is_current = false,
                  card_progress_updated_at = now(),
                  card_progress_answered_at = NULL
            WHERE card_progress_card_id = $1`,
          [cardId],
        );
      }

      await this.touchModule(client, row.card_module_id);

      return mapCardRow(row);
    });
  }

  /**
   * Удаляет карточку вместе с её изображением.
   *
   * Файл принадлежит только этой карточке, поэтому его байты удаляются
   * безусловно (отдельного хранилища с общими файлами нет).
   *
   * @throws NotFoundException если карточки нет или её модуль принадлежит другому студенту
   */
  async remove(cardId: string, studentId: string): Promise<void> {
    await this.database.transaction(async (client) => {
      const found = await client.query<{ card_module_id: string; card_file_id: string | null }>(
        `SELECT c.card_module_id, c.card_file_id
           FROM card c
           JOIN module m ON m.module_id = c.card_module_id
          WHERE c.card_id = $1
            AND m.module_student_id = $2
          FOR UPDATE OF c`,
        [cardId, studentId],
      );
      const row = found.rows[0];

      if (row === undefined) {
        throw new NotFoundException(CARD_NOT_FOUND);
      }

      await client.query('DELETE FROM card WHERE card_id = $1', [cardId]);

      if (row.card_file_id !== null) {
        await this.files.remove(client, row.card_file_id);
      }

      await this.touchModule(client, row.card_module_id);
    });
  }

  /**
   * Дублирует карточку: копия встаёт сразу за оригиналом, остальные карточки
   * сдвигаются на одну позицию вниз. Тексты совпадают, изображение копируется
   * в новый файл: один файл не может стоять в двух карточках (`card_file_ak`).
   *
   * Позиции уникальны в модуле (`card_module_position_ak`), поэтому сдвиг идёт
   * в два шага через отрицательные значения: временная позиция гарантированно
   * не совпадёт с занятой, тогда как обычный `card_position + 1` упал бы на
   * уникальном индексе.
   *
   * @throws NotFoundException если карточки нет или её модуль принадлежит другому студенту
   */
  async duplicate(cardId: string, studentId: string): Promise<CardDto> {
    return this.database.transaction(async (client) => {
      const found = await client.query<{
        card_module_id: string;
        card_term_source: string;
        card_term_target: string;
        card_position: number;
        card_file_id: string | null;
      }>(
        `SELECT c.card_module_id, c.card_term_source, c.card_term_target,
                c.card_position, c.card_file_id
           FROM card c
           JOIN module m ON m.module_id = c.card_module_id
          WHERE c.card_id = $1
            AND m.module_student_id = $2
          FOR UPDATE OF c`,
        [cardId, studentId],
      );
      const source = found.rows[0];

      if (source === undefined) {
        throw new NotFoundException(CARD_NOT_FOUND);
      }

      // Строка модуля блокируется так же, как при добавлении карточки: иначе
      // параллельная вставка заняла бы ту же позицию.
      await client.query('SELECT 1 FROM module WHERE module_id = $1 FOR UPDATE', [
        source.card_module_id,
      ]);

      await client.query(
        `UPDATE card
            SET card_position = -card_position - 1
          WHERE card_module_id = $1
            AND card_position > $2`,
        [source.card_module_id, source.card_position],
      );
      await client.query(
        `UPDATE card
            SET card_position = -card_position
          WHERE card_module_id = $1
            AND card_position < 0`,
        [source.card_module_id],
      );

      let fileId: string | null = null;

      if (source.card_file_id !== null) {
        const copied = await client.query<{ file_id: string }>(
          `INSERT INTO file (
             file_student_id, file_name, file_mime_type, file_size, file_sha256,
             file_width, file_height, file_content
           )
           SELECT $2, file_name, file_mime_type, file_size, file_sha256,
                  file_width, file_height, file_content
             FROM file
            WHERE file_id = $1
           RETURNING file_id`,
          [source.card_file_id, studentId],
        );
        fileId = copied.rows[0]?.file_id ?? null;
      }

      const inserted = await client.query<CardRow>(
        `INSERT INTO card (
           card_module_id, card_term_source, card_term_target, card_position, card_file_id
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${CARD_COLUMNS}`,
        [
          source.card_module_id,
          source.card_term_source,
          source.card_term_target,
          source.card_position + 1,
          fileId,
        ],
      );

      await this.touchModule(client, source.card_module_id);

      return mapCardRow(inserted.rows[0]!);
    });
  }

  /** Меняет `module_updated_at`: по нему клиент определяет изменённые модули. */
  private async touchModule(client: PoolClient, moduleId: string): Promise<void> {
    await client.query('UPDATE module SET module_updated_at = now() WHERE module_id = $1', [moduleId]);
  }
}
