import { useSyncExternalStore } from 'react';

import { getFlag, setFlag } from '@/src/db/flags.repo';

/**
 * Фильтр списка модулей по названию. Значение одно на всё приложение: строка
 * в заголовке экрана и сам список подписаны на него, поэтому набранный текст
 * сразу сужает список. Введённое запоминается на устройстве (`app_flag`) и
 * переживает перезапуск приложения — как прочие флаги устройства.
 */
const MODULES_FILTER_FLAG = 'modules_filter';

/** Пауза перед записью в базу: на каждый символ писать незачем. */
const PERSIST_DELAY_MS = 300;

let filter = '';

const listeners = new Set<() => void>();

/** Отложенная запись: перезапускается на каждый новый символ. */
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): string {
  return filter;
}

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

async function persist(): Promise<void> {
  try {
    await setFlag(MODULES_FILTER_FLAG, filter);
  } catch {
    // Хранилище недоступно: фильтр проживёт до перезапуска приложения.
  }
}

function schedulePersist(): void {
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
  }

  persistTimer = setTimeout(() => {
    persistTimer = null;
    void persist();
  }, PERSIST_DELAY_MS);
}

/** Набранный текст фильтра; пустая строка — список не фильтруется. */
export function setModulesFilter(value: string): void {
  if (filter === value) {
    return;
  }

  filter = value;
  emit();
  schedulePersist();
}

/**
 * Прошлый фильтр подтягивается один раз за запуск приложения: `null` — этот
 * запуск флаг ещё не читали. Заодно значение для `useSyncExternalStore`.
 */
let loadPromise: Promise<void> | null = null;

export function loadModulesFilter(): Promise<void> {
  loadPromise ??= (async () => {
    try {
      const stored = await getFlag(MODULES_FILTER_FLAG);

      if (stored !== null && stored !== filter) {
        filter = stored;
        emit();
      }
    } catch {
      // База недоступна: остаётся пустой фильтр, список показывается целиком.
    }
  })();

  return loadPromise;
}

/** Текущий фильтр с подпиской: изменение перерисовывает экран. */
export function useModulesFilter(): string {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Список модулей по названию: регистр и пробелы по краям не важны.
 * Пустой фильтр возвращает список как есть.
 */
export function filterModulesByTitle<T extends { title: string }>(
  modules: readonly T[],
  filterValue: string,
): readonly T[] {
  const query = filterValue.trim().toLowerCase();

  if (query.length === 0) {
    return modules;
  }

  return modules.filter((module) => module.title.toLowerCase().includes(query));
}
