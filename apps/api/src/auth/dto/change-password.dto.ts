import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** Смена пароля: сессия уже аутентифицирована, текущий пароль не запрашивается. */
export class ChangePasswordDto {
  @ApiProperty({ example: 'new-password', minLength: 8, maxLength: 128 })
  @IsString({ message: 'newPassword должен быть строкой' })
  @MinLength(8, { message: 'newPassword короче 8 символов' })
  @MaxLength(128, { message: 'newPassword длиннее 128 символов' })
  newPassword!: string;
}
