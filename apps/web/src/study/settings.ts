/**
 * Настройки изучения. Как и в мобильном приложении, пока это константы:
 * экран настроек появится позже и будет читать те же значения.
 */

/** Какая сторона карточки показывается первой. */
export type StudySide = 'source' | 'target';

/** Порядок показа карточек в круге. */
export type StudyOrder = 'sequential' | 'shuffled';

export interface StudySettings {
  side: StudySide;
  order: StudyOrder;
}

export const DEFAULT_STUDY_SETTINGS: StudySettings = {
  // Исходная сторона карточки — по умолчанию.
  side: 'source',
  // Перемешанный порядок — по умолчанию.
  order: 'shuffled',
};

/**
 * Ключ залипающей кнопки «Обратная сторона»: показывает ли карточка первой
 * сторону перевода. Выбор локальный для браузера и не зависит от аккаунта —
 * это режим просмотра, а не данные прогресса. Настройка своя у каждого модуля:
 * к ключу добавляется id модуля.
 */
const SHOW_BACK_FIRST_STORAGE_PREFIX = 'languageFlashcards.study.showBackFirst';

/** Ключ настройки конкретного модуля в `localStorage`. */
function showBackFirstKey(moduleId: string): string {
  return `${SHOW_BACK_FIRST_STORAGE_PREFIX}.${moduleId}`;
}

/** Залипание кнопки «Обратная сторона» переживает перезагрузку страницы. */
export function readShowBackFirst(moduleId: string): boolean {
  try {
    return window.localStorage.getItem(showBackFirstKey(moduleId)) === 'true';
  } catch {
    // Приватный режим или запрет storage: кнопка просто не запоминается.
    return false;
  }
}

export function storeShowBackFirst(moduleId: string, value: boolean): void {
  try {
    window.localStorage.setItem(showBackFirstKey(moduleId), String(value));
  } catch {
    // Приватный режим: выбор проживёт до перезагрузки.
  }
}

/**
 * Режим «Письмо»: поле ввода под карточкой, введённый перевод переворачивает
 * карточку. Настройка общая для всех модулей и живёт в браузере: это режим
 * тренировки, а не данные прогресса.
 */
const WRITING_STORAGE_KEY = 'languageFlashcards.study.writing';

/** Включён ли режим «Письмо»; переживает перезагрузку страницы. */
export function readWritingEnabled(): boolean {
  try {
    return window.localStorage.getItem(WRITING_STORAGE_KEY) === 'true';
  } catch {
    // Приватный режим или запрет storage: режим просто не запоминается.
    return false;
  }
}

export function storeWritingEnabled(value: boolean): void {
  try {
    window.localStorage.setItem(WRITING_STORAGE_KEY, String(value));
  } catch {
    // Приватный режим: выбор проживёт до перезагрузки.
  }
}

/**
 * Какая сторона карточки показывается первой с учётом залипшей кнопки:
 * нажатая «Обратная сторона» меняет сторону из настроек на противоположную.
 */
export function resolveStudySide(showBackFirst: boolean): StudySide {
  if (!showBackFirst) {
    return DEFAULT_STUDY_SETTINGS.side;
  }

  return DEFAULT_STUDY_SETTINGS.side === 'source' ? 'target' : 'source';
}
