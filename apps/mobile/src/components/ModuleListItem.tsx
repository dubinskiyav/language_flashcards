import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import type { Module } from '@/src/api/types';
import { cardsCountLabel } from '@/src/utils/plural';

const BADGE_LABELS = {
  owner: 'мой',
  public: 'публичный',
  private: 'приватный',
} as const;

function badgeOf(module: Module): keyof typeof BADGE_LABELS {
  if (module.isOwner) {
    return 'owner';
  }

  return module.isPublic ? 'public' : 'private';
}

/** Строка списка модулей: название, описание, число карточек и доступ. */
export function ModuleListItem({ module }: { module: Module }) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const router = useRouter();
  const badge = badgeOf(module);

  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: '/study/[moduleId]', params: { moduleId: module.id } })
      }
      style={({ pressed }) => [
        styles.container,
        { borderColor: colors.border, backgroundColor: pressed ? colors.surface : 'transparent' },
      ]}>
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
        <View style={[styles.badge, { backgroundColor: colors.surface }]}>
          <Text style={[styles.badgeText, { color: colors.muted }]}>{BADGE_LABELS[badge]}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    gap: 8,
  },
  metaText: {
    fontSize: 13,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 12,
  },
});
