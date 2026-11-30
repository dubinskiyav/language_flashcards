import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ description: 'Refresh-токен, выданный register / login / refresh' })
  @IsString({ message: 'refreshToken должен быть строкой' })
  @MinLength(1, { message: 'refreshToken обязателен' })
  @MaxLength(512, { message: 'refreshToken длиннее 512 символов' })
  refreshToken!: string;
}
