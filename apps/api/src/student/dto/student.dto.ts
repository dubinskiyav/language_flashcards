import { ApiProperty } from '@nestjs/swagger';

/** Профиль студента в ответах API (JSON в camelCase). */
export class StudentDto {
  @ApiProperty({ format: 'uuid', description: 'Идентификатор студента' })
  id!: string;

  @ApiProperty({ example: 'student', description: 'Логин, регистрозависимый' })
  login!: string;

  @ApiProperty({ example: 'student@example.com', description: 'Email, уникальный' })
  email!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Иван', description: 'Ник' })
  nickname!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
