/**
 * Всплывающие сообщения поверх любого экрана. Действие может продолжаться
 * после закрытия своего экрана (например, выгрузка прогресса модуля),
 * поэтому о результате оно сообщает сюда, а `GlobalToast` в корневом макете
 * показывает текст уже на том экране, куда вернулся студент.
 */
type Listener = (message: string) => void;

const listeners = new Set<Listener>();

/** Подписка на сообщения: возвращает функцию отписки. */
export function onToastRequested(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** Показать сообщение поверх текущего экрана. */
export function showGlobalToast(message: string): void {
  for (const listener of listeners) {
    listener(message);
  }
}
