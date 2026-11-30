import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/** Изменение модуля: отсутствие поля — не менять, `description: null` — очистить. */
export class UpdateModuleDto {
  @ApiPropertyOptional({ example: 'Фрукты', minLength: 1, maxLength: 200 })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'title должен быть строкой' })
  @MinLength(1, { message: 'title не может быть пустым' })
  @MaxLength(200, { message: 'title длиннее 200 символов' })
  title?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    example: 'Базовые слова',
    description: 'Описание; null — очистить',
  })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'description должна быть строкой или null' })
  @MaxLength(2000, { message: 'description длиннее 2000 символов' })
  description?: string | null;

  @ApiPropertyOptional({ example: true, description: 'Доступен другим студентам' })
  @IsOptional()
  @IsBoolean({ message: 'isPublic должен быть boolean' })
  isPublic?: boolean;
}
