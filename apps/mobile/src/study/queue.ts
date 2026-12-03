import type { StoredCard } from '@/src/db/cards.repo';

import type { StudyOrder } from './settings';

/** Перемешивание Фишера — Йетса: исходный массив не меняется. */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];

  for (let index = result.length - 1; index > 0; index -= 1) {
    const random = Math.floor(Math.random() * (index + 1));
    const buffer = result[index]!;
    result[index] = result[random]!;
    result[random] = buffer;
  }

  return result;
}

/**
 * Круг карточек: только те, по которым в этом круге ещё нет ответа.
 * Выученные и отложенные («Не изучено») уже отвечены, поэтому в текущую
 * очередь не возвращаются. Отложенные карточки попадут в следующий круг,
 * когда текущий закончится.
 *
 * `startCardId` — карточка, которую студент видел последней: она ставится
 * первой, чтобы повторный вход продолжал с того же места.
 */
export function buildRound(
  cards: readonly StoredCard[],
  learnedIds: ReadonlySet<string>,
  unlearnedIds: ReadonlySet<string>,
  order: StudyOrder,
  startCardId: string | null,
): StoredCard[] {
  const pending = cards.filter(
    (card) => !learnedIds.has(card.id) && !unlearnedIds.has(card.id),
  );

  const ordered =
    order === 'sequential'
      ? [...pending].sort((left, right) => left.position - right.position)
      : shuffle(pending);

  if (startCardId === null) {
    return ordered;
  }

  const startIndex = ordered.findIndex((card) => card.id === startCardId);

  if (startIndex <= 0) {
    return ordered;
  }

  return [
    ordered[startIndex]!,
    ...ordered.slice(0, startIndex),
    ...ordered.slice(startIndex + 1),
  ];
}
