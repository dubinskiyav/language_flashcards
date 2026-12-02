import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

/** Маркерные цвета счётчиков: как у бейджей «ВЫУЧЕНА» / «НЕ ВЫУЧЕНА». */
const UNLEARNED_COLOR = '#ff3b30';
const LEARNED_COLOR = '#34c759';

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

  if (onPress === undefined) {
    return <View style={styles.item}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.item, { opacity: pressed ? 0.5 : 1 }]}>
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

  return (
    <View style={styles.row}>
      <Counter
        value={unlearned}
        label="Не изучено"
        color={UNLEARNED_COLOR}
        accessibilityLabel="Не изучено, отметить карточку как невыученную"
        onPress={onUnlearnedPress}
      />

      <Counter value={remaining} label="Осталось" color={colors.text} />

      <Counter
        value={learned}
        label="Изучено"
        color={LEARNED_COLOR}
        accessibilityLabel="Изучено, отметить карточку как выученную"
        onPress={onLearnedPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  value: {
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 12,
  },
});
