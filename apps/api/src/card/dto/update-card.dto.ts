import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/** Изменение карточки: отсутствие поля — не менять. Порядок задаётся отдельным эндпоинтом. */
export class UpdateCardDto {
  @ApiPropertyOptional({ example: 'яблоко', minLength: 1 })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'termSource должен быть строкой' })
  @MinLength(1, { message: 'termSource не может быть пустым' })
  termSource?: string;

  @ApiPropertyOptional({ example: 'apple', minLength: 1 })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'termTarget должен быть строкой' })
  @MinLength(1, { message: 'termTarget не может быть пустым' })
  termTarget?: string;
}
