import { ApiProperty } from '@nestjs/swagger';

import { CardProgressDto } from './card-progress.dto.js';

/** Прогресс изучения модуля текущим студентом. */
export class ModuleProgressDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор модуля' })
  moduleId!: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Карточка, с которой продолжится изучение; null — не выбрана',
  })
  currentCardId!: string | null;

  @ApiProperty({ type: [CardProgressDto], description: 'Сохранённый прогресс по карточкам' })
  cards!: CardProgressDto[];
}
