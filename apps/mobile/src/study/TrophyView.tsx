import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useI18n } from '@/src/i18n/I18nContext';

const CONFETTI_COLORS = ['#ff3b30', '#ffcc00', '#34c759', '#0a84ff', '#ff2d55', '#5e5ce6'];
const CONFETTI_COUNT = 26;

interface ConfettiPiece {
  color: string;
  offsetX: number;
  offsetY: number;
  rotation: number;
  delay: number;
  size: number;
}

/** «Салют»: частицы разлетаются из-под кубка и гаснут. */
function createConfetti(): ConfettiPiece[] {
  return Array.from({ length: CONFETTI_COUNT }, (_, index) => ({
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length]!,
    offsetX: (Math.random() - 0.5) * 280,
    offsetY: -80 - Math.random() * 220,
    rotation: (Math.random() - 0.5) * 720,
    delay: Math.random() * 400,
    size: 6 + Math.random() * 8,
  }));
}

interface TrophyViewProps {
  /** Сколько карточек изучено. */
  learned: number;
  /** Сколько всего карточек в модуле. */
  total: number;
  /**
   * Кубок и салют: только когда модуль завершён в этом сеансе. У повторно
   * открытого пройденного модуля остаются заголовок, счётчик и те же кнопки.
   */
  celebrate: boolean;
  /**
   * Прогресс можно выгрузить на сервер: серверный прогресс есть только у своих
   * модулей, у чужих он живёт на этом устройстве.
   */
  canSend: boolean;
  /** «Закрыть»: вернуться к списку модулей. */
  onClose: () => void;
  /** «Отправить»: запустить выгрузку прогресса и сразу вернуться к списку. */
  onSend: () => void;
}

/**
 * Финал модуля: кубок, салют и две кнопки. Автоматического перехода больше нет:
 * «Закрыть» возвращает к списку модулей, «Отправить» запускает выгрузку
 * прогресса в фоне и тоже закрывает экран — о результате сообщит тост уже
 * в списке. У чужого модуля серверного прогресса нет, поэтому там остаётся
 * только «Закрыть».
 */
export function TrophyView({
  learned,
  total,
  celebrate,
  canSend,
  onClose,
  onSend,
}: TrophyViewProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { t, cardsCount } = useI18n();

  const pieces = useMemo(() => createConfetti(), []);
  // Animated-значения создаём один раз через useState: правило react-hooks/refs
  // не разрешает читать `useRef(...).current` во время рендера.
  const [progress] = useState(() => pieces.map(() => new Animated.Value(0)));
  const [trophyScale] = useState(() => new Animated.Value(0.6));

  useEffect(() => {
    if (!celebrate) {
      return;
    }

    Animated.spring(trophyScale, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();

    pieces.forEach((piece, index) => {
      const value = progress[index]!;
      value.setValue(0);

      Animated.timing(value, {
        toValue: 1,
        duration: 1100,
        delay: piece.delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    });
  }, [celebrate, pieces, progress, trophyScale]);

  return (
    <View style={styles.container}>
      {celebrate && (
        <View style={styles.fireworks}>
          {pieces.map((piece, index) => {
            const value = progress[index]!;

            return (
              <Animated.View
                key={index}
                style={[
                  styles.confetti,
                  {
                    width: piece.size,
                    height: piece.size,
                    backgroundColor: piece.color,
                    opacity: value.interpolate({
                      inputRange: [0, 0.7, 1],
                      outputRange: [1, 1, 0],
                    }),
                    transform: [
                      {
                        translateX: value.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, piece.offsetX],
                        }),
                      },
                      {
                        translateY: value.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, piece.offsetY],
                        }),
                      },
                      {
                        rotate: value.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', `${piece.rotation}deg`],
                        }),
                      },
                    ],
                  },
                ]}
              />
            );
          })}
        </View>
      )}

      {celebrate && (
        <Animated.Text style={[styles.trophy, { transform: [{ scale: trophyScale }] }]}>
          🏆
        </Animated.Text>
      )}

      <Text style={[styles.title, { color: colors.text }]}>{t('trophy.title')}</Text>
      <Text style={[styles.subtitle, { color: colors.muted }]}>
        {t('trophy.summary', { learned: cardsCount(learned), total })}
      </Text>

      {!canSend && (
        <Text style={[styles.hint, { color: colors.muted }]}>
          {t('trophy.sendUnavailable')}
        </Text>
      )}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [
            styles.button,
            styles.buttonOutline,
            {
              backgroundColor: colors.background,
              borderColor: colors.tint,
              opacity: pressed ? 0.6 : 1,
            },
          ]}>
          <Text style={[styles.buttonText, { color: colors.tint }]}>{t('common.close')}</Text>
        </Pressable>

        {canSend && (
          <Pressable
            accessibilityRole="button"
            onPress={onSend}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.tint,
                opacity: pressed ? 0.6 : 1,
              },
            ]}>
            <Text style={[styles.buttonText, { color: colors.background }]}>
              {t('trophy.send')}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  fireworks: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confetti: {
    position: 'absolute',
    borderRadius: 2,
  },
  trophy: {
    fontSize: 88,
  },
  title: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
  },
  hint: {
    fontSize: 13,
    textAlign: 'center',
  },
  /* Две кнопки под счётчиком: «Закрыть» — контурная, «Отправить» — акцентная. */
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 12,
  },
  button: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  buttonOutline: {
    borderWidth: 1,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
