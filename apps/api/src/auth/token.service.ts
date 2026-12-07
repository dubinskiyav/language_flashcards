import { createHash, randomBytes } from 'node:crypto';

import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { AppConfigService } from '../config/app-config.service.js';
import { DatabaseService } from '../database/database.service.js';
import type { AuthTokensDto } from './dto/auth-tokens.dto.js';

const MS_PER_DAY = 86_400_000;
/** 32 случайных байта → 43 символа base64url: перебрать нельзя. */
const REFRESH_TOKEN_BYTES = 32;

interface RefreshTokenRow {
  refresh_token_id: string;
  refresh_token_student_id: string;
  refresh_token_expires_at: Date;
  refresh_token_revoked_at: Date | null;
}

interface StudentLoginRow {
  student_login: string;
}

/**
 * Итог проверки refresh-токена; решение по ошибке принимается уже после
 * COMMIT/ROLLBACK. `tokenHashPrefix` — первые символы хэша: по ним токен
 * находится в журнале, а сам токен в лог не попадает.
 */
type ExchangeResult =
  | {
      kind: 'refreshed';
      studentId: string;
      login: string;
      expiresAt: Date;
      tokenHashPrefix: string;
    }
  | { kind: 'revoked'; tokenHashPrefix: string }
  | { kind: 'expired'; tokenHashPrefix: string }
  | { kind: 'not-found'; tokenHashPrefix: string };

/** Хэш refresh-токена: в базе лежит только он (SHA-256 hex). */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Access-токен — подписанный JWT (короткий TTL, без состояния).
 * Refresh-токен — случайная строка, в базе хранится хэш; при обновлении
 * он остаётся прежним, а срок действия продлевается (скользящее окно).
 *
 * Токен НЕ ротируется намеренно. Раньше каждый обмен выдавал новый refresh и
 * отзывал старый, а повторное предъявление отозванного токена считалось кражей
 * и отзывало все сессии студента. Из-за этого пользователя разлогинивало после
 * любого «потерянного ответа»: если сервер обмен уже выполнил, а браузер не
 * успел сохранить новый токен (перезагрузка вкладки, заморозка вкладки на
 * телефоне, обрыв связи), в localStorage оставался мёртвый токен, и следующая
 * загрузка страницы выбрасывала на форму входа. Теперь обмен идемпотентен:
 * тот же токен можно предъявлять сколько угодно раз (две вкладки, повтор
 * запроса, восстановленная вкладка), срок жизни просто продлевается.
 */
