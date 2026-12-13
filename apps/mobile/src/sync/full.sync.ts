import { fetchModules } from '@/src/api/modules';
import type { Module } from '@/src/api/types';
import { replaceModulesFromServer } from '@/src/db/modules.repo';
import { bumpLocalDataRevision } from '@/src/db/revision';
import { createProgressPacer } from '@/src/utils/progress';

import { downloadCardsFromServer } from './cards.sync';
import { syncServerProgress } from './progress.sync';

/** Сколько делений у полоски прогресса полной загрузки. */
export const DOWNLOAD_PROGRESS_STEPS = 10;

/**
 * Первые два деления заполняются сразу: получили список модулей и сохранили его.
 * Остальные восемь растянуты на карточки модулей.
 */
const DOWNLOAD_FREE_STEPS = 2;

/** Быстрее трёх секунд прогресс не идёт, даже если сервер ответил мгновенно. */
const DOWNLOAD_MIN_DURATION_MS = 3000;

/** Итог полной загрузки: сколько модулей и карточек теперь лежит на устройстве. */
export type FullDownloadOutcome =
  | { ok: true; modules: number; cards: number }
  | { ok: false; error: unknown };

/** Параметры полной загрузки. */
export interface FullDownloadOptions {
  /** Заполненные деления прогресса: 1 — модули получены, 10 — всё скачано. */
  onProgress?: (filled: number) => void;
  /** Минимальная длительность полоски прогресса, мс. */
  minDurationMs?: number;
}

/**
 * Полная загрузка данных на устройство для офлайн-работы: сначала список модулей
 * (он же даёт их количество), затем карточки каждого модуля.
 *
 * Порядок важен: карточки на сервере запрашиваются по идентификаторам модулей,
 * поэтому без свежего списка часть модулей просто не попала бы в загрузку.
 * На первой ошибке загрузка прекращается: сообщение об ошибке важнее, чем
 * частично скачанный набор, который выглядит как полный.
 *
 * Прогресс сообщается номерами делений (0…10), а не процентами: экран рисует
 * полоску из десяти делений. Число делений не зависит от количества модулей —
 * так полоска не «прыгает» на больших и маленьких наборах.
 */
export async function downloadAllModulesAndCards(
  options: FullDownloadOptions = {},
): Promise<FullDownloadOutcome> {
  const pace = createProgressPacer({
    totalSteps: DOWNLOAD_PROGRESS_STEPS,
    minDurationMs: options.minDurationMs ?? DOWNLOAD_MIN_DURATION_MS,
    freeSteps: DOWNLOAD_FREE_STEPS,
  });
  let reported = 0;

  /** Сообщает о заполнении деления: пейсер держит темп, повторные шаги гасятся. */
  const report = async (filled: number): Promise<void> => {
    const target = Math.min(Math.max(filled, 0), DOWNLOAD_PROGRESS_STEPS);

    if (target <= reported) {
      return;
    }

    reported = target;
    await pace(target);
    options.onProgress?.(target);
  };

  let modules: Module[];

  try {
    modules = await fetchModules();
  } catch (error) {
    return { ok: false, error };
  }

  // Количество модулей с сервера получено — первое деление.
  await report(1);

  try {
    await replaceModulesFromServer(modules);
  } catch (error) {
    return { ok: false, error };
  }

  // Список модулей сохранён в SQLite — второе деление.
  await report(2);

  if (modules.length === 0) {
    await report(DOWNLOAD_PROGRESS_STEPS);
    bumpLocalDataRevision();

    return { ok: true, modules: 0, cards: 0 };
  }

  const pacedSteps = DOWNLOAD_PROGRESS_STEPS - DOWNLOAD_FREE_STEPS;
  let cards = 0;

  for (const [index, module] of modules.entries()) {
    const cardsOutcome = await downloadCardsFromServer(module.id);

    if (!cardsOutcome.ok) {
      return { ok: false, error: cardsOutcome.error };
    }

    cards += cardsOutcome.cards.length;
    await report(DOWNLOAD_FREE_STEPS + Math.round((pacedSteps * (index + 1)) / modules.length));
  }

  // Данные на устройстве заменены целиком: экраны перечитывают SQLite сами.
  bumpLocalDataRevision();

  // Карточки уже скачаны, поэтому остаётся только применить серверный прогресс,
  // который новее локального. Делаем это в фоне и без сообщений.
  void syncServerProgress(modules, { cardsAlreadyDownloaded: true });

  return { ok: true, modules: modules.length, cards };
}
