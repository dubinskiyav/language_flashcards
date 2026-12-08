/**
 * Кнопки нижнего меню на экране изучения. Таб-бар не знает, какой модуль открыт,
 * поэтому кнопки только сообщают о нажатии, а экран изучения сам решает, что
 * делать: очистить прогресс модуля или перечитать карточки с сервера.
 */
type Listener = () => void;

const progressResetListeners = new Set<Listener>();
const cardsRefreshListeners = new Set<Listener>();
/** Идёт перечитывание карточек: кнопка в нижнем меню показывает это состояние. */
const cardsRefreshingListeners = new Set<Listener>();
let cardsRefreshing = false;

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

/**
 * Идёт ли перечитывание карточек прямо сейчас. Снимок для `useSyncExternalStore`
 * в нижнем меню: пока запрос в пути (при выключенной базе — до таймаута в 15 с),
 * кнопка показывает «Перечитываем…», так что нажатие видно даже без тоста.
 */
export function isStudyCardsRefreshing(): boolean {
  return cardsRefreshing;
}

/** Подписка на изменение состояния перечитывания. */
export function onStudyCardsRefreshingChange(listener: Listener): () => void {
  return subscribe(cardsRefreshingListeners, listener);
}

/** Экран изучения сообщает нижнему меню, идёт ли перечитывание карточек. */
export function setStudyCardsRefreshing(refreshing: boolean): void {
  if (cardsRefreshing === refreshing) {
    return;
  }

  cardsRefreshing = refreshing;
  emit(cardsRefreshingListeners);
}