@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly database: DatabaseService,
    private readonly config: AppConfigService,
  ) {}

  async issueTokenPair(student: { studentId: string; login: string }): Promise<AuthTokensDto> {
    const { refreshToken, expiresAt } = await this.insertRefreshToken(student.studentId);

    return this.buildTokens(student, refreshToken, expiresAt);
  }

  /**
   * Обмен refresh-токена на новую пару. Сам refresh-токен не меняется,
   * поэтому запрос идемпотентен: повтор после обрыва связи, две вкладки или
   * восстановленная вкладка телефона просто получают ещё один access-токен.
   * Продлевается только срок действия refresh-токена — сессия не истекает,
   * пока ей пользуются.
   */
  async exchangeRefreshToken(
    rawToken: string,
  ): Promise<{ studentId: string; tokens: AuthTokensDto }> {
    const tokenHashPrefix = hashRefreshToken(rawToken).slice(0, 12);

    const result = await this.database.transaction<ExchangeResult>(async (client) => {
      const found = await client.query<RefreshTokenRow>(
        `SELECT refresh_token_id,
                refresh_token_student_id,
                refresh_token_expires_at,
                refresh_token_revoked_at
           FROM refresh_token
          WHERE refresh_token_hash = $1
          FOR UPDATE`,
        [hashRefreshToken(rawToken)],
      );
      const row = found.rows[0];

      if (row === undefined) {
        return { kind: 'not-found', tokenHashPrefix };
      }

      const now = Date.now();

      if (row.refresh_token_expires_at.getTime() <= now) {
        return { kind: 'expired', tokenHashPrefix };
      }

      // Отозванный токен — это выход или смена пароля (кражи больше не
      // «детектируем»: повторный обмен теперь безопасен и не отзывает сессии).
      if (row.refresh_token_revoked_at !== null) {
        return { kind: 'revoked', tokenHashPrefix };
      }

      const student = await client.query<StudentLoginRow>(
        'SELECT student_login FROM student WHERE student_id = $1',
        [row.refresh_token_student_id],
      );
      const login = student.rows[0]?.student_login;

      if (login === undefined) {
        return { kind: 'not-found', tokenHashPrefix };
      }

      const expiresAt = new Date(now + this.config.refreshTokenTtlDays * MS_PER_DAY);

      await client.query(
        'UPDATE refresh_token SET refresh_token_expires_at = $2 WHERE refresh_token_id = $1',
        [row.refresh_token_id, expiresAt],
      );

      return {
        kind: 'refreshed',
        studentId: row.refresh_token_student_id,
        login,
        expiresAt,
        tokenHashPrefix,
      };
    });

    switch (result.kind) {
      case 'refreshed':
        return {
          studentId: result.studentId,
          tokens: this.buildTokens(
            { studentId: result.studentId, login: result.login },
            rawToken,
            result.expiresAt,
          ),
        };
      case 'revoked':
        this.logger.warn(
          `Refresh-токен ${result.tokenHashPrefix} отозван (выход или смена пароля): нужен повторный вход`,
        );
        throw new UnauthorizedException('Сессия завершена, войдите заново');
      case 'expired':
        this.logger.warn(`Истёк срок действия refresh-токена ${result.tokenHashPrefix}`);
        throw new UnauthorizedException('Срок действия refresh-токена истёк');
      case 'not-found':
        this.logger.warn(`Refresh-токен ${result.tokenHashPrefix} не найден`);
        throw new UnauthorizedException('Refresh-токен не найден');
    }
  }

  /** Идемпотентно: неизвестный или уже отозванный токен — не ошибка. */
  async revokeRefreshToken(rawToken: string): Promise<void> {
    await this.database.query(
      `UPDATE refresh_token
          SET refresh_token_revoked_at = now()
        WHERE refresh_token_hash = $1
          AND refresh_token_revoked_at IS NULL`,
      [hashRefreshToken(rawToken)],
    );
  }

  /**
   * Отзыв всех активных refresh-токенов студента: смена пароля (старые сессии
   * должны умереть) или принудительный выход со всех устройств.
   */
  async revokeAllForStudent(studentId: string): Promise<void> {
    await this.database.query(
      `UPDATE refresh_token
          SET refresh_token_revoked_at = now()
        WHERE refresh_token_student_id = $1
          AND refresh_token_revoked_at IS NULL`,
      [studentId],
    );
  }

  private buildTokens(
    student: { studentId: string; login: string },
    refreshToken: string,
    expiresAt: Date,
  ): AuthTokensDto {
    return {
      accessToken: this.jwt.sign({ sub: student.studentId, login: student.login }),
      accessTokenExpiresIn: this.config.jwtAccessTtlSeconds,
      refreshToken,
      refreshTokenExpiresAt: expiresAt.toISOString(),
    };
  }

  private async insertRefreshToken(
    studentId: string,
  ): Promise<{ refreshToken: string; expiresAt: Date }> {
    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    const expiresAt = new Date(Date.now() + this.config.refreshTokenTtlDays * MS_PER_DAY);

    await this.database.query(
      `INSERT INTO refresh_token
         (refresh_token_student_id, refresh_token_hash, refresh_token_expires_at)
       VALUES ($1, $2, $3)`,
      [studentId, hashRefreshToken(refreshToken), expiresAt],
    );

    return { refreshToken, expiresAt };
  }
}


