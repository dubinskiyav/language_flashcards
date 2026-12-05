import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service.js';
import type { FileDto } from './dto/file.dto.js';
import { MAX_IMAGE_BYTES, sniffImageMimeType } from './file.constants.js';
import {
  FILE_COLUMNS,
  FILE_COLUMNS_F,
  mapFileRow,
  type FileContentRow,
  type FileRow,
} from './file.mapper.js';

const FILE_NOT_FOUND = 'Файл не найден';
const IMAGE_NOT_FOUND_TO_ATTACH =
  'Файл не найден: сначала загрузите изображение через POST /api/v1/files';
const IMAGE_ALREADY_ATTACHED =
  'Изображение уже привязано к другой карточке: у каждого файла может быть только одна карточка';
const EMPTY_FILE = 'Файл не передан или пуст';
const FILE_TOO_LARGE = `Файл больше ${MAX_IMAGE_BYTES} байт`;
const UNSUPPORTED_TYPE = 'Поддерживаются только изображения JPEG, PNG и WebP';
const INCOMPLETE_DIMENSIONS = 'width и height передаются вместе';

/** Имя файла: только последний сегмент пути и разумная длина. */
const MAX_FILE_NAME_LENGTH = 200;

/**
 * Файл, пришедший от multer (memory storage).
 *
 * Своя структура вместо `Express.Multer.File`: пакета `@types/multer` в
 * проекте нет, а нужны только эти поля.
 */
export interface UploadedImage {
  originalname: string;
  size: number;
  buffer: Buffer;
}

/** Размеры, которые клиент приложил к загрузке (поля формы). */
export interface ImageDimensions {
  width?: number;
  height?: number;
}

/**
 * Изображения карточек: загрузка, выдача и удаление байтов.
 *
 * Байты хранятся в PostgreSQL (`main.file`). Файл принадлежит ровно одной
 * карточке (`card.card_file_id` уникален): доступ — только у загрузившего
 * студента, чужой файл неотличим от несуществующего.
 */
@Injectable()
export class FileService {
  constructor(private readonly database: DatabaseService) {}

  /**
   * Сохраняет изображение и возвращает его метаданные.
   *
   * Тип определяется по сигнатуре, размер проверяется повторно (лимит multer
   * задаётся по заголовку запроса и сам по себе недостаточен). Дедупликации
   * нет: файл принадлежит ровно одной карточке, поэтому даже те же байты,
   * загруженные второй раз, — новая строка.
   *
   * @throws BadRequestException если файл пуст, слишком большой или не изображение
   */
  async upload(
    studentId: string,
    uploaded: UploadedImage | undefined,
    dimensions: ImageDimensions,
  ): Promise<FileDto> {
    if (uploaded === undefined || uploaded.buffer.length === 0) {
      throw new BadRequestException(EMPTY_FILE);
    }

    if (uploaded.buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException(FILE_TOO_LARGE);
    }

    const mimeType = sniffImageMimeType(uploaded.buffer);

    if (mimeType === null) {
      throw new BadRequestException(UNSUPPORTED_TYPE);
    }

    const width = dimensions.width ?? null;
    const height = dimensions.height ?? null;

    if ((width === null) !== (height === null)) {
      throw new BadRequestException(INCOMPLETE_DIMENSIONS);
    }

    const sha256 = createHash('sha256').update(uploaded.buffer).digest('hex');
    const inserted = await this.database.query<FileRow>(
      `INSERT INTO file (
         file_student_id, file_name, file_mime_type, file_size, file_sha256,
         file_width, file_height, file_content
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${FILE_COLUMNS}`,
      [
        studentId,
        sanitizeFileName(uploaded.originalname),
        mimeType,
        uploaded.buffer.length,
        sha256,
        width,
        height,
        uploaded.buffer,
      ],
    );

    return mapFileRow(inserted.rows[0]!);
  }

  /**
   * Содержимое файла для загрузившего студента.
   *
   * Прикрепить чужой файл нельзя, поэтому владельца достаточно: файл всегда
   * принадлежит студенту, в чьей карточке он стоит.
   *
   * @throws NotFoundException если файла нет или он чужой
   */
  async findForStudent(fileId: string, studentId: string): Promise<FileContentRow> {
    const result = await this.database.query<FileContentRow>(
      `SELECT ${FILE_COLUMNS_F}, f.file_content
         FROM file f
        WHERE f.file_id = $1
          AND f.file_student_id = $2`,
      [fileId, studentId],
    );
    const row = result.rows[0];

    if (row === undefined) {
      throw new NotFoundException(FILE_NOT_FOUND);
    }

    return row;
  }

  /**
   * Проверяет внутри транзакции карточки, что файл можно прикрепить.
   *
   * Файл должен быть загружен этим студентом (чужой неотличим от
   * несуществующего) и не стоять в другой карточке: файл принадлежит ровно
   * одной карточке. Собственный файл обновляемой карточки допустим.
   *
   * Строка файла блокируется: без этого два параллельных запроса прикрепили
   * бы один файл к двум карточкам и второй упал бы на `card_file_ak`.
   *
   * @param cardId карточка, которой файл разрешён; null — карточка создаётся
   * @throws BadRequestException если файла нет или он загружен другим студентом
   * @throws ConflictException если файл уже привязан к другой карточке
   */
  async assertAttachable(
    client: PoolClient,
    fileId: string,
    studentId: string,
    cardId: string | null,
  ): Promise<void> {
    const owned = await client.query(
      'SELECT 1 FROM file WHERE file_id = $1 AND file_student_id = $2 FOR UPDATE',
      [fileId, studentId],
    );

    if (owned.rowCount === 0) {
      throw new BadRequestException(IMAGE_NOT_FOUND_TO_ATTACH);
    }

    const attached = await client.query<{ card_id: string }>(
      'SELECT card_id FROM card WHERE card_file_id = $1 LIMIT 1',
      [fileId],
    );
    const owner = attached.rows[0];

    if (owner !== undefined && owner.card_id !== cardId) {
      throw new ConflictException(IMAGE_ALREADY_ATTACHED);
    }
  }

  /**
   * Удаляет байты файла.
   *
   * Вызывается, когда карточка удалена или сменила изображение: файл
   * принадлежит только ей, поэтому строка удаляется безусловно.
   */
  async remove(client: PoolClient, fileId: string): Promise<void> {
    await client.query('DELETE FROM file WHERE file_id = $1', [fileId]);
  }
}

/** Убирает путь из имени файла и обрезает слишком длинные имена. */
function sanitizeFileName(originalName: string): string {
  const baseName = originalName.split(/[\\/]/).pop() ?? '';
  const trimmed = baseName.trim();

  return trimmed === '' ? 'image' : trimmed.slice(0, MAX_FILE_NAME_LENGTH);
}
