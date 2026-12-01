/**
 * Типы ответов API в camelCase — повторяют DTO серверного API
 * (apps/api/src, каталоги dto) и совпадают с типами веб-клиента
 * (apps/web/src/api/types.ts).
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

/** Ответ `POST /auth/login`, `/auth/refresh`. */
export interface AuthResponse {
  student: Student;
  tokens: AuthTokens;
}

export interface LoginRequest {
  login: string;
  password: string;
}

/** Модуль карточек (ответ `GET /modules`). */
export interface Module {
  id: string;
  authorId: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  cardCount: number;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Тело ошибки NestJS: ValidationPipe кладёт в `message` массив сообщений. */
export interface ApiErrorBody {
  statusCode: number;
  message?: string | string[];
  error?: string;
}
