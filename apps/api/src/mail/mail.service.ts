import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

import { AppConfigService } from '../config/app-config.service.js';

/**
 * Предел ожидания SMTP (подключение, приветствие, сокет).
 *
 * По умолчанию nodemailer ждёт до двух минут: при недоступном SMTP запрос
 * регистрации висел бы всё это время. Десяти секунд хватает с запасом.
 */
const SMTP_TIMEOUT_MS = 10_000;

/**
 * Отправка писем через SMTP.
 *
 * Если `SMTP_HOST` не задан (локальная разработка без Mailpit), письмо не
 * отправляется, а ссылка пишется в лог — этого достаточно, чтобы пройти
 * подтверждение вручную.
 */
@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;

  constructor(private readonly config: AppConfigService) {
    this.transporter =
      config.smtpHost === ''
        ? null
        : createTransport({
            host: config.smtpHost,
            port: config.smtpPort,
            secure: config.smtpSecure,
            auth:
              config.smtpUser === ''
                ? undefined
                : { user: config.smtpUser, pass: config.smtpPassword },
            connectionTimeout: SMTP_TIMEOUT_MS,
            greetingTimeout: SMTP_TIMEOUT_MS,
            socketTimeout: SMTP_TIMEOUT_MS,
          });
  }

  /** Письмо со ссылкой подтверждения email (ссылка ведёт на веб-приложение). */
  async sendEmailVerification(to: string, token: string): Promise<void> {
    const link = `${this.config.webAppUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const hours = this.config.emailVerificationTtlHours;

    if (this.transporter === null) {
      this.logger.warn(`SMTP не настроен: письмо для ${to} не отправлено. Ссылка: ${link}`);
      return;
    }

    const subject = 'Подтверждение email — Language Flashcards';
    const text = [
      'Здравствуйте!',
      '',
      'Вы регистрировались на Language Flashcards с этим адресом.',
      `Подтвердите email по ссылке (действует ${hours} ч):`,
      '',
      link,
      '',
      'Если вы не регистрировались, просто проигнорируйте это письмо.',
    ].join('\n');
    const html = [
      '<p>Здравствуйте!</p>',
      '<p>Вы регистрировались на Language Flashcards с этим адресом.</p>',
      `<p>Подтвердите email по ссылке (действует ${hours} ч):</p>`,
      `<p><a href="${link}">${link}</a></p>`,
      '<p>Если вы не регистрировались, просто проигнорируйте это письмо.</p>',
    ].join('\n');

    await this.transporter.sendMail({
      from: this.config.mailFrom,
      to,
      subject,
      text,
      html,
    });
  }

  onModuleDestroy(): void {
    this.transporter?.close();
  }
}
