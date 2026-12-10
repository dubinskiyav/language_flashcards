import { useEffect, useRef } from 'react';

import { Toast } from '@/src/components/Toast';
import type { ToastHandle } from '@/src/components/Toast';
import { onToastRequested } from '@/src/toast/toastEvents';

/**
 * Отступ от низа экрана: глобальный тост должен оказаться над нижним меню
 * вкладок (высота кнопок плюс отступ безопасной зоны).
 */
const BOTTOM_OFFSET = 96;

/**
 * Тост поверх любого экрана. Живёт в корневом макете и слушает `toastEvents`,
 * поэтому сообщение о фоновом действии видно и после перехода на другой экран.
 */
export function GlobalToast() {
  const toastRef = useRef<ToastHandle>(null);

  useEffect(() => onToastRequested((message) => toastRef.current?.show(message)), []);

  return <Toast ref={toastRef} bottom={BOTTOM_OFFSET} />;
}
