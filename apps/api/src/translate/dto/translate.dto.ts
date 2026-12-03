import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

/** Провайдер принимает не больше 500 символов за один запрос. */
const MAX_TEXT_LENGTH = 500;
/** Код языка по ISO 639-1: две строчные латинские буквы (ru, en, tr). */
const LANGUAGE_CODE_PATTERN = /^[a-z]{2}$/;

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class TranslateDto {
  @ApiProperty({ example: 'яблоко', description: 'Текст для перевода', maxLength: MAX_TEXT_LENGTH })
  @Transform(trimString)
  @IsString({ message: 'text должен быть строкой' })
  @MinLength(1, { message: 'text не может быть пустым' })
  @MaxLength(MAX_TEXT_LENGTH, { message: `text не должен превышать ${MAX_TEXT_LENGTH} символов` })
  text!: string;

  @ApiProperty({ example: 'ru', description: 'Код языка исходного текста (ISO 639-1)' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'from должен быть строкой' })
  @Matches(LANGUAGE_CODE_PATTERN, { message: 'from: код ISO 639-1, например ru' })
  from!: string;

  @ApiProperty({ example: 'tr', description: 'Код языка перевода (ISO 639-1)' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'to должен быть строкой' })
  @Matches(LANGUAGE_CODE_PATTERN, { message: 'to: код ISO 639-1, например tr' })
  to!: string;
}

export class TranslateResultDto {
  @ApiProperty({ example: 'apple', description: 'Переведённый текст' })
  translated!: string;
}
