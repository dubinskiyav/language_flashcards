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
