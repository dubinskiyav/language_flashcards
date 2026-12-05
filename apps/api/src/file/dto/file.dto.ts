import { ApiProperty } from '@nestjs/swagger';

import { IMAGE_MIME_TYPES, type ImageMimeType } from '../file.constants.js';

/**
 * Метаданные загруженного изображения (JSON в camelCase).
 *
 * Байты сюда не попадают: карточка и снимок синхронизации несут только `id`,
 * а содержимое клиент забирает отдельным запросом `GET /api/v1/files/:id`.
 */
export class FileDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор файла' })
  id!: string;

  @ApiProperty({ example: 'apple.webp', description: 'Исходное имя файла' })
  name!: string;

  @ApiProperty({
    enum: [...IMAGE_MIME_TYPES],
    example: 'image/webp',
    description: 'Тип содержимого, определённый по сигнатуре файла',
  })
  mimeType!: ImageMimeType;

  @ApiProperty({ example: 48_512, description: 'Размер содержимого в байтах' })
  size!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 1280,
    description: 'Ширина в пикселях; null — клиент не сообщил размеры',
  })
  width!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 720,
    description: 'Высота в пикселях; null — клиент не сообщил размеры',
  })
  height!: number | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}
