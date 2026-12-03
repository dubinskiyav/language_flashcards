import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';

/** Ответ студента по карточке. */
export type CardAnswer = 'learned' | 'unlearned';

export class SaveCardAnswerDto {
  @ApiProperty({ format: 'uuid', description: 'Карточка, по которой дан ответ' })
  @IsUUID(undefined, { message: 'cardId должен быть UUID' })
  cardId!: string;

  @ApiProperty({
    enum: ['learned', 'unlearned'],
    description: 'learned — свайп вверх, unlearned — свайп вниз',
  })
  @IsIn(['learned', 'unlearned'], { message: 'answer должен быть learned или unlearned' })
  answer!: CardAnswer;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Следующая карточка; null — круг закончен',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'nextCardId должен быть UUID' })
  nextCardId?: string | null;

  @ApiPropertyOptional({
    default: false,
    description: 'Начинается новый круг: отметки «не выучена» сбрасываются',
  })
  @IsOptional()
  @IsBoolean({ message: 'startNewRound должен быть boolean' })
  startNewRound?: boolean;
}
