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
 * это режим просмотра, а не данные прогресса.
 */
const SHOW_BACK_FIRST_STORAGE_KEY = 'languageFlashcards.study.showBackFirst';

/** Залипание кнопки «Обратная сторона» переживает перезагрузку страницы. */
export function readShowBackFirst(): boolean {
  try {
    return window.localStorage.getItem(SHOW_BACK_FIRST_STORAGE_KEY) === 'true';
  } catch {
    // Приватный режим или запрет storage: кнопка просто не запоминается.
    return false;
  }
}

export function storeShowBackFirst(value: boolean): void {
  try {
    window.localStorage.setItem(SHOW_BACK_FIRST_STORAGE_KEY, String(value));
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
