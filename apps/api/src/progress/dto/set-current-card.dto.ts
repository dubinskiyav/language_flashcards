import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class SetCurrentCardDto {
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Текущая карточка; null — очистить текущую',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'cardId должен быть UUID' })
  cardId?: string | null;

  @ApiPropertyOptional({
    default: false,
    description: 'Начинается новый круг: отметки «не выучена» сбрасываются',
  })
  @IsOptional()
  @IsBoolean({ message: 'startNewRound должен быть boolean' })
  startNewRound?: boolean;
}
