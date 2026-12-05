import { fetchSyncCards } from '@/src/api/cards';
import type { Card } from '@/src/api/types';
import type { StoredCard } from '@/src/db/cards.repo';
import { listCards, replaceCardsFromServer } from '@/src/db/cards.repo';
import { getFlag, setFlag } from '@/src/db/flags.repo';
import { resetCardsProgress } from '@/src/db/progress.repo';

/** Итог подготовки карточек модуля к изучению. */
export type CardsSyncOutcome =
  | { ok: true; cards: StoredCard[] }
  | { ok: false; error: unknown };

/**
 * Ключ флага «снимок этого модуля уже переснят в формате с `fileId`».
 *
 * Клиент, который жил до поддержки изображений, хранил карточки без `fileId`,
 * и такой снимок иначе не обновился бы никогда: экран берёт карточки из SQLite
 * и в сеть за ними больше не ходит.
 */
function cardFileIdsFlag(moduleId: string): string {
  return `card_file_ids:${moduleId}`;
}

/** Помечает снимок модуля как содержащий `fileId`. */
async function markCardFileIds(moduleId: string): Promise<void> {
  await setFlag(cardFileIdsFlag(moduleId), '1');
}

/**
 * Карточки модуля для изучения: если в локальной базе они уже есть — сеть не
 * нужна; иначе скачиваем снимок с сервера, сохраняем и читаем уже из SQLite.
 * Дальше экран работает только с локальными данными.
 *
 * Исключение — снимок, скачанный до поддержки изображений (флага нет): он не
 * знает про `fileId`, поэтому один раз перечитывается, и прогресс при этом не
 * сбрасывается.
 */
export async function ensureCardsLoaded(moduleId: string): Promise<CardsSyncOutcome> {
  const cached = await listCards(moduleId);
  const marked = (await getFlag(cardFileIdsFlag(moduleId))) !== null;

  if (__DEV__) {
    console.log(
      '[cards] модуль',
      moduleId,
      'в кэше:',
      cached.length,
      'с картинкой:',
      cached.filter((card) => card.fileId !== null).length,
      'переснят:',
      marked,
    );
  }

  if (cached.length > 0 && marked) {
    return { ok: true, cards: cached };
  }

  try {
    const response = await fetchSyncCards(moduleId);
    await replaceCardsFromServer(moduleId, response.cards);
    await markCardFileIds(moduleId);

    const cards = await listCards(moduleId);

    if (__DEV__) {
      console.log(
        '[cards] снимок обновлён, карточек:',
        cards.length,
        'с картинкой:',
        cards.filter((card) => card.fileId !== null).length,
      );
    }

    return { ok: true, cards };
  } catch (error) {
    // Старый снимок всё равно годится для изучения — просто без картинок.
    // Метаданные переснимем при следующем открытии модуля.
    if (cached.length > 0) {
      return { ok: true, cards: cached };
    }

    return { ok: false, error };
  }
}

/**
 * Скачивает снимок карточек модуля с сервера и сохраняет его локально, даже
 * если модуль ещё не открывали. Нужна полной загрузке данных на устройство из
 * настроек. Прогресс изучения не затрагивается.
 */
export async function downloadCardsFromServer(moduleId: string): Promise<CardsSyncOutcome> {
  try {
    const response = await fetchSyncCards(moduleId);
    await replaceCardsFromServer(moduleId, response.cards);
    await markCardFileIds(moduleId);

    return { ok: true, cards: await listCards(moduleId) };
  } catch (error) {
    return { ok: false, error };
  }
}

/** Итог перечитывания карточек: обновлённый снимок и сколько карточек вернулось в работу. */
export type CardsRefreshOutcome =
  | { ok: true; cards: StoredCard[]; refreshedCount: number }
  | { ok: false; error: unknown };

/** Карточка изменилась на сервере: другой текст, другое место в модуле или другая картинка. */
function isCardChanged(local: StoredCard | undefined, server: Card): boolean {
  if (local === undefined) {
    return true;
  }

  return (
    local.termSource !== server.termSource ||
    local.termTarget !== server.termTarget ||
    local.position !== server.position ||
    local.fileId !== server.fileId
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
    await markCardFileIds(moduleId);
    await resetCardsProgress(moduleId, refreshedIds);

    return { ok: true, cards: await listCards(moduleId), refreshedCount: refreshedIds.length };
  } catch (error) {
    return { ok: false, error };
  }
}
