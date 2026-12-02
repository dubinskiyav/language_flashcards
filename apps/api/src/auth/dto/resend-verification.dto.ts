import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength } from 'class-validator';

export class ResendVerificationDto {
  @ApiProperty({ example: 'student@example.com', maxLength: 254 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'email должен быть строкой' })
  @MaxLength(254, { message: 'email длиннее 254 символов' })
  @IsEmail({}, { message: 'email имеет неверный формат' })
  email!: string;
}
