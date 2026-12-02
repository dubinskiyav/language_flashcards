import { apiRequest } from './http';
import type { Student, UpdateStudentRequest } from './types';

export function fetchMe(): Promise<Student> {
  return apiRequest<Student>('/students/me');
}

/** Частичное обновление: `nickname: null` очищает ник (см. PATCH /students/me). */
export function updateProfile(input: UpdateStudentRequest): Promise<Student> {
  return apiRequest<Student>('/students/me', {
    method: 'PATCH',
    body: input,
  });
}

/**
 * Повторная отправка письма подтверждения на текущий email.
 * 429 — письмо уже отправлено (cooldown), см. `ApiError.body.retryAfterSeconds`.
 */
export async function resendMyEmailVerification(): Promise<void> {
  await apiRequest<void>('/students/me/email-verification', { method: 'POST' });
}
