import { ApiProperty } from '@nestjs/swagger';

/** Профиль студента в ответах API (JSON в camelCase). */
export class StudentDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор студента' })
  id!: string;

  @ApiProperty({ example: 'student', description: 'Логин, регистрозависимый' })
  login!: string;

  @ApiProperty({ example: 'student@example.com', description: 'Email, уникальный без учёта регистра' })
  email!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: null,
    description: 'Момент подтверждения email; null — адрес не подтверждён',
  })
  emailVerifiedAt!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Иван', description: 'Ник' })
  nickname!: string | null;

  @ApiProperty({ example: 'ru', description: 'Язык изучения по умолчанию (ISO 639-1)' })
  sourceLanguageCode!: string;

  @ApiProperty({ example: 'en', description: 'Язык перевода по умолчанию (ISO 639-1)' })
  targetLanguageCode!: string;

  @ApiProperty({ example: 'ru', description: 'Язык интерфейса: ru или en' })
  uiLocale!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
