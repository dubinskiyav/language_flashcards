import { StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

/** Сколько делений в полоске прогресса загрузки. */
export const PROGRESS_STEPS = 10;

interface StepsProgressProps {
  /** Сколько делений заполнено — от 0 до PROGRESS_STEPS. */
  filled: number;
  /** Что именно качается: подпись под полоской. */
  label: string;
}

/**
 * Полоска прогресса из десяти делений: заполненные окрашены акцентом, остальные —
 * цветом границы. Показывает этапы длинной загрузки, где проценты неизвестны:
 * сначала модули и карточки, затем отдельно изображения.
 */
export function StepsProgress({ filled, label }: StepsProgressProps) {
  const colors = Colors[useColorScheme()];
  const filledSteps = Math.max(0, Math.min(Math.round(filled), PROGRESS_STEPS));

  return (
    <View style={styles.wrap}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: PROGRESS_STEPS, now: filledSteps }}
        style={styles.steps}>
        {Array.from({ length: PROGRESS_STEPS }, (_unused, index) => (
          <View
            key={index}
            style={[
              styles.step,
              { backgroundColor: index < filledSteps ? colors.tint : colors.border },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  steps: {
    flexDirection: 'row',
    gap: 4,
  },
  step: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 13,
  },
});
