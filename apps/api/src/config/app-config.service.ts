import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { EnvironmentVariables } from './env.validation.js';

/** Типизированный доступ к переменным окружения (без `config.get('PORT')` по коду). */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  get nodeEnv(): EnvironmentVariables['NODE_ENV'] {
    return this.config.get('NODE_ENV', { infer: true });
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get databaseUrl(): string {
    return this.config.get('DATABASE_URL', { infer: true });
  }

  get dbPoolMax(): number {
    return this.config.get('DB_POOL_MAX', { infer: true });
  }

  get jwtSecret(): string {
    return this.config.get('JWT_SECRET', { infer: true });
  }

  get jwtAccessTtlSeconds(): number {
    return this.config.get('JWT_ACCESS_TTL_SECONDS', { infer: true });
  }

  get refreshTokenTtlDays(): number {
    return this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true });
  }

  /** Окно допуска для повторно присланного refresh-токена; 0 — строгий режим. */
  get refreshTokenReuseGraceSeconds(): number {
    return this.config.get('REFRESH_TOKEN_REUSE_GRACE_SECONDS', { infer: true });
  }

  get webAppUrl(): string {
    return this.config.get('WEB_APP_URL', { infer: true });
  }

  get emailVerificationTtlHours(): number {
    return this.config.get('EMAIL_VERIFICATION_TTL_HOURS', { infer: true });
  }

  get emailResendCooldownSeconds(): number {
    return this.config.get('EMAIL_RESEND_COOLDOWN_SECONDS', { infer: true });
  }

  /** Пустая строка — SMTP не настроен: письма выводятся в лог. */
  get smtpHost(): string {
    return this.config.get('SMTP_HOST', { infer: true });
  }

  get smtpPort(): number {
    return this.config.get('SMTP_PORT', { infer: true });
  }

  get smtpSecure(): boolean {
    return this.config.get('SMTP_SECURE', { infer: true });
  }

  get smtpUser(): string {
    return this.config.get('SMTP_USER', { infer: true });
  }

  get smtpPassword(): string {
    return this.config.get('SMTP_PASSWORD', { infer: true });
  }

  get mailFrom(): string {
    return this.config.get('MAIL_FROM', { infer: true });
  }

  get translateProvider(): EnvironmentVariables['TRANSLATE_PROVIDER'] {
    return this.config.get('TRANSLATE_PROVIDER', { infer: true });
  }

  /** Пустая строка — запрос к MyMemory идёт без параметра `de` (базовая квота). */
  get myMemoryEmail(): string {
    return this.config.get('MYMEMORY_EMAIL', { infer: true });
  }

  get corsOrigins(): string[] {
    const raw = this.config.get('CORS_ORIGINS', { infer: true });

    return raw === ''
      ? []
      : raw
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin !== '');
  }
}
