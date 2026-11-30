import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'student' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'login должен быть строкой' })
  @MinLength(1, { message: 'login обязателен' })
  @MaxLength(64, { message: 'login длиннее 64 символов' })
  login!: string;

  @ApiProperty({ example: 'correct-horse-battery' })
  @IsString({ message: 'password должен быть строкой' })
  @MinLength(1, { message: 'password обязателен' })
  @MaxLength(128, { message: 'password длиннее 128 символов' })
  password!: string;
}
