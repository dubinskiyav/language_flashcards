import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    example: 'student',
    minLength: 3,
    maxLength: 64,
    description: 'Логин, регистрозависимый: латиница, цифры, _ . -',
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'login должен быть строкой' })
  @MinLength(3, { message: 'login короче 3 символов' })
  @MaxLength(64, { message: 'login длиннее 64 символов' })
  @Matches(/^[A-Za-z0-9_.-]+$/, { message: 'login: только латиница, цифры, _ . -' })
  login!: string;

  @ApiProperty({ example: 'correct-horse-battery', minLength: 8, maxLength: 128 })
  @IsString({ message: 'password должен быть строкой' })
  @MinLength(8, { message: 'password короче 8 символов' })
  @MaxLength(128, { message: 'password длиннее 128 символов' })
  password!: string;

  @ApiPropertyOptional({ example: 'Иван', maxLength: 64, nullable: true })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString({ message: 'nickname должен быть строкой' })
  @MaxLength(64, { message: 'nickname длиннее 64 символов' })
  nickname?: string | null;
}
