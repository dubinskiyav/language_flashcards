import { ApiProperty } from '@nestjs/swagger';

/** Карточка модуля в ответах API (JSON в camelCase). */
export class CardDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор карточки' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'Модуль карточки' })
  moduleId!: string;

  @ApiProperty({ example: 'яблоко', description: 'Термин на исходном языке модуля' })
  termSource!: string;

  @ApiProperty({ example: 'apple', description: 'Термин на языке перевода модуля' })
  termTarget!: string;

  @ApiProperty({ example: 0, description: 'Порядок карточки в модуле' })
  position!: number;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Изображение карточки → GET /api/v1/files/{fileId}; null — без изображения',
  })
  fileId!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
