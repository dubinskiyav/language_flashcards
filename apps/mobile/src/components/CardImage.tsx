import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { downloadCardImage, getCardImageUri } from '@/src/files/card-images';

interface CardImageProps {
  /** Изображение карточки; null — рисовать нечего. */
  fileId: string | null;
  /**
   * Подпись для скринридера. Термин карточки сюда не передают: пока картинка
   * на лице, термин и есть ответ.
   */
  accessibilityLabel: string;
  /** Скругление под место показа: карточка скруглена сильнее, миниатюра — слабее. */
  radius?: number;
}

/**
 * Изображение карточки во всю площадь, которую ему дали.
 *
 * Байты лежат в базе за авторизацией, поэтому их скачивает `fetch` с заголовком
 * `Authorization` (см. `src/files/card-images.ts`), а `<Image>` получает уже
 * готовый файл на диске. Файл качается один раз: при следующих показах карточки
 * он берётся с диска, в том числе после перезапуска приложения.
 *
 * Окончательную ошибку не маскируем — вместо картинки ничего, как и в вебе.
 */
export function CardImage({ fileId, accessibilityLabel, radius = 0 }: CardImageProps) {
  if (fileId === null) {
    return null;
  }

  return (
    <CardImageContent
      key={fileId}
      fileId={fileId}
      accessibilityLabel={accessibilityLabel}
      radius={radius}
    />
  );
}

interface CardImageContentProps {
  fileId: string;
  accessibilityLabel: string;
  radius: number;
}

function CardImageContent({ fileId, accessibilityLabel, radius }: CardImageContentProps) {
  const colors = Colors[useColorScheme()];
  // Animated-значение создаём один раз через useState: правило react-hooks/refs
  // не разрешает читать `useRef(...).current` во время рендера.
  const [pulse] = useState(() => new Animated.Value(0));
  const cached = getCardImageUri(fileId);
  const [uri, setUri] = useState<string | null>(cached);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (cached !== null) {
      return undefined;
    }

    let cancelled = false;

    void downloadCardImage(fileId).then((loaded) => {
      if (cancelled) {
        return;
      }

      if (loaded === null) {
        setFailed(true);

        return;
      }

      setUri(loaded);
    });

    return () => {
      cancelled = true;
    };
  }, [fileId, cached]);

  // Пока байты в пути, лицо карточки занимает пульсирующая подложка: пустая
  // карточка выглядела бы поломкой. При включённом «меньше движения» подложка
  // просто стоит на месте.
  useEffect(() => {
    if (uri !== null || failed) {
      return undefined;
    }

    let cancelled = false;
    let animation: Animated.CompositeAnimation | null = null;

    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled || reduceMotion) {
        return;
      }

      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 700,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 0,
            duration: 700,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      animation.start();
    });

    return () => {
      cancelled = true;
      animation?.stop();
      pulse.setValue(0);
    };
  }, [uri, failed, pulse]);

  const handleImageError = useCallback(() => setFailed(true), []);

  if (failed) {
    return null;
  }

  return (
    <View style={[styles.container, { borderRadius: radius, backgroundColor: colors.surface }]}>
      {uri === null && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.border,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] }),
            },
          ]}
        />
      )}

      {uri !== null && (
        <Image
          source={{ uri }}
          style={styles.image}
          resizeMode="contain"
          onError={handleImageError}
          accessibilityRole="image"
          accessibilityLabel={accessibilityLabel}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
