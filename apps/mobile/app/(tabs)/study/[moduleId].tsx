import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useAuth } from '@/src/auth/AuthContext';
import { CardImage } from '@/src/components/CardImage';
import { SpeechButton } from '@/src/components/SpeechButton';
import { Toast } from '@/src/components/Toast';
import type { ToastHandle } from '@/src/components/Toast';
import type { StoredCard } from '@/src/db/cards.repo';
import { listCards } from '@/src/db/cards.repo';
import { getModule } from '@/src/db/modules.repo';
import {
  findCurrentCardId,
  loadModuleProgress,
  resetModuleProgress,
  saveCardAnswer,
  setCurrentCard,
} from '@/src/db/progress.repo';
import { waitForWrites } from '@/src/db/write-queue';
import { useLocalDataRevision } from '@/src/db/revision';
import { prefetchCardImages } from '@/src/files/card-images';
import { useI18n } from '@/src/i18n/I18nContext';
import { FlashCard } from '@/src/study/FlashCard';
import type { FlashCardHandle } from '@/src/study/FlashCard';
import { onStudyCardsRefreshRequested, onStudyProgressResetRequested } from '@/src/study/studyEvents';
import { buildRound } from '@/src/study/queue';
import { DEFAULT_STUDY_SETTINGS } from '@/src/study/settings';
import { StudyCounters } from '@/src/study/StudyCounters';
import { TrophyView } from '@/src/study/TrophyView';
import { stopSpeech } from '@/src/speech/speech';
import { ensureCardsLoaded, refreshCardsFromServer } from '@/src/sync/cards.sync';
import { describeError } from '@/src/utils/errors';

/** Смещение по вертикали, после которого жест считается свайпом. */
const SWIPE_THRESHOLD = 90;

/** Языки модуля для озвучки: ISO 639-1 из настроек модуля. */
interface ModuleLanguages {
  source: string;
  target: string;
}

/** `loading` — читаем карточки, `study` — показываем карточку, `finished` — кубок. */
type Phase = 'loading' | 'guest' | 'error' | 'empty' | 'study' | 'finished';

/** Направление свайпа: вверх — выучил, вниз — не выучил. */
type SwipeDirection = 'up' | 'down';

