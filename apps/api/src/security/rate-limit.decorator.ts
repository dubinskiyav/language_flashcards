import { SetMetadata } from '@nestjs/common';

/** Параметры ограничения частоты запросов для конкретного эндпоинта. */
export interface RateLimitOptions {
  /** Длина окна в миллисекундах. */
  windowMs: number;
  /** Сколько запросов разрешено в окно. */
  max: number;
  /** Дополнительно ограничивать каждый email из тела запроса (анти-спам по адресу). */
  byEmail?: boolean;
}

export const RATE_LIMIT_METADATA = 'security:rate-limit';

/**
 * Ограничение частоты запросов (in-memory, на один процесс API).
 * Пример: `@RateLimit({ windowMs: 60_000, max: 5 })` — не больше 5 запросов в минуту с одного IP.
 */
export const RateLimit = (options: RateLimitOptions): MethodDecorator =>
  SetMetadata(RATE_LIMIT_METADATA, options);
