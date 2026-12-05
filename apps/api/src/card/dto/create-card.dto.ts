import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateCardDto {
  @ApiProperty({ example: 'яблоко', minLength: 1, description: 'Термин на исходном языке модуля' })
  @Transform(trimString)
  @IsString({ message: 'termSource должен быть строкой' })
  @MinLength(1, { message: 'termSource не может быть пустым' })
  termSource!: string;

  @ApiProperty({ example: 'apple', minLength: 1, description: 'Термин на языке перевода модуля' })
  @Transform(trimString)
  @IsString({ message: 'termTarget должен быть строкой' })
  @MinLength(1, { message: 'termTarget не может быть пустым' })
  termTarget!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Изображение карточки: id из POST /api/v1/files; null или отсутствие — без изображения',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'fileId должен быть UUID' })
  fileId?: string | null;
}
