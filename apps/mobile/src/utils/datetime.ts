/** Короткие названия месяцев в родительном падеже: «03 дек 2026». */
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

/**
 * «21:30 03 дек 2026» — время, затем день, короткий месяц и год.
 * Время локальное для устройства: прогресс сохраняется в UTC, а показываем
 * его в часовом поясе пользователя.
 */
export function formatCompactDateTime(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT[date.getMonth()];
  const year = date.getFullYear();

  return `${hours}:${minutes} ${day} ${month} ${year}`;
}
