/**
 * Кнопки нижнего меню на экране изучения. Таб-бар не знает, какой модуль открыт,
 * поэтому кнопки только сообщают о нажатии, а экран изучения сам решает, что
 * делать: очистить прогресс модуля или перечитать карточки с сервера.
 */
type Listener = () => void;

const progressResetListeners = new Set<Listener>();
const cardsRefreshListeners = new Set<Listener>();

/** Подписка на событие: возвращает функцию отписки. */
function subscribe(listeners: Set<Listener>, listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** Оповещение всех подписчиков события. */
function emit(listeners: Set<Listener>): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Подписка на нажатие «Очистить прогресс». */
export function onStudyProgressResetRequested(listener: Listener): () => void {
  return subscribe(progressResetListeners, listener);
}

/** Нажатие кнопки «Очистить прогресс» в нижнем меню. */
export function requestStudyProgressReset(): void {
  emit(progressResetListeners);
}

/** Подписка на нажатие «Перечитать с сервера». */
export function onStudyCardsRefreshRequested(listener: Listener): () => void {
  return subscribe(cardsRefreshListeners, listener);
}

/** Нажатие кнопки «Перечитать с сервера» в нижнем меню. */
export function requestStudyCardsRefresh(): void {
  emit(cardsRefreshListeners);
}