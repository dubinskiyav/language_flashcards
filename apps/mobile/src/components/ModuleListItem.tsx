import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import type { Module } from '@/src/api/types';
import { formatCompactDateTime } from '@/src/utils/datetime';
import { cardsCountLabel } from '@/src/utils/plural';

/** Строка списка модулей: название, описание, число карточек и дата прогресса. */
export function ModuleListItem({ module }: { module: Module }) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const router = useRouter();

  // Полностью выучен — все карточки отмечены; иначе любой ответ по модулю
  // считается начатым модулем (простого открытия изучения недостаточно).
  const progressComplete =
    module.cardCount > 0 && module.learnedCardCount >= module.cardCount;

  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: '/study/[moduleId]', params: { moduleId: module.id } })
      }
      style={({ pressed }) => [
        styles.container,
        { borderColor: colors.border, backgroundColor: pressed ? colors.surface : 'transparent' },
      ]}>
      <View style={styles.info}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {module.title}
        </Text>

        {module.description !== null && module.description.length > 0 && (
          <Text style={[styles.description, { color: colors.muted }]} numberOfLines={2}>
            {module.description}
          </Text>
        )}

        <View style={styles.meta}>
          <Text style={[styles.metaText, { color: colors.muted }]}>
            {cardsCountLabel(module.cardCount)}
          </Text>

          {module.progressUpdatedAt !== null && (
            <Text
              style={[
                styles.progress,
                { color: progressComplete ? colors.success : colors.danger },
              ]}>
              {formatCompactDateTime(module.progressUpdatedAt)}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
  },
  meta: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaText: {
    fontSize: 13,
  },
  progress: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
