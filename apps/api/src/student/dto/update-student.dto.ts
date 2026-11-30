import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/** Изменение профиля. Переданный `null` очищает поле, отсутствие поля — не меняет. */
export class UpdateStudentDto {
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
