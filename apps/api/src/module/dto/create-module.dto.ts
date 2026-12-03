import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const LANGUAGE_CODE_PATTERN = /^[a-z]{2,3}$/;

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateModuleDto {
  @ApiProperty({ example: 'Фрукты', minLength: 1, maxLength: 200, description: 'Название модуля' })
  @Transform(trimString)
  @IsString({ message: 'title должен быть строкой' })
  @MinLength(1, { message: 'title не может быть пустым' })
  @MaxLength(200, { message: 'title длиннее 200 символов' })
  title!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    example: 'Базовые слова',
    description: 'Описание модуля',
  })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'description должна быть строкой или null' })
  @MaxLength(2000, { message: 'description длиннее 2000 символов' })
  description?: string | null;

  @ApiPropertyOptional({
    example: 'ru',
    minLength: 2,
    maxLength: 3,
    description: 'Исходный язык модуля (ISO 639-1); по умолчанию — из профиля',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'sourceLanguageCode должен быть строкой' })
  @Matches(LANGUAGE_CODE_PATTERN, { message: 'sourceLanguageCode: код ISO 639-1, например ru' })
  sourceLanguageCode?: string;

  @ApiPropertyOptional({
    example: 'en',
    minLength: 2,
    maxLength: 3,
    description: 'Язык перевода модуля (ISO 639-1); по умолчанию — из профиля',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'targetLanguageCode должен быть строкой' })
  @Matches(LANGUAGE_CODE_PATTERN, { message: 'targetLanguageCode: код ISO 639-1, например en' })
  targetLanguageCode?: string;
}
