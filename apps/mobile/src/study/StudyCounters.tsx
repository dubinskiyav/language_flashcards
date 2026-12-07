import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useI18n } from '@/src/i18n/I18nContext';

/** Маркерные цвета счётчиков: как у бейджей «ВЫУЧЕНА» / «НЕ ВЫУЧЕНА». */
const UNLEARNED_COLOR = '#ff3b30';
const LEARNED_COLOR = '#34c759';

/** Тонировка нажимаемого счётчика: тот же цвет, но почти прозрачный. */
function tint(color: string, alpha: number): string {
  return `${color}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0')}`;
}

interface StudyCountersProps {
  /** Сколько карточек отмечено как «не выучена» свайпом вниз. */
  unlearned: number;
  /** Сколько карточек ещё не оценено ни вверх, ни вниз. */
  remaining: number;
  /** Сколько карточек изучено. */
  learned: number;
  /** Нажатие на «Не изучено»: то же, что свайп вниз. */
  onUnlearnedPress?: () => void;
  /** Нажатие на «Изучено»: то же, что свайп вверх. */
  onLearnedPress?: () => void;
}

interface CounterProps {
  value: number;
  label: string;
  color: string;
  /** Подпись для скринридера у нажимаемого счётчика. */
  accessibilityLabel?: string;
  /** Без обработчика счётчик остаётся обычной цифрой (например, «Осталось»). */
  onPress?: () => void;
}

/** Один счётчик: цифра и подпись, при нажатии — кнопка с ответом. */
function Counter({ value, label, color, accessibilityLabel, onPress }: CounterProps) {
  const colors = Colors[useColorScheme()];

  const content = (
    <>
      <Text style={[styles.value, { color }]}>{value}</Text>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
    </>
  );

  // Средний счётчик ничего не делает, поэтому остаётся без рамки и тонировки —
  // иначе он выглядел бы нажимаемым.
  if (onPress === undefined) {
    return <View style={styles.item}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.item,
        {
          borderColor: tint(color, 0.26),
          backgroundColor: tint(color, pressed ? 0.22 : 0.08),
        },
      ]}>
      {content}
    </Pressable>
  );
}

/** Верхняя строка модуля: «Не изучено — Осталось — Изучено». */
export function StudyCounters({
  unlearned,
  remaining,
  learned,
  onUnlearnedPress,
  onLearnedPress,
}: StudyCountersProps) {
  const colors = Colors[useColorScheme()];
  const { t } = useI18n();

  return (
    <View style={styles.row}>
      <Counter
        value={unlearned}
        label={t('study.unlearned')}
        color={UNLEARNED_COLOR}
        accessibilityLabel={t('study.unlearnedAria')}
        onPress={onUnlearnedPress}
      />

      <Counter value={remaining} label={t('study.remaining')} color={colors.text} />

      <Counter
        value={learned}
        label={t('study.learned')}
        color={LEARNED_COLOR}
        accessibilityLabel={t('study.learnedAria')}
        onPress={onLearnedPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    // Кнопки одной высоты: рамка нажимаемого счётчика не «плавает» рядом с цифрой.
    alignItems: 'stretch',
    gap: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  /* Нажимаемый счётчик отличается от цифры «Осталось» только цветом рамки и фона. */
  value: {
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 12,
  },
});
