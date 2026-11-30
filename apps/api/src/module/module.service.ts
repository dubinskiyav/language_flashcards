import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import { isUniqueViolation } from '../database/database.errors.js';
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
  constructor(private readonly database: DatabaseService) {}

  /** @throws ConflictException если у студента уже есть модуль с таким названием */
  async create(studentId: string, dto: CreateModuleDto): Promise<ModuleDto> {
    try {
      const result = await this.database.query<ModuleRow>(
        `INSERT INTO module (module_student_id, module_title, module_description, module_is_public)
         VALUES ($1, $2, $3, $4)
         RETURNING ${MODULE_COLUMNS}, 0 AS card_count`,
        [studentId, dto.title, dto.description ?? null, dto.isPublic ?? false],
      );

      return mapModuleRow(result.rows[0]!, studentId);
    } catch (error) {
      if (isUniqueViolation(error, MODULE_STUDENT_TITLE_AK)) {
        throw new ConflictException(MODULE_TITLE_TAKEN);
      }

      throw error;
    }
  }

  /** Свои модули + чужие публичные; новые изменения — выше. */
  async list(studentId: string): Promise<ModuleDto[]> {
    const result = await this.database.query<ModuleRow>(
      `SELECT ${MODULE_VIEW_COLUMNS_M}
         FROM module m
        WHERE m.module_student_id = $1 OR m.module_is_public
        ORDER BY m.module_updated_at DESC, m.module_id`,
      [studentId],
    );

    return result.rows.map((row) => mapModuleRow(row, studentId));
  }

  async findVisible(moduleId: string, studentId: string): Promise<ModuleDto> {
    return mapModuleRow(await this.requireVisibleRow(moduleId, studentId), studentId);
  }

  /**
   * Строка модуля, доступного студенту (свой или публичный).
   * @throws NotFoundException если модуля нет или он чужой и приватный
   */
  async requireVisibleRow(moduleId: string, studentId: string): Promise<ModuleRow> {
    const result = await this.database.query<ModuleRow>(
      `SELECT ${MODULE_VIEW_COLUMNS_M}
         FROM module m
        WHERE m.module_id = $1
          AND (m.module_student_id = $2 OR m.module_is_public)`,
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

    try {
      const result = await this.database.query<ModuleRow>(
        `WITH updated AS (
           UPDATE module
              SET module_title = COALESCE($3::text, module_title),
                  module_description = CASE
                    WHEN $4::boolean THEN $5::text
                    ELSE module_description
                  END,
                  module_is_public = COALESCE($6::boolean, module_is_public),
                  module_updated_at = now()
            WHERE module_id = $1
              AND module_student_id = $2
          RETURNING ${MODULE_COLUMNS}
         )
         SELECT u.module_id, u.module_student_id, u.module_title, u.module_description,
                u.module_is_public, u.module_created_at, u.module_updated_at,
                (SELECT COUNT(*) FROM card c WHERE c.card_module_id = u.module_id) AS card_count
           FROM updated u`,
        [
          moduleId,
          studentId,
          dto.title ?? null,
          descriptionProvided,
          dto.description ?? null,
          dto.isPublic ?? null,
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
