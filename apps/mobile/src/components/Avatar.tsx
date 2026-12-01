import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import type { ColorValue } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

interface AvatarProps {
  /** Ник или логин; `null` — гость, показываем иконку профиля. */
  label: string | null;
  size?: number;
  tintColor?: ColorValue;
}

/** Первая буква первых двух слов: «Пётр Иванов» → «ПИ», «petia» → «PE». */
function initialsOf(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return '?';
  }

  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }

  return `${words[0]![0]!}${words[1]![0]!}`.toUpperCase();
}

/** Аватарка: круг с инициалами или иконка профиля для гостя. */
export function Avatar({ label, size = 26, tintColor }: AvatarProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  if (label === null) {
    return (
      <SymbolView
        name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
        tintColor={tintColor ?? colors.tabIconDefault}
        size={size}
      />
    );
  }

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: tintColor ?? colors.tint,
        },
      ]}>
      <Text style={[styles.initials, { fontSize: Math.round(size * 0.42) }]}>
        {initialsOf(label)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#fff',
    fontWeight: '600',
  },
});
