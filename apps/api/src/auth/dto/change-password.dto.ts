import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** Смена пароля: старый пароль подтверждает владение аккаунтом. */
export class ChangePasswordDto {
  @ApiProperty({ example: 'old-password', minLength: 1, maxLength: 128 })
  @IsString({ message: 'currentPassword должен быть строкой' })
  @MinLength(1, { message: 'currentPassword не может быть пустым' })
  @MaxLength(128, { message: 'currentPassword длиннее 128 символов' })
  currentPassword!: string;

  @ApiProperty({ example: 'new-password', minLength: 8, maxLength: 128 })
  @IsString({ message: 'newPassword должен быть строкой' })
  @MinLength(8, { message: 'newPassword короче 8 символов' })
  @MaxLength(128, { message: 'newPassword длиннее 128 символов' })
  newPassword!: string;
}
