import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

import { RATE_LIMIT_METADATA, type RateLimitOptions } from './rate-limit.decorator.js';

/** Предел числа ключей в памяти: защита от роста Map при потоке разных IP. */
const MAX_BUCKETS = 20_000;

/**
 * Простое ограничение частоты запросов в памяти процесса.
 *
 * Годится для одного контейнера API (текущая схема развёртывания); при
 * горизонтальном масштабировании счётчики нужно вынести в Redis.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  /** Ключ (IP или email) → моменты запросов в текущем окне. */
  private readonly buckets = new Map<string, number[]>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(RATE_LIMIT_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (options === undefined) {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    // Ключ включает эндпоинт: лимиты регистрации, входа и писем считаются
    // независимо, иначе исчерпанная регистрация блокировала бы resend.
    const endpoint = `${context.getClass().name}.${context.getHandler().name}`;
    const keys = [`${endpoint}:ip:${request.ip ?? 'unknown'}`];

    if (options.byEmail === true) {
      const email = readEmail(request.body);

      if (email !== null) {
        keys.push(`${endpoint}:email:${email}`);
      }
    }

    const now = Date.now();
    const windowStart = now - options.windowMs;
    const recent = new Map<string, number[]>();

    for (const key of keys) {
      const hits = (this.buckets.get(key) ?? []).filter((at) => at > windowStart);
      recent.set(key, hits);

      if (hits.length >= options.max) {
        const retryAfterSeconds = Math.max(1, Math.ceil((hits[0] + options.windowMs - now) / 1000));
        http.getResponse<Response>().setHeader('Retry-After', String(retryAfterSeconds));

        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            message: 'Слишком много запросов. Попробуйте позже.',
            retryAfterSeconds,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    for (const [key, hits] of recent) {
      hits.push(now);
      this.buckets.set(key, hits);
    }

    if (this.buckets.size > MAX_BUCKETS) {
      this.prune(windowStart);
    }

    return true;
  }

  /** Удаляет ключи, у которых не осталось запросов в окне. */
  private prune(windowStart: number): void {
    for (const [key, hits] of this.buckets) {
      const alive = hits.filter((at) => at > windowStart);

      if (alive.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, alive);
      }
    }
  }
}

function readEmail(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) {
    return null;
  }

  const raw = (body as Record<string, unknown>).email;

  if (typeof raw !== 'string') {
    return null;
  }

  const email = raw.trim().toLowerCase();

  return email === '' ? null : email;
}
