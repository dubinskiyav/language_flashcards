import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class SetCurrentCardDto {
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Текущая карточка; null — очистить текущую',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'cardId должен быть UUID' })
  cardId?: string | null;
}
