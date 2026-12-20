/**
 * Сравнение введённого ответа с обратной стороной карточки (режим «Письмо»).
 *
 * Регистр, лишние пробелы и «ё» не считаются ошибкой: студент пишет перевод
 * руками, и требовать точного совпадения символов было бы слишком строго.
 * Логика та же, что в вебе (`apps/web/src/study/answer.ts`).
 */
export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFC')
    .toLocaleLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Совпадает ли введённый текст с ожидаемым ответом (пустой ввод — нет). */
export function isAnswerMatch(typed: string, expected: string): boolean {
  const normalizedTyped = normalizeAnswer(typed);

  return normalizedTyped.length > 0 && normalizedTyped === normalizeAnswer(expected);
}
