import { apiRequest } from './http';
import type { Student } from './types';

export function fetchMe(): Promise<Student> {
  return apiRequest<Student>('/students/me');
}

/** `null` очищает ник (см. PATCH /students/me). */
export function updateNickname(nickname: string | null): Promise<Student> {
  return apiRequest<Student>('/students/me', {
    method: 'PATCH',
    body: { nickname },
  });
}
