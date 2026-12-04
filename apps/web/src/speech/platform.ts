/**
 * Признак iOS/iPadOS.
 *
 * Нужен там, где WebKit ведёт себя иначе, чем Chrome на десктопе: синтез речи
 * зависает от частых `speak()` и `cancel()`, распознавание — от `continuous`
 * и сеансов подряд. iPadOS 13+ в режиме «как на компьютере» отдаёт `Macintosh`,
 * поэтому проверяем ещё и число точек касания.
 */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }

  const { userAgent, maxTouchPoints } = navigator;

  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}
