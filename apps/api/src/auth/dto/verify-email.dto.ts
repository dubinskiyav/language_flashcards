import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({
    description: 'Токен из ссылки в письме подтверждения',
    minLength: 16,
    maxLength: 128,
  })
  @IsString({ message: 'token должен быть строкой' })
  @MinLength(16, { message: 'token короче 16 символов' })
  @MaxLength(128, { message: 'token длиннее 128 символов' })
  token!: string;
}
