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
  /** Язык изучения по умолчанию (ISO 639-1). */
  sourceLanguageCode: string;
  /** Язык перевода по умолчанию (ISO 639-1). */
  targetLanguageCode: string;
  /** Язык интерфейса: ru или en. */
  uiLocale: string;
  createdAt: string;
  updatedAt: string;
}

/** Тело `PATCH /students/me`: отсутствие поля — не менять, `nickname: null` — очистить. */
export interface UpdateStudentRequest {
  email?: string;
  nickname?: string | null;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  uiLocale?: string;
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

/** Тело `POST /auth/register`. `nickname: null` — ник не задан. */
export interface RegisterRequest {
  login: string;
  email: string;
  password: string;
  nickname?: string | null;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  uiLocale?: string;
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
  /**
   * Сколько карточек модуля отмечено выученными. Считается по локальной
   * таблице `card_progress`: серверный снимок прогресса заменяет локальный,
   * только когда он новее (см. `sync/progress.sync.ts`), а UI всегда читает
   * SQLite.
   */
  learnedCardCount: number;
  /**
   * Время последнего ответа по карточкам модуля; null — ответов ещё не было.
   * В ответе `GET /modules` это серверная дата — по ней решается, нужно ли
   * обновлять прогресс модуля; в списке из SQLite — локальная.
   */
  progressUpdatedAt: string | null;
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
  /** Изображение карточки → `GET /files/{fileId}`; null — без изображения. */
  fileId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Ответ `GET /sync/modules/:moduleId/cards` — снимок карточек для офлайна. */
export interface SyncCardsResponse {
  serverTime: string;
  moduleId: string;
  cards: Card[];
}

/** Состояние карточки в прогрессе изучения на сервере. */
export interface CardProgress {
  cardId: string;
  isLearned: boolean;
  isUnlearned: boolean;
  isCurrent: boolean;
  /** Время последнего изменения записи прогресса на сервере. */
  updatedAt: string;
}

/** Ответ `GET /modules/:moduleId/progress`. */
export interface ModuleProgress {
  moduleId: string;
  /** Карточка, с которой продолжится изучение; null — не выбрана. */
  currentCardId: string | null;
  cards: CardProgress[];
}

/** Ответ студента по карточке: свайп вверх — learned, вниз — unlearned. */
export type CardAnswer = 'learned' | 'unlearned';

/** Тело `PUT /modules/:moduleId/progress/current`. */
export interface SetCurrentCardRequest {
  cardId: string | null;
  /** Новый круг: отметки «не выучена» сбрасываются. */
  startNewRound?: boolean;
}

/** Тело `POST /modules/:moduleId/progress/answers`. */
export interface SaveCardAnswerRequest {
  cardId: string;
  answer: CardAnswer;
  nextCardId: string | null;
  startNewRound?: boolean;
}

/** Тело ошибки NestJS: ValidationPipe кладёт в `message` массив сообщений. */
export interface ApiErrorBody {
  statusCode: number;
  message?: string | string[];
  error?: string;
}
