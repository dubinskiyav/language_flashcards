import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { ComponentRef } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
 * Жесты ScrollView отключены, прокруткой управляет экран тем же PanResponder,
 * что и свайпом: иначе нативный скролл перехватывает жест и блокирует ответ.
 */
const CardFace = forwardRef<FlashCardHandle, CardFaceProps>(function CardFace(
  { text, color, onPress },
  ref,
) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const viewportHeight = useRef(0);
  const maxScroll = useRef(0);
  const inertiaFrame = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (inertiaFrame.current !== null) {
        cancelAnimationFrame(inertiaFrame.current);
      }
    },
    [],
  );

  /** Ограничивает прокрутку размерами текста. */
  function clampScroll(value: number): number {
    return Math.min(Math.max(value, 0), maxScroll.current);
  }

  /** Ставит текст на позицию: сам ScrollView жесты не принимает. */
  function scrollToPosition(value: number): void {
    const target = clampScroll(value);

    scrollY.current = target;
    scrollRef.current?.scrollTo({ y: target, animated: false });
  }

  /** Пересчитывает, помещается ли текст, и подрезает прокрутку по границам. */
  function measure(): void {
    maxScroll.current = Math.max(contentHeight.current - viewportHeight.current, 0);
    scrollY.current = clampScroll(scrollY.current);
  }

  function handleLayout(event: LayoutChangeEvent): void {
    viewportHeight.current = event.nativeEvent.layout.height;
    measure();
  }

  function handleContentSizeChange(_width: number, height: number): void {
    contentHeight.current = height;
    measure();
  }

  /** Останавливает инерцию, чтобы палец снова управлял текстом. */
  function cancelInertia(): void {
    if (inertiaFrame.current !== null) {
      cancelAnimationFrame(inertiaFrame.current);
      inertiaFrame.current = null;
    }
  }

  useImperativeHandle(ref, () => ({
    canScroll(dy) {
      if (maxScroll.current <= 1) {
        return false;
      }

      if (dy > 0) {
        return scrollY.current > 1;
      }

      if (dy < 0) {
        return scrollY.current < maxScroll.current - 1;
      }

      return false;
    },
    scrollBy(dy) {
      cancelInertia();
      scrollToPosition(scrollY.current - dy);
    },
    endScroll(velocityY) {
      cancelInertia();

      if (maxScroll.current <= 1) {
        return;
      }

      // Доводим прокрутку по инерции, но не дальше 200px за жест.
      const momentum = Math.max(Math.min(-velocityY * 0.25, 200), -200);
      const from = scrollY.current;
      const to = clampScroll(from + momentum);

      if (Math.abs(to - from) < 1) {
        return;
      }

      const startedAt = Date.now();
      const duration = 260;

      // Своя анимация вместо scrollTo({ animated: true }): её можно прервать
      // касанием и она не уезжает дальше границ текста.
      const step = () => {
        const progress = Math.min((Date.now() - startedAt) / duration, 1);
        const eased = 1 - (1 - progress) ** 3;

        scrollToPosition(from + (to - from) * eased);
        inertiaFrame.current = progress < 1 ? requestAnimationFrame(step) : null;
      };

      inertiaFrame.current = requestAnimationFrame(step);
    },
  }));

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      onLayout={handleLayout}
      onContentSizeChange={handleContentSizeChange}
      scrollEnabled={false}
      overScrollMode="never"
      showsVerticalScrollIndicator={false}>
      <Pressable onPress={onPress} style={styles.tapArea}>
        <Text style={[styles.term, { color }]}>{text}</Text>
      </Pressable>
    </ScrollView>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  tapArea: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  term: {
    fontSize: 28,
    fontWeight: '600',
    textAlign: 'center',
  },
});
