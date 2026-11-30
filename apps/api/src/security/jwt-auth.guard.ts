import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import type { AccessTokenPayload, AuthenticatedRequest } from './authenticated-request.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Проверяет `Authorization: Bearer <accessToken>`.
 *
 * Существование студента в базе здесь не проверяется: токен живёт минуты,
 * а каждый запрос не должен стоить лишнего SELECT. Если студента удалили,
 * обработчик вернёт 401 сам (`GET /students/me`).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');

    if (scheme !== 'Bearer' || token === undefined || token === '') {
      throw new UnauthorizedException('Требуется заголовок Authorization: Bearer <accessToken>');
    }

    let payload: AccessTokenPayload;

    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Access-токен недействителен или истёк');
    }

    if (
      typeof payload.sub !== 'string' ||
      !UUID_PATTERN.test(payload.sub) ||
      typeof payload.login !== 'string'
    ) {
      throw new UnauthorizedException('Некорректный payload access-токена');
    }

    request.student = { studentId: payload.sub, login: payload.login };

    return true;
  }
}
