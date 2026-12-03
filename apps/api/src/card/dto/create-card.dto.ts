import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateCardDto {
  @ApiProperty({ example: 'яблоко', minLength: 1, description: 'Термин на исходном языке модуля' })
  @Transform(trimString)
  @IsString({ message: 'termSource должен быть строкой' })
  @MinLength(1, { message: 'termSource не может быть пустым' })
  termSource!: string;

  @ApiProperty({ example: 'apple', minLength: 1, description: 'Термин на языке перевода модуля' })
  @Transform(trimString)
  @IsString({ message: 'termTarget должен быть строкой' })
  @MinLength(1, { message: 'termTarget не может быть пустым' })
  termTarget!: string;
}
