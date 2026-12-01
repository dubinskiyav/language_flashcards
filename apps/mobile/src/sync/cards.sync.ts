import { fetchSyncCards } from '@/src/api/cards';
import type { StoredCard } from '@/src/db/cards.repo';
import { listCards, replaceCardsFromServer } from '@/src/db/cards.repo';

/** Итог подготовки карточек модуля к изучению. */
export type CardsSyncOutcome =
  | { ok: true; cards: StoredCard[] }
  | { ok: false; error: unknown };

/**
 * Карточки модуля для изучения: если в локальной базе они уже есть — сеть не
 * нужна; иначе скачиваем снимок с сервера, сохраняем и читаем уже из SQLite.
 * Дальше экран работает только с локальными данными.
 */
export async function ensureCardsLoaded(moduleId: string): Promise<CardsSyncOutcome> {
  const cached = await listCards(moduleId);

  if (cached.length > 0) {
    return { ok: true, cards: cached };
  }

  try {
    const response = await fetchSyncCards(moduleId);
    await replaceCardsFromServer(moduleId, response.cards);

    return { ok: true, cards: await listCards(moduleId) };
  } catch (error) {
    return { ok: false, error };
  }
}
