import { ApiProperty } from '@nestjs/swagger';

/** Модуль карточек в ответах API (JSON в camelCase). */
export class ModuleDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор модуля' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'Автор модуля' })
  authorId!: string;

  @ApiProperty({ example: 'Фрукты', maxLength: 200, description: 'Название' })
  title!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    maxLength: 2000,
    example: 'Базовые слова',
    description: 'Описание',
  })
  description!: string | null;

  @ApiProperty({ example: false, description: 'Зарезервировано: пока модули видны только автору' })
  isPublic!: boolean;

  @ApiProperty({ example: 12, description: 'Количество карточек' })
  cardCount!: number;

  @ApiProperty({ example: true, description: 'Модуль принадлежит текущему студенту' })
  isOwner!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
