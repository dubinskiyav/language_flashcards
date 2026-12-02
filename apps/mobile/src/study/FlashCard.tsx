import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

/** Управление прокруткой текста карточки: экран двигает текст теми же жестами. */
export interface FlashCardHandle {
  /** Есть ли куда прокручивать текст в направлении движения пальца (dy > 0 — вниз). */
  canScroll(dy: number): boolean;
  /** Прокручивает текст за пальцем: dy — смещение пальца с прошлого события. */
  scrollBy(dy: number): void;
  /** Завершает прокрутку с инерцией по вертикальной скорости жеста. */
  endScroll(velocityY: number): void;
}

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
export const FlashCard = forwardRef<FlashCardHandle, FlashCardProps>(function FlashCard(
  { front, back, flipped, onPress },
  ref,
) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const rotation = useRef(new Animated.Value(0)).current;
  const frontRef = useRef<FlashCardHandle>(null);
  const backRef = useRef<FlashCardHandle>(null);
  const flippedRef = useRef(flipped);

  useEffect(() => {
    flippedRef.current = flipped;
  }, [flipped]);

  useImperativeHandle(ref, () => {
    function activeFace(): FlashCardHandle | null {
      return flippedRef.current ? backRef.current : frontRef.current;
    }

    return {
      canScroll: (dy) => activeFace()?.canScroll(dy) ?? false,
      scrollBy: (dy) => activeFace()?.scrollBy(dy),
      endScroll: (velocityY) => activeFace()?.endScroll(velocityY),
    };
  }, []);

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
    <View style={styles.container}>
      <Animated.View
        pointerEvents={flipped ? 'none' : 'auto'}
        style={[
          styles.face,
          { backgroundColor: colors.surface, borderColor: colors.border },
          { transform: [{ perspective: 900 }, { rotateY: frontRotation }] },
        ]}>
        <CardFace ref={frontRef} text={front} color={colors.text} onPress={onPress} />
      </Animated.View>

      <Animated.View
        pointerEvents={flipped ? 'auto' : 'none'}
        style={[
          styles.face,
          { backgroundColor: colors.surface, borderColor: colors.border },
          { transform: [{ perspective: 900 }, { rotateY: backRotation }] },
        ]}>
        <CardFace ref={backRef} text={back} color={colors.text} onPress={onPress} />
      </Animated.View>
    </View>
  );
});

interface CardFaceProps {
  text: string;
  color: string;
  onPress: () => void;
}

/**
 * Сторона карточки: короткий текст стоит по центру, длинный прокручивается.
 * Прокрутка ручная (без ScrollView): экран двигает текст тем же PanResponder,
 * поэтому нативный перехват жеста не мешает свайпу у краёв текста.
 */
const CardFace = forwardRef<FlashCardHandle, CardFaceProps>(function CardFace(
  { text, color, onPress },
  ref,
) {
  const [overflowing, setOverflowing] = useState(false);
  const offset = useRef(new Animated.Value(0)).current;
  const offsetValue = useRef(0);
  const contentHeight = useRef(0);
  const viewportHeight = useRef(0);
  const maxScroll = useRef(0);
  const animation = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => () => animation.current?.stop(), []);

  /** Останавливает инерцию, чтобы палец снова управлял текстом. */
  function stopAnimation(): void {
    animation.current?.stop();
    animation.current = null;
  }

  /** Ставит прокрутку в допустимых границах и запоминает её значение. */
  function applyOffset(value: number): void {
    const clamped = Math.min(Math.max(value, 0), maxScroll.current);

    offsetValue.current = clamped;
    offset.setValue(-clamped);
  }

  /** Пересчитывает, помещается ли текст, и подрезает прокрутку по границам. */
  function measure(): void {
    maxScroll.current = Math.max(contentHeight.current - viewportHeight.current, 0);
    setOverflowing(maxScroll.current > 1);
    applyOffset(offsetValue.current);
  }

  function handleViewportLayout(event: LayoutChangeEvent): void {
    viewportHeight.current = event.nativeEvent.layout.height;
    measure();
  }

  function handleContentLayout(event: LayoutChangeEvent): void {
    contentHeight.current = event.nativeEvent.layout.height;
    measure();
  }

  useImperativeHandle(ref, () => ({
    canScroll(dy) {
      if (maxScroll.current <= 1) {
        return false;
      }

      if (dy > 0) {
        return offsetValue.current > 1;
      }

      if (dy < 0) {
        return offsetValue.current < maxScroll.current - 1;
      }

      return false;
    },
    scrollBy(dy) {
      stopAnimation();
      applyOffset(offsetValue.current - dy);
    },
    endScroll(velocityY) {
      stopAnimation();

      if (maxScroll.current <= 1) {
        return;
      }

      // Доводим прокрутку по инерции, но не дальше 200px за жест.
      const momentum = Math.max(Math.min(-velocityY * 0.25, 200), -200);
      const target = Math.min(Math.max(offsetValue.current + momentum, 0), maxScroll.current);

      if (Math.abs(target - offsetValue.current) < 1) {
        return;
      }

      offsetValue.current = target;
      animation.current = Animated.timing(offset, {
        toValue: -target,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      animation.current.start();
    },
  }));

  return (
    <Pressable
      onPress={onPress}
      style={[styles.clip, { justifyContent: overflowing ? 'flex-start' : 'center' }]}
      onLayout={handleViewportLayout}>
      <Animated.View
        style={[styles.content, { transform: [{ translateY: offset }] }]}
        onLayout={handleContentLayout}>
        <Text style={[styles.term, { color }]}>{text}</Text>
      </Animated.View>
    </Pressable>
  );
});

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
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    backfaceVisibility: 'hidden',
  },
  clip: {
    flex: 1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  content: {
    flexShrink: 0,
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  term: {
    fontSize: 28,
    fontWeight: '600',
    textAlign: 'center',
  },
});
