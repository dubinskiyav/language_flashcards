import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Поля формы идут строками — приводим к числу и отбрасываем пустые значения. */
function toNumber({ value }: { value: unknown }): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  const parsed = typeof value === 'number' ? value : Number(String(value).trim());

  return Number.isNaN(parsed) ? value : parsed;
}

/**
 * Размеры картинки, которые клиент присылает вместе с файлом (поля формы).
 *
 * Нужны интерфейсу, чтобы заранее занять место под изображение и не дёргать
 * вёрстку после загрузки. Если клиент их не прислал — колонки остаются NULL.
 */
export class UploadFileDto {
  @ApiPropertyOptional({
    example: 1280,
    minimum: 1,
    maximum: 20_000,
    description: 'Ширина изображения в пикселях',
  })
  @Transform(toNumber)
  @IsOptional()
  @IsInt({ message: 'width должен быть целым числом' })
  @Min(1, { message: 'width должен быть больше нуля' })
  @Max(20_000, { message: 'width не может быть больше 20000' })
  width?: number;

  @ApiPropertyOptional({
    example: 720,
    minimum: 1,
    maximum: 20_000,
    description: 'Высота изображения в пикселях',
  })
  @Transform(toNumber)
  @IsOptional()
  @IsInt({ message: 'height должен быть целым числом' })
  @Min(1, { message: 'height должен быть больше нуля' })
  @Max(20_000, { message: 'height не может быть больше 20000' })
  height?: number;
}
