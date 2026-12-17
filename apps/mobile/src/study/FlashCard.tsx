import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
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
  /**
   * Номер видимой поверхности: 0 — картинка, 1 — лицевая сторона, 2 — обратная.
   * У карточки без картинки поверхностей две: 0 — лицевая, 1 — обратная.
   */
  step: number;
  /** Тап по карточке — следующая поверхность. */
  onPress: () => void;
  /**
   * Изображение карточки: отдельная поверхность перед термином. Сначала по
   * картинке узнают слово, потом открывают его написание и перевод.
   */
  frontImage?: ReactNode;
}

type SurfaceName = 'image' | 'front' | 'back';

/** Карточка с переворотом: поверхности лежат в одной плоскости и сменяют друг друга. */
export const FlashCard = forwardRef<FlashCardHandle, FlashCardProps>(function FlashCard(
  { front, back, step, onPress, frontImage },
  ref,
) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  // Animated-значение живёт столько же, сколько компонент, поэтому создаём его
  // лениво через useState: правило react-hooks/refs не разрешает читать
  // `useRef(...).current` во время рендера.
  const [rotation] = useState(() => new Animated.Value(0));
  const frontRef = useRef<FlashCardHandle>(null);
  const backRef = useRef<FlashCardHandle>(null);
  // Без картинки первая поверхность — сам термин, поэтому индексы сдвигаются.
  const hasImage = frontImage !== undefined;
  const frontIndex = hasImage ? 1 : 0;
  const backIndex = hasImage ? 2 : 1;
  const surfaceCount = backIndex + 1;
  const activeIndex = Math.min(Math.max(Math.round(step), 0), backIndex);
  const activeSurface: SurfaceName =
    activeIndex === backIndex ? 'back' : activeIndex === frontIndex ? 'front' : 'image';
  const activeSurfaceRef = useRef<SurfaceName>(activeSurface);
  /** Докручиваем ли круг: с последней поверхности тап возвращает к первой. */
  const [wrapping, setWrapping] = useState(false);
  const previousIndex = useRef(activeIndex);

  useEffect(() => {
    activeSurfaceRef.current = activeSurface;
  }, [activeSurface]);

  /**
   * Прокрутка нужна только сторонам с текстом: у картинки прокручивать нечего,
   * поэтому жест на ней всегда остаётся ответом.
   */
  function activeHandle(): FlashCardHandle | null {
    if (activeSurfaceRef.current === 'back') {
      return backRef.current;
    }

    if (activeSurfaceRef.current === 'front') {
      return frontRef.current;
    }

    return null;
  }

  useImperativeHandle(ref, () => {
    return {
      canScroll: (dy) => activeHandle()?.canScroll(dy) ?? false,
      scrollBy: (dy) => activeHandle()?.scrollBy(dy),
      endScroll: (velocityY) => activeHandle()?.endScroll(velocityY),
    };
  }, []);

  useEffect(() => {
    const previous = previousIndex.current;
    previousIndex.current = activeIndex;

    // Тап с последней поверхности замыкает круг: переворот докручивается вперёд
    // на одну поверхность, а не возвращается назад через уже показанные.
    const wraps = activeIndex === 0 && previous === surfaceCount - 1;
    const position = wraps ? surfaceCount : activeIndex;

    setWrapping(wraps);

    Animated.timing(rotation, {
      toValue: position,
      duration: 260,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) {
        return;
      }

      if (wraps) {
        // Круг замкнулся: поверхности те же, поэтому возвращаем ось в начало —
        // скачка не видно, а следующие повороты снова идут вперёд.
        rotation.setValue(0);
        setWrapping(false);
      }
    });
  }, [activeIndex, rotation, surfaceCount]);

  /**
   * Поворот поверхности вокруг оси Y: она стоит лицом на своём шаге и уходит
   * назад при соседних, чтобы переворот читался как поворот карточки.
   */
  function surfaceTransform(index: number) {
    return [
      { perspective: 900 },
      {
        rotateY: rotation.interpolate({
          inputRange: [index - 1, index, index + 1],
          outputRange: ['-180deg', '0deg', '180deg'],
          extrapolate: 'clamp',
        }),
      },
    ];
  }

  /**
   * Остальные поверхности прячем на ребре (90°), а не в наложении: иначе при
   * перевороте сквозь лицевую сторону просвечивала бы обратная.
   */
  function surfaceOpacity(index: number) {
    return rotation.interpolate({
      inputRange: [index - 0.5, index - 0.49, index + 0.49, index + 0.5],
      outputRange: [0, 1, 1, 0],
      extrapolate: 'clamp',
    });
  }

  return (
    <View style={styles.container}>
      {hasImage && (
        <Animated.View
          pointerEvents={activeSurface === 'image' ? 'auto' : 'none'}
          style={[
            styles.face,
            { backgroundColor: colors.surface, borderColor: colors.border },
            { opacity: surfaceOpacity(0), transform: surfaceTransform(0) },
          ]}>
          <CardImageFace onPress={onPress}>{frontImage}</CardImageFace>
        </Animated.View>
      )}

      <Animated.View
        pointerEvents={activeSurface === 'front' ? 'auto' : 'none'}
        style={[
          styles.face,
          { backgroundColor: colors.surface, borderColor: colors.border },
          {
            opacity: surfaceOpacity(frontIndex),
            transform: surfaceTransform(frontIndex),
          },
        ]}>
        <CardFace ref={frontRef} text={front} color={colors.text} onPress={onPress} />
      </Animated.View>

      <Animated.View
        pointerEvents={activeSurface === 'back' ? 'auto' : 'none'}
        style={[
          styles.face,
          { backgroundColor: colors.surface, borderColor: colors.border },
          {
            opacity: surfaceOpacity(backIndex),
            transform: surfaceTransform(backIndex),
          },
        ]}>
        <CardFace ref={backRef} text={back} color={colors.text} onPress={onPress} />
      </Animated.View>

      {/* Копия первой поверхности на позиции «после последней»: она приходит
          на докруте круга, пока оригинал уже смотрит в обратную сторону. */}
      {wrapping && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.face,
            { backgroundColor: colors.surface, borderColor: colors.border },
            {
              opacity: surfaceOpacity(surfaceCount),
              transform: surfaceTransform(surfaceCount),
            },
          ]}>
          {hasImage ? (
            <CardImageFace onPress={onPress}>{frontImage}</CardImageFace>
          ) : (
            <CardFace text={front} color={colors.text} onPress={onPress} />
          )}
        </Animated.View>
      )}
    </View>
  );
});

interface CardImageFaceProps {
  /** Тап по картинке — следующая поверхность. */
  onPress: () => void;
  /** Изображение карточки: занимает лицо целиком, без паддингов. */
  children: ReactNode;
}

/**
 * Поверхность с изображением: картинка закрывает лицо от края до края, поэтому
 * внутренних отступов у неё нет — иначе она не сходилась бы с краями карточки.
 */
function CardImageFace({ onPress, children }: CardImageFaceProps) {
  return (
    <Pressable onPress={onPress} style={styles.imageFace}>
      {children}
    </Pressable>
  );
}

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
    flex: 1,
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
  /* Скругление на волосок меньше, чем у лица: картинка не залезает на рамку. */
  imageFace: {
    flex: 1,
    borderRadius: 17,
    overflow: 'hidden',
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
