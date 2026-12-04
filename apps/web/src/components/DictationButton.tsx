import { useRef, useSyncExternalStore } from 'react';

import { useI18n } from '../i18n/I18nContext';
import { getDictationSnapshot, subscribeDictation, toggleDictation } from '../speech/dictation';

interface DictationButtonProps {
  /** Ключ поля на странице: по нему видно, какое поле слушаем. */
  dictationKey: string;
  /** Язык речи (ISO 639-1). */
  languageCode: string;
  /** Распознанный текст: вызывающий код вставляет его в поле. */
  onText: (text: string) => void;
  /** Дополнительные классы: место задаёт размер и позицию. */
  className?: string;
  disabled?: boolean;
}

/**
 * Кнопка «Надиктовать»: слушает микрофон и отдаёт текст в поле. Повторное
 * нажатие выключает микрофон. Если браузер не умеет распознавать речь
 * (например, Firefox), кнопки нет.
 */
export function DictationButton({
  dictationKey,
  languageCode,
  onText,
  className,
  disabled = false,
}: DictationButtonProps) {
  const { t } = useI18n();
  const dictation = useSyncExternalStore(subscribeDictation, getDictationSnapshot);
  /**
   * Обработчик держим в ref: распознавание живёт дольше одного рендера, а
   * вставлять текст нужно в актуальное значение поля, а не в то, что было
   * на момент нажатия.
   */
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  if (!dictation.supported) {
    return null;
  }

  const listening = dictation.activeKey === dictationKey;
  const failed = dictation.errorKey === dictationKey;
  const label = failed
    ? t('dictation.error')
    : listening
      ? t('dictation.stop')
      : t('dictation.start');
  const classes = [
    'dictation-button',
    className ?? '',
    listening ? 'is-listening' : '',
    failed ? 'is-failed' : '',
  ]
    .filter((name) => name !== '')
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={() =>
        toggleDictation(dictationKey, languageCode, (text) => onTextRef.current(text))
      }
      disabled={disabled}
      aria-label={label}
      aria-pressed={listening}
      title={label}
    >
      <MicrophoneIcon />
    </button>
  );
}

function MicrophoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4.2a2.9 2.9 0 0 1 2.9 2.9v4.4a2.9 2.9 0 0 1-5.8 0V7.1A2.9 2.9 0 0 1 12 4.2Z" />
      <path d="M6.6 11.6a5.4 5.4 0 0 0 10.8 0" />
      <path d="M12 17.1v2.7" />
    </svg>
  );
}
