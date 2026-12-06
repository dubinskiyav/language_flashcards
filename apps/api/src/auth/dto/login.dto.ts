import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'student',
    maxLength: 254,
    description: 'Логин (регистрозависимый) или email (регистр не важен)',
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'login должен быть строкой' })
  @MinLength(1, { message: 'login обязателен' })
  // Логин короче (до 64), но в этом же поле принимается email — до 254 символов.
  @MaxLength(254, { message: 'login длиннее 254 символов' })
  login!: string;

  @ApiProperty({ example: 'correct-horse-battery' })
  @IsString({ message: 'password должен быть строкой' })
  @MinLength(1, { message: 'password обязателен' })
  @MaxLength(128, { message: 'password длиннее 128 символов' })
  password!: string;
}
