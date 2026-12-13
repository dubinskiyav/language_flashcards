import type { UiLocale } from '@/src/i18n/translations';

/**
 * Короткие названия месяцев. Для `ru` — 3-буквенные формы в родительном
 * падеже, как в вебе («23 дек»); для `en` — обычные сокращения («23 Dec»).
 */
const MONTHS_SHORT: Record<UiLocale, readonly string[]> = {
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** Относительные подписи для «вчера» и «позавчера». */
const RELATIVE: Record<UiLocale, { yesterday: string; dayBefore: string }> = {
  ru: { yesterday: 'вчера', dayBefore: 'позавчера' },
  en: { yesterday: 'yesterday', dayBefore: 'day before yesterday' },
};

/** Начало суток (локальное) — для сравнения по календарным дням. */
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * `candidate` строго новее `current`? Сравниваем ISO-даты сервера и устройства.
 * `null` или некорректная текущая дата — кандидат считается новее; `null` или
 * некорректный кандидат — новее не считается.
 */
export function isIsoDateNewer(candidate: string | null, current: string | null): boolean {
  if (candidate === null) {
    return false;
  }

  const candidateTime = Date.parse(candidate);

  if (Number.isNaN(candidateTime)) {
    return false;
  }

  if (current === null) {
    return true;
  }

  const currentTime = Date.parse(current);

  return Number.isNaN(currentTime) || candidateTime > currentTime;
}

/**
 * Компактная дата-время обучения в часовом поясе устройства (прогресс
 * хранится в UTC):
 *
 * - сегодня       → «11:21»
 * - вчера         → «вчера 11:21» / «yesterday 11:21»
 * - позавчера     → «позавчера 11:21» / «day before yesterday 11:21»
 * - иначе, тот же год, что и сейчас → «23 дек 11:21»
 * - иначе, другой год               → «23 дек 2026 11:21»
 */
export function formatCompactDateTime(iso: string, locale: UiLocale): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const time = `${hours}:${minutes}`;

  const dayDiff = Math.round(
    (startOfDay(new Date()).getTime() - startOfDay(date).getTime()) / 86_400_000,
  );

  if (dayDiff === 0) {
    return time;
  }

  if (dayDiff === 1) {
    return `${RELATIVE[locale].yesterday} ${time}`;
  }

  if (dayDiff === 2) {
    return `${RELATIVE[locale].dayBefore} ${time}`;
  }

  const day = String(date.getDate());
  const month = MONTHS_SHORT[locale][date.getMonth()];
  const year = date.getFullYear();

  if (year === new Date().getFullYear()) {
    return `${day} ${month} ${time}`;
  }

  return `${day} ${month} ${year} ${time}`;
}
