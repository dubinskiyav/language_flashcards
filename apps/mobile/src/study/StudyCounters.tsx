import { StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

/** Маркерные цвета счётчиков: как у бейджей «ВЫУЧЕНА» / «НЕ ВЫУЧЕНА». */
const UNLEARNED_COLOR = '#ff3b30';
const LEARNED_COLOR = '#34c759';

interface StudyCountersProps {
  /** Сколько карточек отмечено как «не выучена» свайпом влево. */
  unlearned: number;
  /** Сколько карточек ещё не оценено ни вправо, ни влево. */
  remaining: number;
  /** Сколько карточек изучено. */
  learned: number;
}

/** Верхняя строка модуля: «Не изучено — Осталось — Изучено». */
export function StudyCounters({ unlearned, remaining, learned }: StudyCountersProps) {
  const colors = Colors[useColorScheme()];

  return (
    <View style={styles.row}>
      <View style={styles.item}>
        <Text style={[styles.value, { color: UNLEARNED_COLOR }]}>{unlearned}</Text>
        <Text style={[styles.label, { color: colors.muted }]}>Не изучено</Text>
      </View>

      <View style={styles.item}>
        <Text style={[styles.value, { color: colors.text }]}>{remaining}</Text>
        <Text style={[styles.label, { color: colors.muted }]}>Осталось</Text>
      </View>

      <View style={styles.item}>
        <Text style={[styles.value, { color: LEARNED_COLOR }]}>{learned}</Text>
        <Text style={[styles.label, { color: colors.muted }]}>Изучено</Text>
      </View>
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
