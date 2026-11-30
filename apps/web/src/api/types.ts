/**
 * Типы ответов API в camelCase — повторяют DTO серверного API
 * (apps/api/src, каталоги dto). Позже заменятся генерацией из OpenAPI
 * (`/api/docs-json`).
 */

export interface Student {
  id: string;
  login: string;
  nickname: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

/** Ответ `POST /auth/register`, `/auth/login`, `/auth/refresh`. */
export interface AuthResponse {
  student: Student;
  tokens: AuthTokens;
}

export interface LoginRequest {
  login: string;
  password: string;
}

export interface RegisterRequest {
  login: string;
  password: string;
  nickname?: string | null;
}

/** Тело `PATCH /auth/password`. */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** Тело ошибки NestJS: ValidationPipe кладёт в `message` массив сообщений. */
export interface ApiErrorBody {
  statusCode: number;
  message?: string | string[];
  error?: string;
}
