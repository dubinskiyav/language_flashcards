import { ApiError } from '@/src/api/http';

/** Текст ошибки API, иначе запасное сообщение. */
export function describeError(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}