export default function StudyScreen() {
  const { moduleId } = useLocalSearchParams<{ moduleId: string }>();
  const router = useRouter();
  const { status, retryRestore } = useAuth();
  const { t, cardsCount } = useI18n();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const insets = useSafeAreaInsets();

  const [phase, setPhase] = useState<Phase>('loading');
  const [title, setTitle] = useState<string | null>(null);
  /** Языки модуля: по ним озвучка выбирает голос. null — модуль ещё не прочитан. */
  const [languages, setLanguages] = useState<ModuleLanguages | null>(null);
  const [cards, setCards] = useState<StoredCard[]>([]);
  const [learnedIds, setLearnedIds] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [unlearnedIds, setUnlearnedIds] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [queue, setQueue] = useState<StoredCard[]>([]);
  const [index, setIndex] = useState(0);
  /**
   * Видимая поверхность карточки: 0 — картинка, 1 — термин, 2 — перевод.
   * У карточки без картинки поверхностей две, индексы сдвигает сам FlashCard.
   */
  const [step, setStep] = useState(0);
  /** Меняется на каждой новой карточке: пересоздаёт FlashCard и сбрасывает её скролл. */
  const [viewKey, setViewKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  /** Номер круга: растёт, когда отложенные карточки возвращаются в «Осталось». */
  const [round, setRound] = useState(0);
  /**
   * Модуль только что пройден в этом сеансе: кубок и салют показываем один раз.
   * При повторном входе в пройденный модуль вместо кубка — кнопка «Начать заново».
   */
  const [justFinished, setJustFinished] = useState(false);

  const pan = useRef(new Animated.ValueXY()).current;
  /** Чёрная вспышка на весь экран в начале нового круга. */
  const roundFlash = useRef(new Animated.Value(0)).current;
  /** Подтверждения действий («Карточки обновлены»). */
  const toastRef = useRef<ToastHandle>(null);
  /** «Перечитать с сервера» не должна запускаться дважды подряд. */
  const isRefreshingRef = useRef(false);
  /** Загрузка модуля уже идёт: второй параллельный запуск не нужен. */
  const isLoadingRef = useRef(false);

  /** Прокрутка текста активной стороны: экран двигает её теми же жестами, что и свайп. */
  const cardRef = useRef<FlashCardHandle>(null);
  /** Текущий жест прокручивает текст, а не свайпает карточку (null — ещё не решено). */
  const scrollModeRef = useRef<boolean | null>(null);
  /** Смещение пальца на прошлом событии — чтобы считать приращение прокрутки. */
  const lastDyRef = useRef(0);

  /**
   * Собирает состояние экрана из карточек, уже лежащих в SQLite, и сохранённого
   * прогресса: круг, счётчики, текущая карточка.
   */
  const showCards = useCallback(async (targetModuleId: string, moduleCards: StoredCard[]) => {
    if (moduleCards.length === 0) {
      setCards([]);
      setQueue([]);
      setPhase('empty');
      return;
    }

    // Карточки уже в SQLite: изображения начинаем качать сразу в фоне, чтобы
    // при показе карточки картинке не приходилось ждать сеть. Экран при этом
    // не ждёт загрузку — она идёт параллельно с изучением.
    void prefetchCardImages(
      moduleCards.map((item) => item.fileId).filter((fileId): fileId is string => fileId !== null),
    );

    // Ответы, нажатые секунду назад, могут быть ещё не записаны: читаем прогресс
    // только после них, иначе экран покажет карточку, ответ по которой уже дан.
    await waitForWrites();

    const progress = await loadModuleProgress(targetModuleId);
    const learned = new Set<string>();
    const unlearned = new Set<string>();
    const moduleCardIds = new Set(moduleCards.map((card) => card.id));

    for (const [cardId, state] of progress) {
      // В прогрессе могли остаться удалённые карточки — они не участвуют
      // ни в очереди, ни в счётчиках.
      if (!moduleCardIds.has(cardId)) {
        continue;
      }

      if (state.isLearned) {
        learned.add(cardId);
        continue;
      }

      if (state.isUnlearned) {
        unlearned.add(cardId);
      }
    }

    const currentCardId = await findCurrentCardId(targetModuleId);
    const round = buildRound(
      moduleCards,
      learned,
      unlearned,
      DEFAULT_STUDY_SETTINGS.order,
      currentCardId,
    );

    setViewKey((value) => value + 1);
    // Новый сеанс (вход в модуль, сброс, перечитывание): кубка и вспышки нет.
    setJustFinished(false);
    setRound(0);
    setCards(moduleCards);
    setLearnedIds(learned);
    setUnlearnedIds(unlearned);
    setQueue(round);
    setIndex(0);
    setStep(0);
    setPhase(round.length === 0 ? 'finished' : 'study');

    if (round.length > 0) {
      await setCurrentCard(targetModuleId, round[0]!.id);
    }
  }, []);

  /**
   * Открытие модуля: карточки берём из SQLite, а если их там нет — сразу
   * скачиваем снимок с сервера. Наличие хотя бы одной карточки означает, что
   * модуль уже на устройстве, и сеть ему не нужна.
   */
  const loadModule = useCallback(async () => {
    if (moduleId === undefined) {
      setError(t('study.moduleNotFound'));
      setPhase('error');
      return;
    }

    setPhase('loading');
    setError(null);

    const cachedModule = await getModule(moduleId).catch(() => null);
    setTitle(cachedModule?.title ?? null);
    setLanguages(
      cachedModule === null
        ? null
        : { source: cachedModule.sourceLanguageCode, target: cachedModule.targetLanguageCode },
    );

    let outcome: Awaited<ReturnType<typeof ensureCardsLoaded>>;

    try {
      outcome = await ensureCardsLoaded(moduleId);
    } catch (loadError) {
      setError(describeError(loadError, t('study.loadCardsError')));
      setPhase('error');
      return;
    }

    if (!outcome.ok) {
      setError(describeError(outcome.error, t('study.loadCardsError')));
      setPhase('error');
      return;
    }

    await showCards(moduleId, outcome.cards);
  }, [moduleId, showCards, t]);

  /** Запускает открытие модуля; одновременно идёт только одна такая загрузка. */
  const load = useCallback(async () => {
    if (isLoadingRef.current) {
      return;
    }

    isLoadingRef.current = true;

    try {
      await loadModule();
    } finally {
      isLoadingRef.current = false;
    }
  }, [loadModule]);

  useEffect(() => {
    if (status === 'guest') {
      setPhase('guest');
      return;
    }

    if (status === 'unavailable') {
      // Сессия, возможно, жива, но сервер не ответил: ошибка с кнопкой повтора,
      // которая заново восстанавливает сессию (а не отправляет на форму входа).
      setError(t('auth.offlineText'));
      setPhase('error');
      return;
    }

    if (status === 'authenticated') {
      void load();
    }
  }, [status, load, t]);

  // Новый круг начался: весь экран коротко вспыхивает чёрным.
  useEffect(() => {
    if (round === 0) {
      return;
    }

    roundFlash.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(roundFlash, { toValue: 0.85, duration: 210, useNativeDriver: true }),
      Animated.timing(roundFlash, { toValue: 0, duration: 490, useNativeDriver: true }),
    ]);
    animation.start();

    return () => animation.stop();
  }, [round, roundFlash]);

  const dataRevision = useLocalDataRevision();
  /** Версия данных, которую экран уже показал. */
  const shownDataRevisionRef = useRef(dataRevision);

  /**
   * Данные на устройстве стёрли или скачали заново в настройках. Срабатывает при
   * возвращении на экран — пока он в фоне, ничего не происходит.
   *
   * Если карточки модуля на устройстве есть — перечитываем только SQLite: сеть
   * тут не нужна, иначе удалённые карточки сразу скачались бы обратно. Если
   * карточек нет совсем — это ещё не скачанный модуль, и его надо загрузить.
   */
  useFocusEffect(
    useCallback(() => {
      if (shownDataRevisionRef.current === dataRevision) {
        return;
      }

      shownDataRevisionRef.current = dataRevision;

      if (status !== 'authenticated' || moduleId === undefined) {
        return;
      }

      void (async () => {
        const cached = await listCards(moduleId).catch(() => []);

        // Карточек нет — значит на устройстве модуль ещё не скачан (например,
        // данные очистили, а список модулей обновили вручную): качаем снимок.
        if (cached.length === 0) {
          await load();
          return;
        }

        // Карточки уже на устройстве — перечитываем только SQLite, без сети:
        // иначе удалённые карточки тут же скачались бы обратно.
        await showCards(moduleId, cached);
      })();
    }, [dataRevision, load, moduleId, showCards, status]),
  );

  /** Записывает ответ и переходит к следующей карточке или к новому кругу. */
  const finishSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (moduleId === undefined) {
        return;
      }

      const card = queue[index];

      if (card === undefined) {
        return;
      }

      const answer = direction === 'up' ? 'learned' : 'unlearned';
      const nextLearned = new Set(learnedIds);
      const nextUnlearned = new Set(unlearnedIds);

      if (answer === 'learned') {
        nextLearned.add(card.id);
        nextUnlearned.delete(card.id);
      } else {
        nextLearned.delete(card.id);
        nextUnlearned.add(card.id);
      }

      let nextQueue = queue;
      let nextIndex = index + 1;
      let startsNewRound = false;

      // Круг закончился. Если в нём были отложенные карточки, начинаем новый:
      // они снова становятся «Осталось», а счётчик «Не изучено» обнуляется.
      // Если отложенных нет, все карточки выучены — показываем кубок.
      if (nextIndex >= queue.length) {
        nextIndex = 0;
        startsNewRound = nextUnlearned.size > 0;

        if (startsNewRound) {
          nextUnlearned.clear();
          nextQueue = buildRound(
            cards,
            nextLearned,
            nextUnlearned,
            DEFAULT_STUDY_SETTINGS.order,
            null,
          );
        } else {
          nextQueue = [];
        }
      }

      const nextCard = nextQueue[nextIndex] ?? null;

      // Кубок — только в момент завершения в этом сеансе; повторный вход в уже
      // пройденный модуль сюда не доходит (круг пустой с самого начала).
      if (nextCard === null) {
        setJustFinished(true);
      }

      // Новый круг начинается — коротко мигаем чёрным.
      if (startsNewRound) {
        setRound((value) => value + 1);
      }

      setViewKey((value) => value + 1);
      setLearnedIds(nextLearned);
      setUnlearnedIds(nextUnlearned);
      setQueue(nextQueue);
      setIndex(nextIndex);
      setStep(0);
      setPhase(nextCard === null ? 'finished' : 'study');

      // Запись ответа шла в очередь: ошибку показываем, а не теряем молча —
      // иначе экран считает карточку выученной, а в SQLite этого нет.
      void saveCardAnswer(moduleId, card.id, answer, nextCard?.id ?? null, startsNewRound).catch(
        (saveError: unknown) => {
          Alert.alert(t('common.error'), describeError(saveError, t('study.saveAnswerError')));
        },
      );
    },
    [cards, index, learnedIds, moduleId, queue, t, unlearnedIds],
  );

  /** Ответ на карточку свайпом или нажатием на счётчик: без анимации улёта. */
  const swipe = useCallback(
    (direction: SwipeDirection) => {
      pan.setValue({ x: 0, y: 0 });
      finishSwipe(direction);
    },
    [finishSwipe, pan],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dy) > 8 || Math.abs(gesture.dx) > 8,
        onPanResponderGrant: () => {
          // Режим жеста решается на первом движении: в grant у PanResponder
          // gesture.dy ещё всегда 0, по нему нельзя понять направление.
          scrollModeRef.current = null;
          lastDyRef.current = 0;
        },
        onPanResponderMove: (_event, gesture) => {
          if (scrollModeRef.current === null) {
            // Жест листает текст, только если в эту сторону есть что прокручивать;
            // у края текста тот же жест становится свайпом-ответом.
            scrollModeRef.current = cardRef.current?.canScroll(gesture.dy) ?? false;
          }

          if (scrollModeRef.current) {
            cardRef.current?.scrollBy(gesture.dy - lastDyRef.current);
            lastDyRef.current = gesture.dy;
            return;
          }

          pan.setValue({ x: gesture.dx * 0.15, y: gesture.dy });
        },
        onPanResponderRelease: (_event, gesture) => {
          if (scrollModeRef.current) {
            scrollModeRef.current = false;
            cardRef.current?.endScroll(gesture.vy);
            return;
          }

          if (gesture.dy < -SWIPE_THRESHOLD) {
            swipe('up');
            return;
          }

          if (gesture.dy > SWIPE_THRESHOLD) {
            swipe('down');
            return;
          }

          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 6,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderTerminate: (_event, gesture) => {
          if (scrollModeRef.current) {
            scrollModeRef.current = false;
            cardRef.current?.endScroll(gesture.vy);
            return;
          }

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

  /** Кнопка «Начать заново» (нижнее меню и экран пройденного модуля): сброс прогресса. */
  const resetProgress = useCallback(() => {
    if (moduleId === undefined) {
      return;
    }

    const clear = async () => {
      try {
        await resetModuleProgress(moduleId);
        await load();
      } catch {
        Alert.alert(t('common.error'), t('study.resetErrorDetail'));
      }
    };

    void clear();
  }, [load, moduleId, t]);

  useEffect(() => onStudyProgressResetRequested(resetProgress), [resetProgress]);

  /**
   * Кнопка «Перечитать с сервера»: скачивает свежий снимок карточек модуля.
   * Новые и изменённые карточки возвращаются в «Осталось», остальные карточки
   * и их прогресс не меняются. Об успехе сообщаем тостом — иначе экран внешне
   * не меняется, и нажатие выглядит как «ничего не произошло».
   */
  const refreshCards = useCallback(() => {
    if (moduleId === undefined || status !== 'authenticated' || isRefreshingRef.current) {
      return;
    }

    const run = async () => {
      isRefreshingRef.current = true;

      try {
        const outcome = await refreshCardsFromServer(moduleId);

        if (!outcome.ok) {
          Alert.alert(t('common.error'), describeError(outcome.error, t('study.refreshCardsError')));
          return;
        }

        await showCards(moduleId, outcome.cards);
        toastRef.current?.show(t('study.cardsRefreshed'));
      } catch (error) {
        Alert.alert(t('common.error'), describeError(error, t('study.refreshCardsError')));
      } finally {
        isRefreshingRef.current = false;
      }
    };

    void run();
  }, [moduleId, showCards, status, t]);

  useEffect(() => onStudyCardsRefreshRequested(refreshCards), [refreshCards]);

  const card = queue[index] ?? null;

  // Озвучка относится к показанной карточке: сменили карточку или закрыли
  // экран — синтезатор замолкает.
  useEffect(() => () => stopSpeech(), [card?.id]);

  // Считаем только карточки модуля: в прогрессе могли остаться удалённые.
  const learnedCount = cards.reduce(
    (count, item) => (learnedIds.has(item.id) ? count + 1 : count),
    0,
  );
  const unlearnedCount = cards.reduce(
    (count, item) => (unlearnedIds.has(item.id) ? count + 1 : count),
    0,
  );
  const remainingCount = Math.max(cards.length - learnedCount - unlearnedCount, 0);

  // Подсказки появляются по мере свайпа: вверх — «выучена», вниз — «не выучена».
  const learnedOpacity = pan.y.interpolate({
    inputRange: [-SWIPE_THRESHOLD, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const unlearnedOpacity = pan.y.interpolate({
    inputRange: [0, SWIPE_THRESHOLD],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const frontTerm =
    DEFAULT_STUDY_SETTINGS.side === 'source'
      ? (card?.termSource ?? '')
      : (card?.termTarget ?? '');
  const backTerm =
    DEFAULT_STUDY_SETTINGS.side === 'source'
      ? (card?.termTarget ?? '')
      : (card?.termSource ?? '');
  // Язык каждой стороны совпадает с языком модуля; null — модуль ещё не прочитан.
  const frontLanguage =
    DEFAULT_STUDY_SETTINGS.side === 'source'
      ? (languages?.source ?? null)
      : (languages?.target ?? null);
  const backLanguage =
    DEFAULT_STUDY_SETTINGS.side === 'source'
      ? (languages?.target ?? null)
      : (languages?.source ?? null);
  // Карточка с картинкой листается тремя поверхностями: картинка → термин → перевод.
  const cardFileId = card?.fileId ?? null;
  const hasImage = cardFileId !== null;
  const frontImage = hasImage ? (
    <CardImage fileId={cardFileId} accessibilityLabel={t('study.imageAlt')} radius={17} />
  ) : undefined;
  const lastStep = hasImage ? 2 : 1;

  // Озвучка читает видимую сторону: у термина и перевода разные текст и язык.
  // На картинке текста нет, поэтому кнопка там спрятала бы ответ.
  const shownSide = step >= lastStep ? 'back' : 'front';
  const shownTerm = step >= lastStep ? backTerm : frontTerm;
  const shownLanguage = step >= lastStep ? backLanguage : frontLanguage;
  const speechVisible = (!hasImage || step > 0) && shownLanguage !== null;

  /**
   * Листание поверхностей по кругу: картинка → термин → перевод → картинка.
   * Озвучка относится к видимой стороне и после переворота уже не нужна.
   */
  const flipCard = useCallback(() => {
    stopSpeech();
    setStep((value) => (value >= lastStep ? 0 : value + 1));
  }, [lastStep, stopSpeech]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[styles.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border }]}>
        <Text numberOfLines={1} style={[styles.headerTitle, { color: colors.text }]}>
          {title ?? t('study.title')}
        </Text>
      </View>

      {phase === 'loading' && (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.tint} />
          <Text style={[styles.text, { color: colors.muted }]}>{t('study.loading')}</Text>
        </View>
      )}

      {phase === 'guest' && (
        <View style={styles.centered}>
          <Text style={[styles.title, { color: colors.text }]}>{t('auth.guestTitle')}</Text>
          <Text style={[styles.text, { color: colors.muted }]}>{t('study.guestText')}</Text>
          <Pressable
            onPress={() => router.push('/login')}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
            ]}>
            <Text style={[styles.buttonText, { color: colors.background }]}>
              {t('nav.login')}
            </Text>
          </Pressable>
        </View>
      )}

      {phase === 'error' && (
        <View style={styles.centered}>
          <Text style={[styles.title, { color: colors.text }]}>{t('study.openError')}</Text>
          <Text style={[styles.text, { color: colors.muted }]}>{error}</Text>
          <Pressable
            onPress={() => {
              if (status === 'unavailable') {
                retryRestore();
                return;
              }

              void load();
            }}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
            ]}>
            <Text style={[styles.buttonText, { color: colors.background }]}>
              {t('common.retry')}
            </Text>
          </Pressable>
        </View>
      )}

      {phase === 'empty' && (
        <View style={styles.centered}>
          <Text style={[styles.title, { color: colors.text }]}>{t('study.emptyTitle')}</Text>
          <Text style={[styles.text, { color: colors.muted }]}>{t('study.emptyText')}</Text>
          <Pressable
            onPress={() => void load()}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
            ]}>
            <Text style={[styles.buttonText, { color: colors.background }]}>
              {t('study.download')}
            </Text>
          </Pressable>
        </View>
      )}

      {phase === 'finished' && (
        <View style={styles.study}>
          <StudyCounters
            unlearned={unlearnedCount}
            remaining={remainingCount}
            learned={learnedCount}
          />

          {justFinished ? (
            // Завершили модуль только что: кубок + салют, затем сами уходим к списку.
            <TrophyView learned={learnedCount} total={cards.length} onDone={goBackToModules} />
          ) : (
            // Уже пройденный модуль: кубка нет. Запуск заново — кнопкой внизу.
            <View style={styles.centered}>
              <Text style={[styles.title, { color: colors.text }]}>{t('trophy.title')}</Text>
              <Text style={[styles.text, { color: colors.muted }]}>
                {t('trophy.summary', { learned: cardsCount(learnedCount), total: cards.length })}
              </Text>
            </View>
          )}
        </View>
      )}

      {phase === 'study' && card !== null && (
        <View style={styles.study}>
          <StudyCounters
            unlearned={unlearnedCount}
            remaining={remainingCount}
            learned={learnedCount}
            onUnlearnedPress={() => swipe('down')}
            onLearnedPress={() => swipe('up')}
          />

          <View style={styles.deck}>
            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.swipeArea,
                {
                  transform: [{ translateX: pan.x }, { translateY: pan.y }],
                },
              ]}>
              <FlashCard
                key={`${card.id}-${viewKey}`}
                ref={cardRef}
                front={frontTerm}
                back={backTerm}
                step={step}
                onPress={flipCard}
                frontImage={frontImage}
              />

              {speechVisible && shownLanguage !== null && (
                <View style={styles.cardSpeech}>
                  <SpeechButton
                    speechKey={`${card.id}:${shownSide}`}
                    text={shownTerm}
                    languageCode={shownLanguage}
                  />
                </View>
              )}
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[styles.badgeRow, styles.badgeRowTop, { opacity: learnedOpacity }]}>
              <View style={[styles.badge, styles.badgeLearned]}>
                <Text style={styles.badgeText}>{t('study.badgeLearned')}</Text>
              </View>
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[styles.badgeRow, styles.badgeRowBottom, { opacity: unlearnedOpacity }]}>
              <View style={[styles.badge, styles.badgeUnlearned]}>
                <Text style={styles.badgeText}>{t('study.badgeUnlearned')}</Text>
              </View>
            </Animated.View>
          </View>
        </View>
      )}

      {round > 0 && (
        <Animated.View pointerEvents="none" style={[styles.roundFlash, { opacity: roundFlash }]} />
      )}

      <Toast ref={toastRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  study: {
    flex: 1,
    width: '100%',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  deck: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeArea: {
    width: '100%',
    flex: 1,
  },
  /* Кнопка «Прослушать» внутри карточки: правый верхний угол, как в вебе. */
  cardSpeech: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  badgeRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  badgeRowTop: {
    top: 16,
  },
  badgeRowBottom: {
    bottom: 16,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  badgeLearned: {
    backgroundColor: '#34c759',
  },
  badgeUnlearned: {
    backgroundColor: '#ff3b30',
  },
  badgeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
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
  /* Вспышка на весь экран в начале нового круга. */
  roundFlash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
    zIndex: 40,
    elevation: 40,
  },
});
