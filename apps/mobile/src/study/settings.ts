import { getFlag, setFlag } from '@/src/db/flags.repo';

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

/**
 * Ключ залипающей кнопки «Обратная сторона»: показывает ли карточка первой
 * сторону перевода. Выбор локальный для устройства и не зависит от аккаунта —
 * это режим просмотра, а не данные прогресса. Настройка своя у каждого модуля:
 * к ключу добавляется id модуля, как у остальных флагов в `app_flag`.
 */
function showBackFirstKey(moduleId: string): string {
  return `study_show_back_first:${moduleId}`;
}

/**
 * Запомненные в памяти значения кнопки: экран открывает модуль повторно и
 * показывает нужную сторону сразу, не дожидаясь чтения SQLite. Источник истины
 * остаётся в `app_flag`, кэш живёт до перезапуска приложения.
 */
const showBackFirstCache = new Map<string, boolean>();

/** Уже прочитанный выбор стороны: null — этот модуль ещё не открывали. */
export function cachedShowBackFirst(moduleId: string): boolean | null {
  return showBackFirstCache.get(moduleId) ?? null;
}

/** Залипание кнопки «Обратная сторона» переживает перезапуск приложения. */
export async function readShowBackFirst(moduleId: string): Promise<boolean> {
  const value = (await getFlag(showBackFirstKey(moduleId))) === 'true';

  showBackFirstCache.set(moduleId, value);

  return value;
}

/** Сохраняет выбор стороны: ошибки базы экран не показывает — выбор проживёт до выхода. */
export async function storeShowBackFirst(moduleId: string, value: boolean): Promise<void> {
  // Кэш обновляем до записи: если экран сразу закроют, повторное открытие
  // модуля покажет уже новый выбор.
  showBackFirstCache.set(moduleId, value);

  await setFlag(showBackFirstKey(moduleId), String(value));
}

/**
 * Режим «Письмо»: поле ввода под карточкой, введённый перевод переворачивает
 * карточку. Настройка общая для всех модулей и лежит в `app_flag` — это режим
 * тренировки на устройстве, а не данные прогресса; на сервер не уходит.
 */
const WRITING_FLAG_KEY = 'study_writing';

/**
 * Кэш в памяти: экран изучения открывается повторно и показывает поле сразу,
 * не дожидаясь чтения SQLite. Источник истины — `app_flag`.
 */
let writingEnabledCache: boolean | null = null;

/** Уже прочитанное значение режима «Письмо»: null — настройку ещё не читали. */
export function cachedWritingEnabled(): boolean | null {
  return writingEnabledCache;
}

/** Включён ли режим «Письмо»; переживает перезапуск приложения. */
export async function readWritingEnabled(): Promise<boolean> {
  const value = (await getFlag(WRITING_FLAG_KEY)) === 'true';

  writingEnabledCache = value;

  return value;
}

/** Сохраняет выбор режима «Письмо»; ошибки базы экран не показывает. */
export async function storeWritingEnabled(value: boolean): Promise<void> {
  // Кэш обновляем до записи: если экран сразу закроют, экран изучения
  // подхватит уже новый выбор.
  writingEnabledCache = value;

  await setFlag(WRITING_FLAG_KEY, String(value));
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
