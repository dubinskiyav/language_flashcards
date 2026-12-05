import type { Module } from '@/src/api/types';
import { listModules } from '@/src/db/modules.repo';

import { downloadCardsFromServer } from './cards.sync';
import { syncModulesFromServer } from './modules.sync';

/** Итог полной загрузки: сколько модулей и карточек теперь лежит на устройстве. */
export type FullDownloadOutcome =
  | { ok: true; modules: number; cards: number }
  | { ok: false; error: unknown };

/**
 * Полная загрузка данных на устройство для офлайн-работы: список модулей, а
 * затем карточки каждого модуля. Шаги идут последовательно — сначала модули,
 * потом их карточки: сервер отдаёт карточки по идентификаторам модулей, и без
 * свежего списка часть модулей просто не попала бы в загрузку.
 *
 * На первой ошибке загрузка прекращается: сообщение об ошибке важнее, чем
 * частично скачанный набор, который выглядит как полный.
 */
export async function downloadAllModulesAndCards(): Promise<FullDownloadOutcome> {
  const modulesOutcome = await syncModulesFromServer();

  if (!modulesOutcome.ok) {
    return { ok: false, error: modulesOutcome.error };
  }

  let modules: Module[];

  try {
    modules = await listModules();
  } catch (error) {
    return { ok: false, error };
  }

  let cards = 0;

  for (const module of modules) {
    const cardsOutcome = await downloadCardsFromServer(module.id);

    if (!cardsOutcome.ok) {
      return { ok: false, error: cardsOutcome.error };
    }

    cards += cardsOutcome.cards.length;
  }

  return { ok: true, modules: modules.length, cards };
}
