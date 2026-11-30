import { Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service.js';
import { ModuleService } from '../module/module.service.js';
import { CARD_COLUMNS, CARD_COLUMNS_C, mapCardRow, type CardRow } from './card.mapper.js';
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
    await this.module.requireVisibleRow(moduleId, studentId);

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
        `INSERT INTO card (card_module_id, card_term_ru, card_term_en, card_position)
         VALUES ($1, $2, $3, $4)
         RETURNING ${CARD_COLUMNS}`,
        [moduleId, dto.termRu, dto.termEn, next.rows[0]!.next_position],
      );

      await this.touchModule(client, moduleId);

      return mapCardRow(inserted.rows[0]!);
    });
  }

  /** @throws NotFoundException если карточки нет или её модуль принадлежит другому студенту */
  async update(cardId: string, studentId: string, dto: UpdateCardDto): Promise<CardDto> {
    return this.database.transaction(async (client) => {
      const updated = await client.query<CardRow>(
        `UPDATE card c
            SET card_term_ru = COALESCE($3::text, c.card_term_ru),
                card_term_en = COALESCE($4::text, c.card_term_en),
                card_updated_at = now()
           FROM module m
          WHERE c.card_id = $1
            AND c.card_module_id = m.module_id
            AND m.module_student_id = $2
        RETURNING ${CARD_COLUMNS_C}`,
        [cardId, studentId, dto.termRu ?? null, dto.termEn ?? null],
      );
      const row = updated.rows[0];

      if (row === undefined) {
        throw new NotFoundException(CARD_NOT_FOUND);
      }

      await this.touchModule(client, row.card_module_id);

      return mapCardRow(row);
    });
  }

  /**
   * Удаляет карточку.
   *
   * Перед удалением снимаем ссылку `study_session_current_card_id`: внешний ключ
   * `study_session_current_card_fk` объявлен с `ON DELETE CASCADE`, то есть без
   * этого шага удаление карточки удалило бы сами сессии изучения.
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

      await client.query(
        `UPDATE study_session
            SET study_session_current_card_id = NULL,
                study_session_updated_at = now()
          WHERE study_session_current_card_id = $1`,
        [cardId],
      );

      await client.query('DELETE FROM card WHERE card_id = $1', [cardId]);
      await this.touchModule(client, row.card_module_id);
    });
  }

  /** Меняет `module_updated_at`: по нему клиент определяет изменённые модули. */
  private async touchModule(client: PoolClient, moduleId: string): Promise<void> {
    await client.query('UPDATE module SET module_updated_at = now() WHERE module_id = $1', [moduleId]);
  }
}
