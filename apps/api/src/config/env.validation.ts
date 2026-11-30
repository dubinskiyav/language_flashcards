/**
 * Переменные окружения API.
 *
 * Проверяются один раз при старте (`ConfigModule.forRoot({ validate })`):
 * при ошибке приложение не поднимается, а не падает позже на первом запросе.
 */
export interface EnvironmentVariables {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  DB_POOL_MAX: number;
  /** Список origin'ов через запятую; пусто — разрешены любые (удобно в dev). */
  CORS_ORIGINS: string;
  /** Секрет подписи access-токенов (HS256), не короче 32 символов. */
  JWT_SECRET: string;
  /** Время жизни access-токена в секундах. */
  JWT_ACCESS_TTL_SECONDS: number;
  /** Время жизни refresh-токена в днях. */
  REFRESH_TOKEN_TTL_DAYS: number;
}

/** Минимальная длина секрета: короткий секрет подбирается офлайн. */
const MIN_JWT_SECRET_LENGTH = 32;

const NODE_ENVIRONMENTS = ['development', 'production', 'test'] as const;

function readInt(name: string, value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const parsed = Number.parseInt(String(value), 10);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Переменная ${name} должна быть целым положительным числом, получено: ${String(value)}`);
  }

  return parsed;
}

export function validateEnv(raw: Record<string, unknown>): EnvironmentVariables {
  const databaseUrl = typeof raw.DATABASE_URL === 'string' ? raw.DATABASE_URL.trim() : '';

  if (databaseUrl === '') {
    throw new Error(
      'Переменная DATABASE_URL обязательна, формат: postgres://user:password@host:5432/database?sslmode=disable',
    );
  }

  const nodeEnv = String(raw.NODE_ENV ?? 'development');

  if (!NODE_ENVIRONMENTS.includes(nodeEnv as EnvironmentVariables['NODE_ENV'])) {
    throw new Error(`Переменная NODE_ENV должна быть одной из: ${NODE_ENVIRONMENTS.join(', ')}`);
  }

  const jwtSecret = typeof raw.JWT_SECRET === 'string' ? raw.JWT_SECRET.trim() : '';

  if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `Переменная JWT_SECRET обязательна и должна быть не короче ${MIN_JWT_SECRET_LENGTH} символов. ` +
        'Сгенерировать: openssl rand -base64 48',
    );
  }

  return {
    NODE_ENV: nodeEnv as EnvironmentVariables['NODE_ENV'],
    PORT: readInt('PORT', raw.PORT, 3000),
    DATABASE_URL: databaseUrl,
    DB_POOL_MAX: readInt('DB_POOL_MAX', raw.DB_POOL_MAX, 10),
    CORS_ORIGINS: typeof raw.CORS_ORIGINS === 'string' ? raw.CORS_ORIGINS.trim() : '',
    JWT_SECRET: jwtSecret,
    JWT_ACCESS_TTL_SECONDS: readInt('JWT_ACCESS_TTL_SECONDS', raw.JWT_ACCESS_TTL_SECONDS, 900),
    REFRESH_TOKEN_TTL_DAYS: readInt('REFRESH_TOKEN_TTL_DAYS', raw.REFRESH_TOKEN_TTL_DAYS, 30),
  };
}
