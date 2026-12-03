import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const LANGUAGE_CODE_PATTERN = /^[a-z]{2,3}$/;

/** Изменение профиля. Переданный `null` очищает ник, отсутствие поля — не меняет. */
export class UpdateStudentDto {
  @ApiPropertyOptional({
    example: 'student@example.com',
    maxLength: 254,
    description: 'Email, уникальный; приводится к нижнему регистру',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'email должен быть строкой' })
  @MaxLength(254, { message: 'email длиннее 254 символов' })
  @IsEmail({}, { message: 'email имеет неверный формат' })
  email?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 64,
    example: 'Иван',
    description: 'Ник; null — очистить',
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString({ message: 'nickname должен быть строкой или null' })
  @MaxLength(64, { message: 'nickname не длиннее 64 символов' })
  nickname?: string | null;

  @ApiPropertyOptional({
    example: 'ru',
    minLength: 2,
    maxLength: 3,
    description: 'Язык изучения по умолчанию (ISO 639-1)',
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
    description: 'Язык перевода по умолчанию (ISO 639-1), не совпадает с исходным',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'targetLanguageCode должен быть строкой' })
  @Matches(LANGUAGE_CODE_PATTERN, { message: 'targetLanguageCode: код ISO 639-1, например en' })
  targetLanguageCode?: string;

  @ApiPropertyOptional({
    enum: ['ru', 'en'],
    example: 'ru',
    description: 'Язык интерфейса: ru или en',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'uiLocale должен быть строкой' })
  @Matches(LANGUAGE_CODE_PATTERN, { message: 'uiLocale: код ISO 639-1, например ru' })
  uiLocale?: string;
}
