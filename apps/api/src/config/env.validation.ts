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
}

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

  return {
    NODE_ENV: nodeEnv as EnvironmentVariables['NODE_ENV'],
    PORT: readInt('PORT', raw.PORT, 3000),
    DATABASE_URL: databaseUrl,
    DB_POOL_MAX: readInt('DB_POOL_MAX', raw.DB_POOL_MAX, 10),
    CORS_ORIGINS: typeof raw.CORS_ORIGINS === 'string' ? raw.CORS_ORIGINS.trim() : '',
  };
}
