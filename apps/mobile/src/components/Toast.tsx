import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

/** Сколько тост остаётся на экране после появления. */
const VISIBLE_MS = 2400;

/** Управление тостом: сообщение показывается и через время скрывается само. */
export interface ToastHandle {
  /** Показывает сообщение; повторный вызов заменяет текст и перезапускает таймер. */
  show(message: string): void;
}

interface ToastProps {
  /** Отступ от низа экрана, чтобы тост не ложился на нижнее меню. */
  bottom?: number;
}

/** Всплывающее сообщение внизу экрана — подтверждение, что действие выполнено. */
export const Toast = forwardRef<ToastHandle, ToastProps>(function Toast({ bottom = 16 }, ref) {
  const [message, setMessage] = useState<string | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (hideTimer.current !== null) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  // Уходя с экрана, не оставляем висящий таймер.
  useEffect(() => clearTimer, [clearTimer]);

  useImperativeHandle(
    ref,
    () => ({
      show(next: string) {
        clearTimer();
        setMessage(next);
        hideTimer.current = setTimeout(() => {
          hideTimer.current = null;
          setMessage(null);
        }, VISIBLE_MS);
      },
    }),
    [clearTimer],
  );

  if (message === null) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom }]}>
      <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.toast}>
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    /* Поверх содержимого экрана: глобальный тост живёт рядом с навигацией. */
    zIndex: 1000,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  toast: {
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
  },
  text: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
  },
});
