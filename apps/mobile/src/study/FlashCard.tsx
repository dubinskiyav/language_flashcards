import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

interface FlashCardProps {
  /** Текст лицевой стороны. */
  front: string;
  /** Текст обратной стороны. */
  back: string;
  /** Показана ли обратная сторона. */
  flipped: boolean;
  /** Тап по карточке — переворот. */
  onPress: () => void;
}

/** Карточка с переворотом: обе стороны лежат в одной плоскости. */
export function FlashCard({ front, back, flipped, onPress }: FlashCardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(rotation, {
      toValue: flipped ? 1 : 0,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [flipped, rotation]);

  const frontRotation = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const backRotation = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  return (
    <Pressable onPress={onPress} style={styles.container}>
      <Animated.View
        style={[
          styles.face,
          { backgroundColor: colors.surface, borderColor: colors.border },
          { transform: [{ perspective: 900 }, { rotateY: frontRotation }] },
        ]}>
        <Text style={[styles.term, { color: colors.text }]}>{front}</Text>
      </Animated.View>

      <Animated.View
        style={[
          styles.face,
          { backgroundColor: colors.surface, borderColor: colors.border },
          { transform: [{ perspective: 900 }, { rotateY: backRotation }] },
        ]}>
        <Text style={[styles.term, { color: colors.text }]}>{back}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 280,
  },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    backfaceVisibility: 'hidden',
  },
  term: {
    fontSize: 28,
    fontWeight: '600',
    textAlign: 'center',
  },
});
