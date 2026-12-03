import { Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service.js';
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

      const inserted = await client.query<CardRow>(
        `INSERT INTO card (card_module_id, card_term_source, card_term_target, card_position)
         VALUES ($1, $2, $3, $4)
         RETURNING ${CARD_COLUMNS}`,
        [moduleId, dto.termSource, dto.termTarget, next.rows[0]!.next_position],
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
      const target = await client.query<{ card_term_source: string; card_term_target: string }>(
        `SELECT c.card_term_source, c.card_term_target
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
      const updated = await client.query<CardRow>(
        `UPDATE card
            SET card_term_source = $2,
                card_term_target = $3,
                card_updated_at = now()
          WHERE card_id = $1
        RETURNING ${CARD_COLUMNS}`,
        [cardId, termSource, termTarget],
      );
      const row = updated.rows[0]!;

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
   * Удаляет карточку.
   *
   * @throws NotFoundException если карточки нет или её модуль принадлежит другому студенту
   */
  async remove(cardId: string, studentId: string): Promise<void> {
    await this.database.transaction(async (client) => {
      const found = await client.query<{ card_module_id: string }>(
        `SELECT c.card_module_id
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
      await this.touchModule(client, row.card_module_id);
    });
  }

  /** Меняет `module_updated_at`: по нему клиент определяет изменённые модули. */
  private async touchModule(client: PoolClient, moduleId: string): Promise<void> {
    await client.query('UPDATE module SET module_updated_at = now() WHERE module_id = $1', [moduleId]);
  }
}
