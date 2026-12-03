import { Injectable } from '@nestjs/common';

import { CARD_COLUMNS, mapCardRow, type CardRow } from '../card/card.mapper.js';
import type { CardDto } from '../card/dto/card.dto.js';
import { DatabaseService } from '../database/database.service.js';
import { ModuleService } from '../module/module.service.js';
import type { SyncCardsDto, SyncModulesDto } from './dto/sync-response.dto.js';

/**
 * Полные снимки контента для офлайн-клиента (SQLite на устройстве).
 *
 * Синхронизация полная: сервер отдаёт весь список, клиент удаляет локальные
 * записи, которых нет в снимке, добавляет новые и обновляет изменившиеся.
 * Прогресс изучения сюда не входит: у веба он хранится в `card_progress`,
 * мобильное приложение пока ведёт свой прогресс локально.
 */
@Injectable()
export class SyncService {
  constructor(
    private readonly database: DatabaseService,
    private readonly module: ModuleService,
  ) {}

  /** Модули студента (только свои) с временной меткой сервера. */
  async modules(studentId: string): Promise<SyncModulesDto> {
    const [modules, serverTime] = await Promise.all([
      this.module.list(studentId),
      this.serverTime(),
    ]);

    return { serverTime, modules };
  }

  /**
   * Все карточки модуля по порядку; доступ — как к самому модулю.
   *
   * @throws NotFoundException если модуля нет или он чужой и приватный
   */
  async cards(moduleId: string, studentId: string): Promise<SyncCardsDto> {
    await this.module.requireOwnedRow(moduleId, studentId);

    const [result, serverTime] = await Promise.all([
      this.database.query<CardRow>(
        `SELECT ${CARD_COLUMNS}
           FROM card
          WHERE card_module_id = $1
          ORDER BY card_position, card_id`,
        [moduleId],
      ),
      this.serverTime(),
    ]);

    const cards: CardDto[] = result.rows.map(mapCardRow);

    return { serverTime, moduleId, cards };
  }

  private async serverTime(): Promise<string> {
    const result = await this.database.query<{ server_time: Date }>(
      'SELECT now() AS server_time',
    );

    return result.rows[0]!.server_time.toISOString();
  }
}
