import * as SecureStore from 'expo-secure-store';

import type { Student } from '@/src/api/types';

/**
 * Локальные данные сессии, которые не являются токенами: последний известный
 * профиль студента и владелец данных на устройстве.
 *
 * Профиль кэшируется, чтобы вход не зависел от сети: без связи приложение
 * показывает последний профиль, а не экран входа.
 */
const PROFILE_STORAGE_KEY = 'languageFlashcards.student';
const DATA_OWNER_STORAGE_KEY = 'languageFlashcards.dataOwner';

/** Последний известный профиль; `null` — профиля на устройстве нет. */
export async function readCachedStudent(): Promise<Student | null> {
  try {
    const raw = await SecureStore.getItemAsync(PROFILE_STORAGE_KEY);

    return raw === null ? null : (JSON.parse(raw) as Student);
  } catch {
    return null;
  }
}

/** Запоминает профиль; `null` — стирает его с устройства. */
export async function storeCachedStudent(student: Student | null): Promise<void> {
  try {
    if (student === null) {
      await SecureStore.deleteItemAsync(PROFILE_STORAGE_KEY);
    } else {
      await SecureStore.setItemAsync(PROFILE_STORAGE_KEY, JSON.stringify(student));
    }
  } catch {
    // Хранилище недоступно: профиль проживёт до перезапуска приложения.
  }
}

/**
 * id студента, чьи данные лежат в локальной базе. Переживает выход из аккаунта:
 * по нему при следующем входе видно, что вошёл другой пользователь, и его
 * данные в базе заменяются чистыми.
 */
export async function readLocalDataOwnerId(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(DATA_OWNER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function storeLocalDataOwnerId(ownerId: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(DATA_OWNER_STORAGE_KEY, ownerId);
  } catch {
    // Хранилище недоступно: владелец уточнится при следующем входе.
  }
}
