import { ApiProperty } from '@nestjs/swagger';

import { CardDto } from '../../card/dto/card.dto.js';
import { ModuleDto } from '../../module/dto/module.dto.js';

/** Полный снимок модулей, доступных студенту (для офлайн-синхронизации). */
export class SyncModulesDto {
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Серверное время снятия снимка',
  })
  serverTime!: string;

  @ApiProperty({
    type: [ModuleDto],
    description: 'Свои модули и публичные модули других студентов',
  })
  modules!: ModuleDto[];
}

/** Полный снимок карточек одного модуля (для офлайн-синхронизации). */
export class SyncCardsDto {
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Серверное время снятия снимка',
  })
  serverTime!: string;

  @ApiProperty({ format: 'uuid', description: 'Модуль, для которого отданы карточки' })
  moduleId!: string;

  @ApiProperty({ type: [CardDto], description: 'Все карточки модуля по порядку' })
  cards!: CardDto[];
}
