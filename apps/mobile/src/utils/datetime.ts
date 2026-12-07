/** Короткие названия месяцев в родительном падеже: «23 дек». */
const MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
] as const;

/** Начало суток (локальное) — для сравнения по календарным дням. */
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Компактная дата-время обучения в часовом поясе устройства (прогресс
 * хранится в UTC):
 *
 * - сегодня       → «11:21»
 * - вчера         → «вчера 11:21»
 * - позавчера     → «позавчера 11:21»
 * - иначе, тот же год, что и сейчас → «23 дек 11:21»
 * - иначе, другой год               → «23 дек 2026 11:21»
 */
export function formatCompactDateTime(iso: string): string {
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
    return `вчера ${time}`;
  }

  if (dayDiff === 2) {
    return `позавчера ${time}`;
  }

  const day = String(date.getDate());
  const month = MONTHS_SHORT[date.getMonth()];
  const year = date.getFullYear();

  if (year === new Date().getFullYear()) {
    return `${day} ${month} ${time}`;
  }

  return `${day} ${month} ${year} ${time}`;
}
