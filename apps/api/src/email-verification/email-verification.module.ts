import { Global, Module } from '@nestjs/common';

import { EmailVerificationService } from './email-verification.service.js';

/**
 * Глобальный модуль: подтверждение email нужно и auth (регистрация, resend),
 * и student (смена адреса). Зависимостей от тех модулей у него нет,
 * поэтому цикла не возникает.
 */
@Global()
@Module({
  providers: [EmailVerificationService],
  exports: [EmailVerificationService],
})
export class EmailVerificationModule {}
