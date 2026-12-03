import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

/** MyMemory принимает не больше 500 байт на один запрос. */
const MAX_TEXT_LENGTH = 500;

const LANGUAGES = ['ru', 'en'] as const;
type TranslateLanguage = (typeof LANGUAGES)[number];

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

  @ApiProperty({ enum: LANGUAGES, description: 'Язык исходного текста' })
  @IsIn(LANGUAGES, { message: 'from должен быть ru или en' })
  from!: TranslateLanguage;

  @ApiProperty({ enum: LANGUAGES, description: 'Язык перевода' })
  @IsIn(LANGUAGES, { message: 'to должен быть ru или en' })
  to!: TranslateLanguage;
}

export class TranslateResultDto {
  @ApiProperty({ example: 'apple', description: 'Переведённый текст' })
  translated!: string;
}
