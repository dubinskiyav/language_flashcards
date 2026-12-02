import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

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
}
