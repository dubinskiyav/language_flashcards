import { useEffect, useRef } from 'react';

import { useI18n } from '../i18n/I18nContext';

interface ToastProps {
  message: string;
  /** Сколько держать на экране, мс; `0` — до закрытия пользователем. */
  durationMs?: number;
  onDismiss: () => void;
}

/**
 * Всплывающее уведомление поверх страницы.
 *
 * Нужно там, где текст ошибки в потоке страницы легко пропустить: на телефоне
 * форма уезжает вверх, и сообщение под кнопками остаётся вне экрана.
 */
export function Toast({ message, durationMs = 6_000, onDismiss }: ToastProps) {
  const { t } = useI18n();
  /** Свежий обработчик без перезапуска таймера на каждый рендер родителя. */
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (durationMs <= 0) {
      return;
    }

    const timer = window.setTimeout(() => dismissRef.current(), durationMs);

    return () => window.clearTimeout(timer);
  }, [durationMs, message]);

  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{message}</span>
      <button
        type="button"
        className="toast-close"
        onClick={onDismiss}
        aria-label={t('toast.dismiss')}
        title={t('toast.dismiss')}
      >
        ×
      </button>
    </div>
  );
}
