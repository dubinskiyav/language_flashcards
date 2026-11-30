import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateCardDto {
  @ApiProperty({ example: 'яблоко', minLength: 1, maxLength: 200, description: 'Термин по-русски' })
  @Transform(trimString)
  @IsString({ message: 'termRu должен быть строкой' })
  @MinLength(1, { message: 'termRu не может быть пустым' })
  @MaxLength(200, { message: 'termRu длиннее 200 символов' })
  termRu!: string;

  @ApiProperty({ example: 'apple', minLength: 1, maxLength: 200, description: 'Термин по-английски' })
  @Transform(trimString)
  @IsString({ message: 'termEn должен быть строкой' })
  @MinLength(1, { message: 'termEn не может быть пустым' })
  @MaxLength(200, { message: 'termEn длиннее 200 символов' })
  termEn!: string;
}
