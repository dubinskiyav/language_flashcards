import { ApiProperty } from '@nestjs/swagger';

/** Пара токенов. Access — JWT на минуты, refresh — opaque строка на дни. */
export class AuthTokensDto {
  @ApiProperty({ description: 'JWT для заголовка Authorization: Bearer' })
  accessToken!: string;

  @ApiProperty({ example: 900, description: 'Время жизни access-токена, секунды' })
  accessTokenExpiresIn!: number;

  @ApiProperty({ description: 'Opaque refresh-токен; сервер хранит только его SHA-256' })
  refreshToken!: string;

  @ApiProperty({ type: String, format: 'date-time', description: 'Когда refresh-токен истекает' })
  refreshTokenExpiresAt!: string;
}
