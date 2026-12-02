import { Global, Module } from '@nestjs/common';

import { MailService } from './mail.service.js';

/** Отправка писем; глобальный, потому что письма нужны разным модулям. */
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
