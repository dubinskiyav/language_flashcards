/**
 * Типы ответов API в camelCase — повторяют DTO серверного API
 * (apps/api/src, каталоги dto). Позже заменятся генерацией из OpenAPI
 * (`/api/docs-json`).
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
  email: string;
  password: string;
  nickname?: string | null;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  uiLocale?: string;
}

/** Тело `PATCH /auth/password`. */
export interface ChangePasswordRequest {
  newPassword: string;
}

/** Тело `PATCH /students/me`: отсутствие поля — не менять, `nickname: null` — очистить. */
export interface UpdateStudentRequest {
  email?: string;
  nickname?: string | null;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  uiLocale?: string;
}

/** Модуль карточек (ответ `GET /modules`, `/modules/:id`). */
export interface Module {
  id: string;
  authorId: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  cardCount: number;
  /** Сколько карточек модуля выучено текущим студентом. */
  learnedCardCount: number;
  /** Время последнего ответа по карточкам модуля; null — ответов ещё не было. */
  progressUpdatedAt: string | null;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Карточка модуля; порядок задаётся полем `position`. */
export interface Card {
  id: string;
  moduleId: string;
  termSource: string;
  termTarget: string;
  position: number;
  /** Изображение карточки → `GET /files/:fileId`; null — изображения нет. */
  fileId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Метаданные загруженного изображения (ответ `POST /files`). */
export interface UploadedFile {
  id: string;
  name: string;
  /** Тип, определённый сервером по сигнатуре файла. */
  mimeType: string;
  size: number;
  /** Размеры, переданные при загрузке; null — клиент их не сообщил. */
  width: number | null;
  height: number | null;
  createdAt: string;
}

/** Ответ студента по карточке: свайп вверх — learned, вниз — unlearned. */
export type CardAnswer = 'learned' | 'unlearned';

/** Состояние карточки в прогрессе изучения. */
export interface CardProgress {
  cardId: string;
  isLearned: boolean;
  isUnlearned: boolean;
  isCurrent: boolean;
  updatedAt: string;
}

/** Ответ `GET /modules/:moduleId/progress`. */
export interface ModuleProgress {
  moduleId: string;
  currentCardId: string | null;
  cards: CardProgress[];
}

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

/** Тело `POST /modules`. */
export interface CreateModuleRequest {
  title: string;
  description?: string | null;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
}

/** Тело `PATCH /modules/:moduleId`: отсутствие поля — не менять, `null` — очистить. */
export interface UpdateModuleRequest {
  title?: string;
  description?: string | null;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
}

export interface CreateCardRequest {
  termSource: string;
  termTarget: string;
  /** Изображение из `POST /files`; null или отсутствие — без изображения. */
  fileId?: string | null;
}

/** `fileId: null` — убрать изображение, отсутствие поля — не менять. */
export type UpdateCardRequest = Partial<CreateCardRequest>;

/** Тело ошибки NestJS: ValidationPipe кладёт в `message` массив сообщений. */
export interface ApiErrorBody {
  statusCode: number;
  message?: string | string[];
  error?: string;
  /** Для 429: через сколько секунд можно повторить запрос. */
  retryAfterSeconds?: number;
}
