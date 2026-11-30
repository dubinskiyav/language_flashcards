import { ApiProperty } from '@nestjs/swagger';

/** Карточка модуля в ответах API (JSON в camelCase). */
export class CardDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор карточки' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'Модуль карточки' })
  moduleId!: string;

  @ApiProperty({ example: 'яблоко', maxLength: 200, description: 'Термин по-русски' })
  termRu!: string;

  @ApiProperty({ example: 'apple', maxLength: 200, description: 'Термин по-английски' })
  termEn!: string;

  @ApiProperty({ example: 0, description: 'Порядок карточки в модуле' })
  position!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
