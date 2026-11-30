import type { Request } from 'express';

/** Студент, извлечённый из проверенного access-токена. */
export interface AuthenticatedStudent {
  studentId: string;
  login: string;
}

/** Payload access-токена: `sub` — student_id, `login` — для логов и UI. */
export interface AccessTokenPayload {
  sub: string;
  login: string;
}

/** Запрос, в который guard кладёт аутентифицированного студента. */
export type AuthenticatedRequest = Request & { student?: AuthenticatedStudent };
