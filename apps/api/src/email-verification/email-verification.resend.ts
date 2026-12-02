import { HttpException, HttpStatus } from '@nestjs/common';

import type { EmailVerificationSendResult } from './email-verification.service.js';

/**
 * Единый ответ на запрос повторного письма.
 *
 * `sent`, `already-verified` и `unknown` неразличимы для клиента: по ответу
 * нельзя узнать, зарегистрирован ли адрес. Cooldown отдаётся как 429, чтобы
 * пользователь понимал, почему письмо не пришло повторно.
 */
export function toResendResponse(outcome: EmailVerificationSendResult): { status: 'ok' } {
  if (outcome.status === 'cooldown') {
    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: `Письмо уже отправлено. Повторите через ${outcome.retryAfterSeconds} с.`,
        retryAfterSeconds: outcome.retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  return { status: 'ok' };
}
