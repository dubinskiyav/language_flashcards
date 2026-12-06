import { createHash, randomBytes } from 'node:crypto';

import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { PoolClient } from 'pg';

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
 * Итог попытки ротации; решение по ошибке принимается уже после COMMIT/ROLLBACK.
 * `tokenHashPrefix` — первые символы хэша: по ним токен находится в журнале,
 * а сам токен в лог не попадает.
 */
type RotationResult =
  | {
      kind: 'rotated';
      studentId: string;
      login: string;
      refreshToken: string;
      expiresAt: Date;
      /** Токен прислали повторно, но в пределах окна допуска — это не кража. */
      reusedWithinGrace: boolean;
      tokenHashPrefix: string;
    }
  | { kind: 'reused'; studentId: string; revokedAgoMs: number; tokenHashPrefix: string }
  | { kind: 'expired'; tokenHashPrefix: string }
  | { kind: 'not-found'; tokenHashPrefix: string };

/** Хэш refresh-токена: в базе лежит только он (SHA-256 hex). */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Access-токен — подписанный JWT (короткий TTL, без состояния).
 * Refresh-токен — случайная строка, в базе хранится хэш; при каждом обновлении
 * старый отзывается и выдаётся новый (rotation).
 *
 * Повторное использование уже ротированного токена обычно трактуется как кража:
 * отзываются все токены студента. Исключение — окно допуска
 * (`REFRESH_TOKEN_REUSE_GRACE_SECONDS`): вторая вкладка или восстановленная
 * вкладка телефона может прислать тот же токен через секунды после легитимной
 * ротации, и разлогинивать за это всю сессию нельзя.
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

  async rotateRefreshToken(
    rawToken: string,
  ): Promise<{ studentId: string; tokens: AuthTokensDto }> {
    const tokenHashPrefix = hashRefreshToken(rawToken).slice(0, 12);
    const graceMs = this.config.refreshTokenReuseGraceSeconds * 1000;

    const result = await this.database.transaction<RotationResult>(async (client) => {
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

      if (row.refresh_token_revoked_at !== null) {
        const revokedAgoMs = now - row.refresh_token_revoked_at.getTime();

        // Токен уже ротирован. В пределах окна допуска считаем, что его
        // прислала вторая вкладка/устройство (гонка), а не злоумышленник:
        // выдаём новую пару и не трогаем остальные сессии. Вне окна — кража.
        if (graceMs <= 0 || revokedAgoMs > graceMs) {
          return {
            kind: 'reused',
            studentId: row.refresh_token_student_id,
            revokedAgoMs,
            tokenHashPrefix,
          };
        }
      }

      const student = await client.query<StudentLoginRow>(
        'SELECT student_login FROM student WHERE student_id = $1',
        [row.refresh_token_student_id],
      );
      const login = student.rows[0]?.student_login;

      if (login === undefined) {
        return { kind: 'not-found', tokenHashPrefix };
      }

      if (row.refresh_token_revoked_at === null) {
        await client.query(
          'UPDATE refresh_token SET refresh_token_revoked_at = now() WHERE refresh_token_id = $1',
          [row.refresh_token_id],
        );
      }

      const { refreshToken, expiresAt } = await this.insertRefreshToken(
        row.refresh_token_student_id,
        client,
      );

      return {
        kind: 'rotated',
        studentId: row.refresh_token_student_id,
        login,
        refreshToken,
        expiresAt,
        reusedWithinGrace: row.refresh_token_revoked_at !== null,
        tokenHashPrefix,
      };
    });

    switch (result.kind) {
      case 'rotated':
        if (result.reusedWithinGrace) {
          this.logger.warn(
            `Refresh-токен ${result.tokenHashPrefix} пришёл повторно в пределах окна допуска: ` +
              `выдана новая пара для «${result.login}», остальные сессии не отозваны`,
          );
        }

        return {
          studentId: result.studentId,
          tokens: this.buildTokens(
            { studentId: result.studentId, login: result.login },
            result.refreshToken,
            result.expiresAt,
          ),
        };
      case 'reused':
        // Отзыв выполняется вне транзакции: иначе ROLLBACK отменил бы его.
        this.logger.warn(
          `Повторное использование отозванного refresh-токена ${result.tokenHashPrefix} ` +
            `(отозван ${Math.round(result.revokedAgoMs / 1000)} с назад): ` +
            `отзываются все токены студента ${result.studentId}`,
        );
        await this.revokeAllForStudent(result.studentId);
        throw new UnauthorizedException('Refresh-токен уже использован');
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

  /** Отзыв всех активных refresh-токенов студента (смена пароля, кража токена). */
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
    client?: PoolClient,
  ): Promise<{ refreshToken: string; expiresAt: Date }> {
    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    const expiresAt = new Date(Date.now() + this.config.refreshTokenTtlDays * MS_PER_DAY);
    const sql = `INSERT INTO refresh_token
                   (refresh_token_student_id, refresh_token_hash, refresh_token_expires_at)
                 VALUES ($1, $2, $3)`;
    const values = [studentId, hashRefreshToken(refreshToken), expiresAt];

    if (client === undefined) {
      await this.database.query(sql, values);
    } else {
      await client.query(sql, values);
    }

    return { refreshToken, expiresAt };
  }
}


