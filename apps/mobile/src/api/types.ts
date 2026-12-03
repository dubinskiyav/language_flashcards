/**
 * Типы ответов API в camelCase — повторяют DTO серверного API
 * (apps/api/src, каталоги dto) и совпадают с типами веб-клиента
 * (apps/web/src/api/types.ts).
 */

export interface Student {
  id: string;
  login: string;
  email: string;
  /** Момент подтверждения email; null — адрес ещё не подтверждён. */
  emailVerifiedAt: string | null;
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
  /** Исходный язык модуля (ISO 639-1). */
  sourceLanguageCode: string;
  /** Язык перевода модуля (ISO 639-1). */
  targetLanguageCode: string;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Карточка модуля (ответ `GET /sync/modules/:moduleId/cards`). */
export interface Card {
  id: string;
  moduleId: string;
  termSource: string;
  termTarget: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

/** Ответ `GET /sync/modules/:moduleId/cards` — снимок карточек для офлайна. */
export interface SyncCardsResponse {
  serverTime: string;
  moduleId: string;
  cards: Card[];
}

/** Тело ошибки NestJS: ValidationPipe кладёт в `message` массив сообщений. */
export interface ApiErrorBody {
  statusCode: number;
  message?: string | string[];
  error?: string;
}
