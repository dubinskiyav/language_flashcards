import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useI18n } from '@/src/i18n/I18nContext';
import { getSpeechSnapshot, subscribeSpeech, toggleSpeech } from '@/src/speech/speech';

interface SpeechButtonProps {
  /** Ключ кнопки на экране: по нему видно, какой текст звучит. */
  speechKey: string;
  /** Текст, который читают. */
  text: string;
  /** Язык текста (ISO 639-1). */
  languageCode: string;
}

/** Иконки в том же духе, что `speech-button` в вебе: контурный динамик. */
const ICON_LISTEN = { ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' } as const;
const ICON_SPEAKING = { ios: 'speaker.wave.3', android: 'graphic_eq', web: 'graphic_eq' } as const;
const ICON_FAILED = { ios: 'speaker.slash', android: 'volume_off', web: 'volume_off' } as const;

/**
 * Кнопка «Прослушать»: читает термин голосом устройства, повторное нажатие
 * останавливает озвучку. Вид и место — как `speech-button-overlay` в вебе:
 * только значок динамика, без подписи.
 */
export function SpeechButton({ speechKey, text, languageCode }: SpeechButtonProps) {
  const colors = Colors[useColorScheme()];
  const { t } = useI18n();
  const speech = useSyncExternalStore(subscribeSpeech, getSpeechSnapshot, getSpeechSnapshot);

  if (text.trim() === '') {
    return null;
  }

  const speaking = speech.activeKey === speechKey;
  const failed = speech.errorKey === speechKey;
  const label = failed ? t('speech.error') : speaking ? t('speech.stop') : t('speech.listen');
  const tint = failed ? colors.danger : speaking ? colors.tint : colors.muted;

  return (
    <Pressable
      onPress={() => toggleSpeech(speechKey, text, languageCode)}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: speaking }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: speaking ? colors.border : 'transparent', opacity: pressed ? 0.5 : 1 },
      ]}>
      <SymbolView
        name={failed ? ICON_FAILED : speaking ? ICON_SPEAKING : ICON_LISTEN}
        tintColor={tint}
        size={20}
        fallback={<Text style={[styles.fallback, { color: tint }]}>🔈</Text>}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  fallback: {
    fontSize: 16,
  },
});
