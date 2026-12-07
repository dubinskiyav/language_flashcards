import { Alert, Platform } from 'react-native';

import { translate } from '@/src/i18n/currentLocale';

/** Параметры подтверждения действия. */
interface ConfirmOptions {
  title: string;
  message: string;
  /** Текст кнопки согласия: «Скачать», «Удалить». */
  confirmText: string;
  /** Опасное действие: на iOS кнопка согласия красная. */
  destructive?: boolean;
  onConfirm: () => void;
}

/**
 * Спрашивает подтверждение перед действием: на телефоне — системный диалог
 * `Alert` с кнопками «Отмена» и согласием.
 *
 * В вебе `Alert.alert` показывает только текст: react-native-web не умеет
 * кнопки в диалоге, поэтому там используется `window.confirm`.
 */
export function confirmAction(options: ConfirmOptions): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${options.title}\n\n${options.message}`)) {
      options.onConfirm();
    }

    return;
  }

  Alert.alert(options.title, options.message, [
    { text: translate('common.cancel'), style: 'cancel' },
    {
      text: options.confirmText,
      style: options.destructive === true ? 'destructive' : 'default',
      onPress: options.onConfirm,
    },
  ]);
}
