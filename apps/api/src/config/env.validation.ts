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
  /**
   * Окно допуска для повторно присланного refresh-токена, секунды: вторая
   * вкладка или восстановленная вкладка телефона может прислать тот же токен
   * почти одновременно с легитимной ротацией. 0 — строгий режим (любое
   * повторное использование считается кражей и отзывает все токены).
   */
  REFRESH_TOKEN_REUSE_GRACE_SECONDS: number;
  /** Базовый URL веб-приложения: из него собирается ссылка подтверждения email. */
  WEB_APP_URL: string;
  /** Время жизни ссылки подтверждения email в часах. */
  EMAIL_VERIFICATION_TTL_HOURS: number;
  /** Минимальный интервал между письмами на один адрес в секундах. */
  EMAIL_RESEND_COOLDOWN_SECONDS: number;
  /** SMTP-сервер. Пусто — письма не отправляются, а пишутся в лог (локальная разработка). */
  SMTP_HOST: string;
  SMTP_PORT: number;
  /** true — TLS с первого пакета (обычно порт 465); false — STARTTLS при наличии. */
  SMTP_SECURE: boolean;
  SMTP_USER: string;
  SMTP_PASSWORD: string;
  /** Отправитель в письмах, формат: Language Flashcards <no-reply@example.com>. */
  MAIL_FROM: string;
  /**
   * Движок перевода терминов:
   * none — выключен; google — бесплатный эндпоинт без ключа (основной),
   * mymemory — бесплатный сервис без ключа (резерв).
   */
  TRANSLATE_PROVIDER: 'none' | 'google' | 'mymemory';
  /** Email для MyMemory: повышает дневную квоту; можно оставить пустым. */
  MYMEMORY_EMAIL: string;
}

const DEFAULT_WEB_APP_URL = 'http://localhost:5173';
const DEFAULT_MAIL_FROM = 'Language Flashcards <no-reply@localhost>';

/** Минимальная длина секрета: короткий секрет подбирается офлайн. */
const MIN_JWT_SECRET_LENGTH = 32;

const NODE_ENVIRONMENTS = ['development', 'production', 'test'] as const;

const TRANSLATE_PROVIDERS = ['none', 'google', 'mymemory'] as const;
const DEFAULT_TRANSLATE_PROVIDER = 'google';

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

function readNonNegativeInt(name: string, value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const parsed = Number.parseInt(String(value), 10);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Переменная ${name} должна быть целым неотрицательным числом, получено: ${String(value)}`);
  }

  return parsed;
}

function readString(value: unknown, fallback: string): string {
  if (value === undefined || value === null) {
    return fallback;
  }

  const trimmed = String(value).trim();

  return trimmed === '' ? fallback : trimmed;
}

function readBool(name: string, value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const normalized = String(value).trim().toLowerCase();

  if (normalized === 'true' || normalized === '1') {
    return true;
  }

  if (normalized === 'false' || normalized === '0') {
    return false;
  }

  throw new Error(`Переменная ${name} должна быть true или false, получено: ${String(value)}`);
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

  const webAppUrl = readString(raw.WEB_APP_URL, DEFAULT_WEB_APP_URL).replace(/\/+$/, '');

  try {
    // Проверяем формат сразу: битая ссылка обнаружится при старте, а не в письме.
    new URL(webAppUrl);
  } catch {
    throw new Error(
      `Переменная WEB_APP_URL должна быть абсолютным URL (например, https://flashcards.example.com), получено: ${webAppUrl}`,
    );
  }

  const smtpHostRaw = typeof raw.SMTP_HOST === 'string' ? raw.SMTP_HOST.trim() : '';
  const smtpUser = typeof raw.SMTP_USER === 'string' ? raw.SMTP_USER.trim() : '';
  const smtpPassword = typeof raw.SMTP_PASSWORD === 'string' ? raw.SMTP_PASSWORD : '';

  if (smtpHostRaw !== '' && (smtpUser === '') !== (smtpPassword === '')) {
    throw new Error('Переменные SMTP_USER и SMTP_PASSWORD задаются вместе (или обе пусты для анонимного SMTP)');
  }

  const translateProvider = readString(raw.TRANSLATE_PROVIDER, DEFAULT_TRANSLATE_PROVIDER).toLowerCase();

  if (!TRANSLATE_PROVIDERS.includes(translateProvider as EnvironmentVariables['TRANSLATE_PROVIDER'])) {
    throw new Error(`Переменная TRANSLATE_PROVIDER должна быть одной из: ${TRANSLATE_PROVIDERS.join(', ')}`);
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
    // 0 допустим: строгий режим без окна допуска.
    REFRESH_TOKEN_REUSE_GRACE_SECONDS: readNonNegativeInt(
      'REFRESH_TOKEN_REUSE_GRACE_SECONDS',
      raw.REFRESH_TOKEN_REUSE_GRACE_SECONDS,
      30,
    ),
    WEB_APP_URL: webAppUrl,
    EMAIL_VERIFICATION_TTL_HOURS: readInt('EMAIL_VERIFICATION_TTL_HOURS', raw.EMAIL_VERIFICATION_TTL_HOURS, 24),
    EMAIL_RESEND_COOLDOWN_SECONDS: readInt(
      'EMAIL_RESEND_COOLDOWN_SECONDS',
      raw.EMAIL_RESEND_COOLDOWN_SECONDS,
      60,
    ),
    SMTP_HOST: smtpHostRaw,
    SMTP_PORT: readInt('SMTP_PORT', raw.SMTP_PORT, 1025),
    SMTP_SECURE: readBool('SMTP_SECURE', raw.SMTP_SECURE, false),
    SMTP_USER: smtpUser,
    SMTP_PASSWORD: smtpPassword,
    MAIL_FROM: readString(raw.MAIL_FROM, DEFAULT_MAIL_FROM),
    TRANSLATE_PROVIDER: translateProvider as EnvironmentVariables['TRANSLATE_PROVIDER'],
    MYMEMORY_EMAIL: typeof raw.MYMEMORY_EMAIL === 'string' ? raw.MYMEMORY_EMAIL.trim() : '',
  };
}
