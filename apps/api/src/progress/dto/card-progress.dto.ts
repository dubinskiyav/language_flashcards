import { ApiProperty } from '@nestjs/swagger';

/** Состояние карточки в прогрессе изучения студента. */
export class CardProgressDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор карточки' })
  cardId!: string;

  @ApiProperty({ description: 'Карточка отмечена выученной' })
  isLearned!: boolean;

  @ApiProperty({ description: 'Карточка отмечена невыученной в текущем круге' })
  isUnlearned!: boolean;

  @ApiProperty({ description: 'С этой карточки продолжится изучение' })
  isCurrent!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
