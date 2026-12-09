import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** Тело `POST /modules/:moduleId/split`: где проходит граница между модулями. */
export class SplitModuleDto {
  @ApiProperty({
    example: 10,
    minimum: 1,
    description: 'Сколько первых карточек остаётся в текущем модуле (от 1 до числа карточек минус 1)',
  })
  @Type(() => Number)
  @IsInt({ message: 'keepCount должен быть целым числом' })
  @Min(1, { message: 'keepCount не может быть меньше 1' })
  keepCount!: number;
}
