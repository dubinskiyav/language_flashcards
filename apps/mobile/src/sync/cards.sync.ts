import { fetchSyncCards } from '@/src/api/cards';
import type { Card } from '@/src/api/types';
import type { StoredCard } from '@/src/db/cards.repo';
import { listCards, replaceCardsFromServer } from '@/src/db/cards.repo';
import { resetCardsProgress } from '@/src/db/progress.repo';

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

/** Итог перечитывания карточек: обновлённый снимок и сколько карточек вернулось в работу. */
export type CardsRefreshOutcome =
  | { ok: true; cards: StoredCard[]; refreshedCount: number }
  | { ok: false; error: unknown };

/** Карточка изменилась на сервере: другой текст или другое место в модуле. */
function isCardChanged(local: StoredCard | undefined, server: Card): boolean {
  if (local === undefined) {
    return true;
  }

  return (
    local.termSource !== server.termSource ||
    local.termTarget !== server.termTarget ||
    local.position !== server.position
  );
}

/**
 * Перечитывает карточки модуля с сервера. Новые и изменённые карточки
 * возвращаются в «Осталось» (их прогресс сбрасывается), остальные карточки
 * и их прогресс не трогаются.
 */
export async function refreshCardsFromServer(moduleId: string): Promise<CardsRefreshOutcome> {
  let response: Awaited<ReturnType<typeof fetchSyncCards>>;

  try {
    response = await fetchSyncCards(moduleId);
  } catch (error) {
    return { ok: false, error };
  }

  try {
    const cached = await listCards(moduleId);
    const cachedById = new Map(cached.map((card) => [card.id, card]));
    const refreshedIds = response.cards
      .filter((card) => isCardChanged(cachedById.get(card.id), card))
      .map((card) => card.id);

    await replaceCardsFromServer(moduleId, response.cards);
    await resetCardsProgress(moduleId, refreshedIds);

    return { ok: true, cards: await listCards(moduleId), refreshedCount: refreshedIds.length };
  } catch (error) {
    return { ok: false, error };
  }
}
