/**
 * Кнопки нижнего меню на экране изучения. Таб-бар не знает, какой модуль открыт,
 * поэтому кнопки только сообщают о нажатии, а экран изучения сам решает, что
 * делать: очистить прогресс модуля, перечитать карточки с сервера, отправить
 * прогресс или переключить сторону карточки.
 */
type Listener = () => void;

const progressResetListeners = new Set<Listener>();
const cardsRefreshListeners = new Set<Listener>();
const progressSendListeners = new Set<Listener>();
const showBackFirstToggleListeners = new Set<Listener>();
/** Идёт перечитывание карточек: кнопка в нижнем меню показывает это состояние. */
const cardsRefreshingListeners = new Set<Listener>();
let cardsRefreshing = false;
/**
 * Залипла ли кнопка «Обратная сторона» для открытого модуля. Значение знает
 * экран изучения (оно лежит в SQLite), сюда он его только публикует — так
 * нижнее меню рисует кнопку в нажатом состоянии. `null` — экран ещё не сказал
 * ничего про этот модуль: кнопку показываем отжатой, чтобы не мигать плашкой
 * прошлого модуля.
 */
const showBackFirstListeners = new Set<Listener>();
let showBackFirst: boolean | null = null;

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

/** Подписка на нажатие «Отправить прогресс». */
export function onStudyProgressSendRequested(listener: Listener): () => void {
  return subscribe(progressSendListeners, listener);
}

/** Нажатие кнопки «Отправить прогресс» в нижнем меню. */
export function requestStudyProgressSend(): void {
  emit(progressSendListeners);
}

/** Подписка на нажатие «Обратная сторона». */
export function onStudyShowBackFirstToggleRequested(listener: Listener): () => void {
  return subscribe(showBackFirstToggleListeners, listener);
}

/** Нажатие кнопки «Обратная сторона» в нижнем меню. */
export function requestStudyShowBackFirstToggle(): void {
  emit(showBackFirstToggleListeners);
}

/**
 * Залипла ли «Обратная сторона» прямо сейчас. Снимок для `useSyncExternalStore`
 * в нижнем меню: кнопка показывает нажатое состояние открытого модуля, `null` —
 * состояние ещё неизвестно (рисуем кнопку отжатой).
 */
export function isStudyShowBackFirst(): boolean | null {
  return showBackFirst;
}

/** Подписка на изменение нажатого состояния «Обратной стороны». */
export function onStudyShowBackFirstChange(listener: Listener): () => void {
  return subscribe(showBackFirstListeners, listener);
}

/** Экран изучения сообщает нижнему меню, залипла ли «Обратная сторона». */
export function setStudyShowBackFirst(value: boolean | null): void {
  if (showBackFirst === value) {
    return;
  }

  showBackFirst = value;
  emit(showBackFirstListeners);
}

/**
 * Экран изучения закрылся (или открыл другой модуль): нажатость прошлого модуля
 * больше не показываем, иначе кнопка следующего модуля сначала выглядела бы
 * нажатой и «отжималась» после чтения флага из SQLite.
 */
export function resetStudyShowBackFirst(): void {
  setStudyShowBackFirst(null);
}
