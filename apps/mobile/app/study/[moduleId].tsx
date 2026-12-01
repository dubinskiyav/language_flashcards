import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useAuth } from '@/src/auth/AuthContext';
import type { StoredCard } from '@/src/db/cards.repo';
import { getModule } from '@/src/db/modules.repo';
import {
  findCurrentCardId,
  loadModuleProgress,
  saveCardAnswer,
  setCurrentCard,
} from '@/src/db/progress.repo';
import { FlashCard } from '@/src/study/FlashCard';
import { buildRound } from '@/src/study/queue';
import { DEFAULT_STUDY_SETTINGS } from '@/src/study/settings';
import { TrophyView } from '@/src/study/TrophyView';
import { ensureCardsLoaded } from '@/src/sync/cards.sync';
import { describeError } from '@/src/utils/errors';

/** Смещение, после которого жест считается свайпом. */
const SWIPE_THRESHOLD = 90;
/** Куда уезжает карточка при свайпе. */
const SWIPE_DISTANCE = 520;

/** `loading` — читаем карточки, `study` — показываем карточку, `finished` — кубок. */
type Phase = 'loading' | 'guest' | 'error' | 'empty' | 'study' | 'finished';

export default function StudyScreen() {
  const { moduleId } = useLocalSearchParams<{ moduleId: string }>();
  const router = useRouter();
  const { status } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const [phase, setPhase] = useState<Phase>('loading');
  const [title, setTitle] = useState<string | null>(null);
  const [cards, setCards] = useState<StoredCard[]>([]);
  const [learnedIds, setLearnedIds] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [queue, setQueue] = useState<StoredCard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pan = useRef(new Animated.ValueXY()).current;
  const isSwipingRef = useRef(false);

  /**
   * Открытие модуля: карточки берём из SQLite, а если их там нет — один раз
   * скачиваем снимок с сервера. Дальше всё работает локально.
   */
  const load = useCallback(async () => {
    if (moduleId === undefined) {
      setError('Модуль не найден');
      setPhase('error');
      return;
    }

    setPhase('loading');
    setError(null);

    const cachedModule = await getModule(moduleId).catch(() => null);
    setTitle(cachedModule?.title ?? null);

    let outcome: Awaited<ReturnType<typeof ensureCardsLoaded>>;

    try {
      outcome = await ensureCardsLoaded(moduleId);
    } catch (loadError) {
      setError(describeError(loadError, 'Не удалось загрузить карточки'));
      setPhase('error');
      return;
    }

    if (!outcome.ok) {
      setError(describeError(outcome.error, 'Не удалось загрузить карточки'));
      setPhase('error');
      return;
    }

    if (outcome.cards.length === 0) {
      setPhase('empty');
      return;
    }

    const progress = await loadModuleProgress(moduleId);
    const learned = new Set<string>();

    for (const [cardId, state] of progress) {
      if (state.isLearned) {
        learned.add(cardId);
      }
    }

    const currentCardId = await findCurrentCardId(moduleId);
    const round = buildRound(outcome.cards, learned, DEFAULT_STUDY_SETTINGS.order, currentCardId);

    setCards(outcome.cards);
    setLearnedIds(learned);
    setQueue(round);
    setIndex(0);
    setFlipped(false);
    setPhase(round.length === 0 ? 'finished' : 'study');

    if (round.length > 0) {
      await setCurrentCard(moduleId, round[0]!.id);
    }
  }, [moduleId]);

  useEffect(() => {
    if (status === 'guest') {
      setPhase('guest');
      return;
    }

    if (status === 'authenticated') {
      void load();
    }
  }, [status, load]);

  /** Записывает ответ и переходит к следующей карточке или к новому кругу. */
  const finishSwipe = useCallback(
    (direction: 'left' | 'right') => {
      if (moduleId === undefined) {
        return;
      }

      const card = queue[index];

      if (card === undefined) {
        return;
      }

      const isLearned = direction === 'right';
      const nextLearned = new Set(learnedIds);

      if (isLearned) {
        nextLearned.add(card.id);
      } else {
        nextLearned.delete(card.id);
      }

      let nextQueue = queue;
      let nextIndex = index + 1;

      // Круг закончился: следующий собирается только из невыученных.
      if (nextIndex >= queue.length) {
        nextQueue = buildRound(cards, nextLearned, DEFAULT_STUDY_SETTINGS.order, null);
        nextIndex = 0;
      }

      const nextCard = nextQueue[nextIndex] ?? null;

      setLearnedIds(nextLearned);
      setQueue(nextQueue);
      setIndex(nextIndex);
      setFlipped(false);
      setPhase(nextCard === null ? 'finished' : 'study');

      void saveCardAnswer(moduleId, card.id, isLearned, nextCard?.id ?? null);
    },
    [cards, index, learnedIds, moduleId, queue],
  );

  const swipe = useCallback(
    (direction: 'left' | 'right') => {
      if (isSwipingRef.current) {
        return;
      }

      isSwipingRef.current = true;

      Animated.timing(pan, {
        toValue: { x: direction === 'right' ? SWIPE_DISTANCE : -SWIPE_DISTANCE, y: 0 },
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        pan.setValue({ x: 0, y: 0 });
        isSwipingRef.current = false;
        finishSwipe(direction);
      });
    },
    [finishSwipe, pan],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dx) > 8 || Math.abs(gesture.dy) > 8,
        onPanResponderMove: (_event, gesture) => {
          pan.setValue({ x: gesture.dx, y: gesture.dy * 0.15 });
        },
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dx > SWIPE_THRESHOLD) {
            swipe('right');
            return;
          }

          if (gesture.dx < -SWIPE_THRESHOLD) {
            swipe('left');
            return;
          }

          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 6,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 6,
            useNativeDriver: true,
          }).start();
        },
      }),
    [pan, swipe],
  );

  const goBackToModules = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  }, [router]);

  const card = queue[index] ?? null;
  // Считаем только карточки модуля: в прогрессе могли остаться удалённые.
  const learnedCount = cards.reduce(
    (count, item) => (learnedIds.has(item.id) ? count + 1 : count),
    0,
  );

  const cardRotation = pan.x.interpolate({
    inputRange: [-SWIPE_DISTANCE, 0, SWIPE_DISTANCE],
    outputRange: ['-12deg', '0deg', '12deg'],
    extrapolate: 'clamp',
  });

  const learnedOpacity = pan.x.interpolate({
    inputRange: [0, SWIPE_THRESHOLD],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const unlearnedOpacity = pan.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const frontTerm =
    DEFAULT_STUDY_SETTINGS.side === 'ru' ? (card?.termRu ?? '') : (card?.termEn ?? '');
  const backTerm =
    DEFAULT_STUDY_SETTINGS.side === 'ru' ? (card?.termEn ?? '') : (card?.termRu ?? '');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: title ?? 'Изучение' }} />

      {phase === 'loading' && <ActivityIndicator color={colors.tint} />}

      {phase === 'guest' && (
        <View style={styles.centered}>
          <Text style={[styles.title, { color: colors.text }]}>Вы не вошли</Text>
          <Text style={[styles.text, { color: colors.muted }]}>
            Войдите, чтобы учить карточки.
          </Text>
          <Pressable
            onPress={() => router.push('/login')}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
            ]}>
            <Text style={[styles.buttonText, { color: colors.background }]}>Войти</Text>
          </Pressable>
        </View>
      )}

      {phase === 'error' && (
        <View style={styles.centered}>
          <Text style={[styles.title, { color: colors.text }]}>Не удалось открыть модуль</Text>
          <Text style={[styles.text, { color: colors.muted }]}>{error}</Text>
          <Pressable
            onPress={() => void load()}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
            ]}>
            <Text style={[styles.buttonText, { color: colors.background }]}>Повторить</Text>
          </Pressable>
        </View>
      )}

      {phase === 'empty' && (
        <View style={styles.centered}>
          <Text style={[styles.title, { color: colors.text }]}>В модуле пока нет карточек</Text>
          <Text style={[styles.text, { color: colors.muted }]}>
            Добавьте карточки на сайте — и они появятся здесь.
          </Text>
        </View>
      )}

      {phase === 'finished' && (
        <TrophyView learned={learnedCount} total={cards.length} onDone={goBackToModules} />
      )}

      {phase === 'study' && card !== null && (
        <View style={styles.study}>
          <Text style={[styles.counter, { color: colors.muted }]}>
            Изучено {learnedCount} из {cards.length}
          </Text>

          <View style={styles.deck}>
            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.swipeArea,
                {
                  transform: [
                    { translateX: pan.x },
                    { translateY: pan.y },
                    { rotate: cardRotation },
                  ],
                },
              ]}>
              <FlashCard
                front={frontTerm}
                back={backTerm}
                flipped={flipped}
                onPress={() => setFlipped((value) => !value)}
              />
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[styles.badge, styles.badgeLearned, { opacity: learnedOpacity }]}>
              <Text style={styles.badgeText}>ВЫУЧЕНА</Text>
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[styles.badge, styles.badgeUnlearned, { opacity: unlearnedOpacity }]}>
              <Text style={styles.badgeText}>НЕ ВЫУЧЕНА</Text>
            </Animated.View>
          </View>

          <Text style={[styles.hint, { color: colors.muted }]}>
            Тап — перевернуть. Свайп вправо — выучена, влево — не выучена.
          </Text>
        </View>
      )}
    </View>
  );
}



const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  study: {
    flex: 1,
    width: '100%',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  counter: {
    fontSize: 14,
    textAlign: 'center',
  },
  deck: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeArea: {
    width: '100%',
  },
  badge: {
    position: 'absolute',
    top: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  badgeLearned: {
    right: 16,
    backgroundColor: '#34c759',
  },
  badgeUnlearned: {
    left: 16,
    backgroundColor: '#ff3b30',
  },
  badgeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  hint: {
    fontSize: 13,
    textAlign: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  text: {
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
