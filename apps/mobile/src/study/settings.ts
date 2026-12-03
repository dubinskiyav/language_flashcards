/**
 * Настройки изучения. Пока это константы: экран настроек появится позже и будет
 * читать и писать эти же значения — хранение остаётся на устройстве.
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
  // Исходная сторона карточки — по умолчанию; сторону перевода включит настройка.
  side: 'source',
  // Перемешанный порядок — по умолчанию; «по порядку» включит настройка.
  order: 'shuffled',
};
