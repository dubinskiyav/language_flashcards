import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { resetAllProgress } from '@/src/db/progress.repo';

/**
 * Вкладка нижнего меню: очистка прогресса изучения.
 * После очистки все карточки всех модулей снова считаются невыученными,
 * и изучение каждого модуля начинается с начала.
 */
export default function ResetProgressScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [isClearing, setIsClearing] = useState(false);

  const clear = async () => {
    setIsClearing(true);

    try {
      await resetAllProgress();
      Alert.alert('Готово', 'Все карточки снова невыученные.');
    } catch {
      Alert.alert('Ошибка', 'Не удалось очистить прогресс. Попробуйте ещё раз.');
    } finally {
      setIsClearing(false);
    }
  };

  const confirm = () => {
    Alert.alert(
      'Очистить прогресс?',
      'Все карточки всех модулей снова станут невыученными.',
      [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Очистить', style: 'destructive', onPress: () => void clear() },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>Прогресс изучения</Text>
      <Text style={[styles.muted, { color: colors.muted }]}>
        Очистка снимает отметки «выучена» у всех карточек и забывает, на какой карточке вы
        остановились.
      </Text>

      <Pressable
        onPress={confirm}
        disabled={isClearing}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: '#ff3b30', opacity: pressed || isClearing ? 0.7 : 1 },
        ]}>
        {isClearing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Очистить прогресс</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  muted: {
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    marginTop: 12,
    minWidth: 200,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
