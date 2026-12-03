import { ApiProperty } from '@nestjs/swagger';

/** Язык из справочника `language` в ответах API (JSON в camelCase). */
export class LanguageDto {
  @ApiProperty({ example: 'ru', description: 'Код языка по ISO 639-1' })
  code!: string;

  @ApiProperty({ example: 'Russian', description: 'Название на английском' })
  nameEn!: string;

  @ApiProperty({ example: 'Русский', description: 'Название на самом языке' })
  nameNative!: string;

  @ApiProperty({ enum: ['ltr', 'rtl'], example: 'ltr', description: 'Направление письма' })
  dir!: 'ltr' | 'rtl';
}
