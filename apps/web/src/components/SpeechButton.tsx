import { useSyncExternalStore } from 'react';

import { useI18n } from '../i18n/I18nContext';
import { getSpeechSnapshot, subscribeSpeech, toggleSpeech } from '../speech/speech';

interface SpeechButtonProps {
  /** Ключ кнопки на странице: по нему видно, какой текст звучит. */
  speechKey: string;
  /** Текст, который читают. */
  text: string;
  /** Язык текста (ISO 639-1). */
  languageCode: string;
  /** Дополнительные классы: место задаёт размер и позицию. */
  className?: string;
  disabled?: boolean;
}

/**
 * Кнопка «Прослушать»: читает текст голосом браузера, повторное нажатие
 * останавливает озвучку. Если браузер не умеет синтез речи, кнопки нет.
 */
export function SpeechButton({
  speechKey,
  text,
  languageCode,
  className,
  disabled = false,
}: SpeechButtonProps) {
  const { t } = useI18n();
  const speech = useSyncExternalStore(subscribeSpeech, getSpeechSnapshot);

  if (!speech.supported || text.trim() === '') {
    return null;
  }

  const speaking = speech.activeKey === speechKey;
  const failed = speech.errorKey === speechKey;
  const label = speaking ? t('speech.stop') : t('speech.listen');
  const classes = [
    'speech-button',
    className ?? '',
    speaking ? 'is-speaking' : '',
    failed ? 'is-failed' : '',
  ]
    .filter((name) => name !== '')
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={() => toggleSpeech(speechKey, text, languageCode)}
      disabled={disabled}
      aria-label={failed ? t('speech.error') : label}
      aria-pressed={speaking}
      title={failed ? t('speech.error') : label}
    >
      <SpeakerIcon speaking={speaking} />
    </button>
  );
}

function SpeakerIcon({ speaking }: { speaking: boolean }) {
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
      <path d="M4 9.5v5a1 1 0 0 0 1 1h2.9l3.5 3a1 1 0 0 0 1.6-.8V6.3a1 1 0 0 0-1.6-.8l-3.5 3H5a1 1 0 0 0-1 1Z" />
      <path className="speech-wave speech-wave-inner" d="M15.9 9.4a3.6 3.6 0 0 1 0 5.2" />
      <path
        className="speech-wave speech-wave-outer"
        d="M18.4 6.9a7.2 7.2 0 0 1 0 10.2"
        opacity={speaking ? 1 : 0.55}
      />
    </svg>
  );
}
