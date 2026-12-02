import { createHash, randomBytes } from 'node:crypto';

import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service.js';
import { DatabaseService } from '../database/database.service.js';
import { MailService } from '../mail/mail.service.js';

/** 32 случайных байта → 43 символа base64url: ссылку нельзя подобрать. */
const TOKEN_BYTES = 32;
const MS_PER_HOUR = 3_600_000;

export type EmailVerificationSendResult =
  | { status: 'sent' }
  | { status: 'already-verified' }
  | { status: 'cooldown'; retryAfterSeconds: number }
  | { status: 'unknown' };

interface StudentEmailRow {
  student_id: string;
  student_email: string;
  student_email_verified_at: Date | null;
}

/** В базе лежит только хэш токена (SHA-256 hex), как и у refresh-токенов. */
export function hashEmailVerificationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Подтверждение email: одноразовые токены с ограниченным сроком.
 *
 * Токен живёт `EMAIL_VERIFICATION_TTL_HOURS` часов, при повторной отправке
 * прежние ссылки аннулируются, а между письмами выдерживается
 * `EMAIL_RESEND_COOLDOWN_SECONDS` — это ограничивает рассылку по чужому адресу.
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly mail: MailService,
    private readonly config: AppConfigService,
  ) {}

  /** Письмо на текущий адрес студента (регистрация, повторная отправка из профиля). */
  async sendToStudent(studentId: string): Promise<EmailVerificationSendResult> {
    const row = await this.findStudentEmail('student_id = $1', studentId);

    return row === null ? { status: 'unknown' } : this.sendToRow(row);
  }

  /** Письмо по адресу. Неизвестный адрес — тоже `unknown` без отправки (анти-энумерация). */
  async sendToAddress(email: string): Promise<EmailVerificationSendResult> {
    const row = await this.findStudentEmail('lower(student_email) = lower($1)', email);

    return row === null ? { status: 'unknown' } : this.sendToRow(row);
  }

  /**
   * Проверка токена из письма: помечает его использованным и подтверждает email.
   * @throws BadRequestException если токен неизвестен, истёк или уже использован
   */
  async verify(rawToken: string): Promise<void> {
    const verified = await this.database.transaction(async (client) => {
      const consumed = await client.query<{ email_verification_token_student_id: string }>(
        `UPDATE email_verification_token
            SET email_verification_token_consumed_at = now()
          WHERE email_verification_token_hash = $1
            AND email_verification_token_consumed_at IS NULL
            AND email_verification_token_expires_at > now()
          RETURNING email_verification_token_student_id`,
        [hashEmailVerificationToken(rawToken)],
      );
      const studentId = consumed.rows[0]?.email_verification_token_student_id;

      if (studentId === undefined) {
        return false;
      }

      await client.query(
        `UPDATE student
            SET student_email_verified_at = now(),
                student_updated_at = now()
          WHERE student_id = $1`,
        [studentId],
      );

      return true;
    });

    if (!verified) {
      throw new BadRequestException('Ссылка подтверждения недействительна или истекла');
    }
  }

  private async sendToRow(row: StudentEmailRow): Promise<EmailVerificationSendResult> {
    if (row.student_email_verified_at !== null) {
      return { status: 'already-verified' };
    }

    const cooldownMs = this.config.emailResendCooldownSeconds * 1000;
    const last = await this.database.query<{ created_at: Date }>(
      `SELECT email_verification_token_created_at AS created_at
         FROM email_verification_token
        WHERE email_verification_token_student_id = $1
          AND lower(email_verification_token_email) = lower($2)
        ORDER BY email_verification_token_created_at DESC
        LIMIT 1`,
      [row.student_id, row.student_email],
    );
    const lastCreatedAt = last.rows[0]?.created_at;

    if (lastCreatedAt !== undefined) {
      const elapsedMs = Date.now() - lastCreatedAt.getTime();

      if (elapsedMs < cooldownMs) {
        return {
          status: 'cooldown',
          retryAfterSeconds: Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000)),
        };
      }
    }

    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const expiresAt = new Date(Date.now() + this.config.emailVerificationTtlHours * MS_PER_HOUR);

    await this.database.transaction(async (client) => {
      // Действующей остаётся только последняя ссылка: старые аннулируются.
      await client.query(
        `UPDATE email_verification_token
            SET email_verification_token_consumed_at = now()
          WHERE email_verification_token_student_id = $1
            AND email_verification_token_consumed_at IS NULL`,
        [row.student_id],
      );
      await client.query(
        `INSERT INTO email_verification_token
           (email_verification_token_hash,
            email_verification_token_student_id,
            email_verification_token_email,
            email_verification_token_expires_at)
         VALUES ($1, $2, $3, $4)`,
        [hashEmailVerificationToken(token), row.student_id, row.student_email, expiresAt],
      );
    });

    await this.mail.sendEmailVerification(row.student_email, token);
    this.logger.log(`Письмо подтверждения отправлено на ${row.student_email}`);

    return { status: 'sent' };
  }

  /** `whereSql` — константа из кода этого сервиса, не пользовательский ввод. */
  private async findStudentEmail(whereSql: string, value: string): Promise<StudentEmailRow | null> {
    const result = await this.database.query<StudentEmailRow>(
      `SELECT student_id, student_email, student_email_verified_at
         FROM student
        WHERE ${whereSql}`,
      [value],
    );

    return result.rows[0] ?? null;
  }
}
