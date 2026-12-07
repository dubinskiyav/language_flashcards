/**
 * Ключи TanStack Query. Один и тот же набор используется для запросов и
 * инвалидации, чтобы обновления после мутаций не расходились по страницам.
 */
export const languageKeys = {
  all: ['languages'] as const,
  list: () => [...languageKeys.all, 'list'] as const,
};

export const moduleKeys = {
  all: ['modules'] as const,
  list: () => [...moduleKeys.all, 'list'] as const,
  library: () => [...moduleKeys.all, 'library'] as const,
  detail: (moduleId: string) => [...moduleKeys.all, 'detail', moduleId] as const,
  cards: (moduleId: string) => [...moduleKeys.detail(moduleId), 'cards'] as const,
  progress: (moduleId: string) => [...moduleKeys.detail(moduleId), 'progress'] as const,
};

/**
 * Байты изображений карточек. Ключ — `fileId`: содержимое файла неизменяемо,
 * поэтому повторная загрузка всегда даёт новый ключ и старый кэш не мешает.
 */
export const fileKeys = {
  all: ['files'] as const,
  content: (fileId: string) => [...fileKeys.all, 'content', fileId] as const,
};
