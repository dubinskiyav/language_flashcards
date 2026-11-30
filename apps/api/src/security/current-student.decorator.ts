import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AuthenticatedRequest, AuthenticatedStudent } from './authenticated-request.js';

/** Подставляет студента, положенного в запрос `JwtAuthGuard`. */
export const CurrentStudent = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedStudent => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (request.student === undefined) {
      // Значит на маршруте забыт @UseGuards(JwtAuthGuard): это ошибка кода, а не клиента.
      throw new Error('CurrentStudent используется без JwtAuthGuard');
    }

    return request.student;
  },
);
