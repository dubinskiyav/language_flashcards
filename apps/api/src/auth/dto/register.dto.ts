import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const LANGUAGE_CODE_PATTERN = /^[a-z]{2,3}$/;

export class RegisterDto {
  @ApiProperty({
    example: 'student',
    minLength: 3,
    maxLength: 64,
    description: 'Логин, регистрозависимый: латиница, цифры, _ . -',
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'login должен быть строкой' })
  @MinLength(3, { message: 'login короче 3 символов' })
  @MaxLength(64, { message: 'login длиннее 64 символов' })
  @Matches(/^[A-Za-z0-9_.-]+$/, { message: 'login: только латиница, цифры, _ . -' })
  login!: string;

  @ApiProperty({ example: 'student@example.com', maxLength: 254, description: 'Email, уникальный' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'email должен быть строкой' })
  @MaxLength(254, { message: 'email длиннее 254 символов' })
  @IsEmail({}, { message: 'email имеет неверный формат' })
  email!: string;

  @ApiProperty({ example: 'correct-horse-battery', minLength: 8, maxLength: 128 })
  @IsString({ message: 'password должен быть строкой' })
  @MinLength(8, { message: 'password короче 8 символов' })
  @MaxLength(128, { message: 'password длиннее 128 символов' })
  password!: string;

  @ApiPropertyOptional({ example: 'Иван', maxLength: 64, nullable: true })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString({ message: 'nickname должен быть строкой' })
  @MaxLength(64, { message: 'nickname длиннее 64 символов' })
  nickname?: string | null;

  @ApiPropertyOptional({
    example: 'ru',
    minLength: 2,
    maxLength: 3,
    description: 'Язык изучения по умолчанию (ISO 639-1); по умолчанию ru',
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
    description: 'Язык перевода по умолчанию (ISO 639-1); по умолчанию en',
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
    description: 'Язык интерфейса; по умолчанию ru',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'uiLocale должен быть строкой' })
  @Matches(LANGUAGE_CODE_PATTERN, { message: 'uiLocale: код ISO 639-1, например ru' })
  uiLocale?: string;
}
