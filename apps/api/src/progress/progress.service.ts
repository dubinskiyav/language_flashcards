import { Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service.js';
import { ModuleService } from '../module/module.service.js';
import type { ModuleProgressDto } from './dto/module-progress.dto.js';
import type { SaveCardAnswerDto } from './dto/save-card-answer.dto.js';
import type { SetCurrentCardDto } from './dto/set-current-card.dto.js';
import { mapProgressRow, type ProgressRow } from './progress.mapper.js';

const MODULE_NOT_FOUND = 'Модуль не найден';
const CARD_NOT_FOUND = 'Карточка не найдена';

@Injectable()
export class ProgressService {
  constructor(
    private readonly database: DatabaseService,
    private readonly module: ModuleService,
  ) {}

  /** Прогресс модуля текущего студента; чужие модули неотличимы от несуществующих. */
  async find(moduleId: string, studentId: string): Promise<ModuleProgressDto> {
    await this.module.requireOwnedRow(moduleId, studentId);

    const result = await this.database.query<ProgressRow>(
      `SELECT p.card_progress_card_id, p.card_progress_is_learned,
              p.card_progress_is_unlearned, p.card_progress_is_current,
              p.card_progress_updated_at
         FROM card_progress p
         JOIN card c
           ON c.card_id = p.card_progress_card_id
          AND c.card_module_id = p.card_progress_module_id
        WHERE p.card_progress_student_id = $1
          AND p.card_progress_module_id = $2
        ORDER BY c.card_position, c.card_id`,
      [studentId, moduleId],
    );

    const cards = result.rows.map(mapProgressRow);
    const current = cards.find((card) => card.isCurrent);

    return {
      moduleId,
      currentCardId: current?.cardId ?? null,
      cards,
    };
  }

  /**
   * Запоминает карточку, которую студент видит последней.
   * `cardId: null` очищает текущую карточку.
   * `startNewRound` — начинается новый круг: отметки «не выучена» сбрасываются.
   * Так удаление последней карточки круга возвращает отложенные карточки в
   * «Осталось», не дожидаясь следующего ответа.
   *
   * `card_progress_updated_at` и `card_progress_answered_at` здесь не меняются:
   * простой просмотр карточки не считается прогрессом, дата на карточке
   * модуля — время последнего ответа.
   */
  async setCurrent(moduleId: string, studentId: string, dto: SetCurrentCardDto): Promise<void> {
    const cardId = dto.cardId ?? null;

    await this.database.transaction(async (client) => {
      await this.lockModule(client, moduleId, studentId);

      if (cardId !== null) {
        await this.requireCard(client, moduleId, cardId);
      }

      await client.query(
        `UPDATE card_progress
            SET card_progress_is_current = false
          WHERE card_progress_student_id = $1
            AND card_progress_module_id = $2
            AND card_progress_is_current`,
        [studentId, moduleId],
      );

      if (cardId !== null) {
        await client.query(
          `INSERT INTO card_progress (
             card_progress_student_id, card_progress_module_id, card_progress_card_id,
             card_progress_is_learned, card_progress_is_unlearned, card_progress_is_current
           ) VALUES ($1, $2, $3, false, false, true)
           ON CONFLICT (card_progress_student_id, card_progress_card_id) DO UPDATE SET
             card_progress_module_id = excluded.card_progress_module_id,
             card_progress_is_current = true`,
          [studentId, moduleId, cardId],
        );
      }

      // Новый круг начинается с «Не изучено = 0»: отметки прошлого круга
      // больше не нужны, их карточки снова считаются работой на этот круг.
      if (dto.startNewRound === true) {
        await client.query(
          `UPDATE card_progress
              SET card_progress_is_unlearned = false
            WHERE card_progress_student_id = $1
              AND card_progress_module_id = $2`,
          [studentId, moduleId],
        );
      }
    });
  }

  /**
   * Записывает ответ по карточке и переносит отметку «текущая» на следующую.
   * `nextCardId === null` — круг закончен, текущей карточки нет.
   * `startNewRound` — новый круг: отметки «не выучена» сбрасываются.
   *
   * `card_progress_answered_at` пишется при любом ответе (включая «не выучена»)
   * и новым кругом не сбрасывается: дата на карточке модуля — время последнего
   * ответа, а не просмотра.
   */
  async saveAnswer(moduleId: string, studentId: string, dto: SaveCardAnswerDto): Promise<void> {
    const nextCardId = dto.nextCardId ?? null;
    const isLearned = dto.answer === 'learned';

    await this.database.transaction(async (client) => {
      await this.lockModule(client, moduleId, studentId);
      await this.requireCard(client, moduleId, dto.cardId);

      if (nextCardId !== null) {
        await this.requireCard(client, moduleId, nextCardId);
      }

      await client.query(
        `INSERT INTO card_progress (
           card_progress_student_id, card_progress_module_id, card_progress_card_id,
           card_progress_is_learned, card_progress_is_unlearned, card_progress_is_current,
           card_progress_answered_at
         ) VALUES ($1, $2, $3, $4, $5, false, now())
         ON CONFLICT (card_progress_student_id, card_progress_card_id) DO UPDATE SET
           card_progress_module_id = excluded.card_progress_module_id,
           card_progress_is_learned = excluded.card_progress_is_learned,
           card_progress_is_unlearned = excluded.card_progress_is_unlearned,
           card_progress_is_current = false,
           card_progress_updated_at = now(),
           card_progress_answered_at = now()`,
        [studentId, moduleId, dto.cardId, isLearned, !isLearned],
      );

      await client.query(
        `UPDATE card_progress
            SET card_progress_is_current = false
          WHERE card_progress_student_id = $1
            AND card_progress_module_id = $2
            AND card_progress_is_current`,
        [studentId, moduleId],
      );

      if (nextCardId !== null) {
        await client.query(
          `INSERT INTO card_progress (
             card_progress_student_id, card_progress_module_id, card_progress_card_id,
             card_progress_is_learned, card_progress_is_unlearned, card_progress_is_current
           ) VALUES ($1, $2, $3, false, false, true)
           ON CONFLICT (card_progress_student_id, card_progress_card_id) DO UPDATE SET
             card_progress_module_id = excluded.card_progress_module_id,
             card_progress_is_current = true`,
          [studentId, moduleId, nextCardId],
        );
      }

      // Новый круг начинается с «Не изучено = 0»: отметки прошлого круга
      // больше не нужны, их карточки снова считаются работой на этот круг.
      if (dto.startNewRound === true) {
        await client.query(
          `UPDATE card_progress
              SET card_progress_is_unlearned = false
            WHERE card_progress_student_id = $1
              AND card_progress_module_id = $2`,
          [studentId, moduleId],
        );
      }
    });
  }

  /** Очищает прогресс модуля: все карточки снова невыученные. */
  async reset(moduleId: string, studentId: string): Promise<void> {
    await this.database.transaction(async (client) => {
      await this.lockModule(client, moduleId, studentId);

      await client.query(
        `DELETE FROM card_progress
          WHERE card_progress_student_id = $1
            AND card_progress_module_id = $2`,
        [studentId, moduleId],
      );
    });
  }

  /** Блокирует строку модуля: записи прогресса одного студента идут по очереди. */
  private async lockModule(
    client: PoolClient,
    moduleId: string,
    studentId: string,
  ): Promise<void> {
    const result = await client.query(
      `SELECT module_id
         FROM module
        WHERE module_id = $1
          AND module_student_id = $2
        FOR UPDATE`,
      [moduleId, studentId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException(MODULE_NOT_FOUND);
    }
  }

  private async requireCard(client: PoolClient, moduleId: string, cardId: string): Promise<void> {
    const result = await client.query(
      'SELECT card_id FROM card WHERE card_id = $1 AND card_module_id = $2',
      [cardId, moduleId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException(CARD_NOT_FOUND);
    }
  }
}

