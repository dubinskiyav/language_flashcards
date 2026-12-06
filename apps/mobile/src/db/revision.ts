import { useSyncExternalStore } from 'react';

/**
 * Версия локальных данных: растёт, когда данные на устройстве меняются целиком —
 * их стёрли в настройках или скачали заново.
 *
 * Экраны подписаны на неё, поэтому список модулей и открытый модуль перечитывают
 * SQLite сами: без pull-to-refresh и без повторного «Перечитать с сервера».
 * Отдельного события «что именно изменилось» нет намеренно — изменения редкие
 * и всегда затрагивают всё сразу.
 */
let revision = 0;

const listeners = new Set<() => void>();

/** Сообщает подписанным экранам, что локальные данные изменились. */
export function bumpLocalDataRevision(): void {
  revision += 1;

  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): number {
  return revision;
}

/** Текущая версия локальных данных; её изменение — повод перечитать SQLite. */
export function useLocalDataRevision(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
