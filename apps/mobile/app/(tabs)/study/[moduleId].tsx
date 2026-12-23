import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { deleteCard } from '@/src/api/cards';
import { useAuth } from '@/src/auth/AuthContext';
import { CardImage } from '@/src/components/CardImage';
import { SpeechButton } from '@/src/components/SpeechButton';
import { Toast } from '@/src/components/Toast';
import type { ToastHandle } from '@/src/components/Toast';
import type { StoredCard } from '@/src/db/cards.repo';
import { listCards, removeCardLocally, restoreCardAsLearned } from '@/src/db/cards.repo';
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
import { isAnswerMatch } from '@/src/study/answer';
import { FlashCard } from '@/src/study/FlashCard';
import type { FlashCardHandle } from '@/src/study/FlashCard';
import {
  onStudyCardsRefreshRequested,
  onStudyProgressResetRequested,
  onStudyProgressSendRequested,
  onStudyShowBackFirstToggleRequested,
  resetStudyShowBackFirst,
  setStudyCardsRefreshing,
  setStudyShowBackFirst,
} from '@/src/study/studyEvents';
import { buildRound } from '@/src/study/queue';
import {
  cachedShowBackFirst,
  cachedWritingEnabled,
  DEFAULT_STUDY_SETTINGS,
  readShowBackFirst,
  readWritingEnabled,
  resolveStudySide,
  storeShowBackFirst,
} from '@/src/study/settings';
import { StudyCounters } from '@/src/study/StudyCounters';
import { TrophyView } from '@/src/study/TrophyView';
import { stopSpeech } from '@/src/speech/speech';
import { ensureCardsLoaded, refreshCardsFromServer } from '@/src/sync/cards.sync';
import { uploadModuleProgress } from '@/src/sync/progress.sync';
import { showGlobalToast } from '@/src/toast/toastEvents';
import { describeError } from '@/src/utils/errors';

/** Смещение по вертикали, после которого жест считается свайпом. */
const SWIPE_THRESHOLD = 90;

/** Языки модуля для озвучки: ISO 639-1 из настроек модуля. */
interface ModuleLanguages {
  source: string;
  target: string;
}

/**
 * `loading` — читаем карточки, `login` — сессии нет (экран закрыт до входа),
 * `study` — показываем карточку, `finished` — кубок.
 */
type Phase = 'loading' | 'login' | 'error' | 'empty' | 'study' | 'finished';

/** Направление свайпа: вверх — выучил, вниз — не выучил. */
type SwipeDirection = 'up' | 'down';

/**
 * Что делает текущий жест: решается на первом движении пальца.
 * `delete` — свайп влево по своей карточке, `ignored` — вправо или чужой модуль:
 * такой жест карточку не двигает и ответом не считается.
 */
type GestureMode = 'vertical' | 'delete' | 'ignored';

export default function StudyScreen() {
  const { moduleId } = useLocalSearchParams<{ moduleId: string }>();
  const router = useRouter();
  const { status } = useAuth();
  const { t } = useI18n();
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
  /**
   * Модуль принадлежит студенту. Только в своих модулях удаляют карточки
   * и выгружают прогресс на сервер — у чужих модулей серверного прогресса нет.
   */
  const [isOwner, setIsOwner] = useState(false);
  /**
   * Залипла ли кнопка «Обратная сторона»: карточка начинается со стороны
   * перевода. Выбор свой у каждого модуля и лежит в `app_flag`. Начальное
   * значение берём из кэша в памяти: иначе при повторном входе карточка успела
   * бы показать лицевую сторону и перевернулась на глазах.
   */
  const [showBackFirst, setShowBackFirst] = useState(
    () => moduleId !== undefined && cachedShowBackFirst(moduleId) === true,
  );
  /**
   * Режим «Письмо»: поле ввода под карточкой, совпавший с обратной стороной
   * перевод переворачивает карточку. Настройка локальная для устройства и
   * задаётся в разделе «Изучение» на экране настроек. Начальное значение
   * берём из кэша в памяти, чтобы поле появилось без мигания.
   */
  const [writingEnabled, setWritingEnabled] = useState(() => cachedWritingEnabled() === true);
  /**
   * Черновик поля «Письмо» вместе с ключом карточки: при смене `viewKey` (новая
   * карточка или переключение стороны) ввод считается пустым, а сбрасывать
   * состояние эффектом не нужно — лишний рендер на каждой карточке ни к чему.
   */
  const [writingDraft, setWritingDraft] = useState({ viewKey: 0, value: '' });
  const writingValue = writingDraft.viewKey === viewKey ? writingDraft.value : '';

  // Animated-значения создаём через useState: объект нужен один на всё время
  // жизни экрана, а `useRef(...).current` в рендере запрещён правилом
  // react-hooks/refs (значение читалось бы прямо во время рендера).
  const [pan] = useState(() => new Animated.ValueXY());
  /** Чёрная вспышка на весь экран в начале нового круга. */
  const [roundFlash] = useState(() => new Animated.Value(0));
  /** Подтверждения действий («Карточки обновлены»). */
  const toastRef = useRef<ToastHandle>(null);
  /** «Перечитать с сервера» не должна запускаться дважды подряд. */
  const isRefreshingRef = useRef(false);
  /** Удаление уже идёт: повторный свайп влево не должен удалять следующую карточку. */
  const isDeletingRef = useRef(false);
  /** Загрузка модуля уже идёт: второй параллельный запуск не нужен. */
  const isLoadingRef = useRef(false);
  /** Выгрузка прогресса уже запущена: второй тап до закрытия экрана её не дублирует. */
  const isSendingProgressRef = useRef(false);
  /** «Отправить прогресс» в нижнем меню: повторный тап не запускает вторую выгрузку. */
  const isUploadingProgressRef = useRef(false);

  /** Прокрутка текста активной стороны: экран двигает её теми же жестами, что и свайп. */
  const cardRef = useRef<FlashCardHandle>(null);
  /** Текущий жест прокручивает текст, а не свайпает карточку (null — ещё не решено). */
  const scrollModeRef = useRef<boolean | null>(null);
  /** Режим текущего жеста: вертикальный свайп/прокрутка, удаление влево или игнор. */
  const gestureModeRef = useRef<GestureMode | null>(null);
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
    let round = buildRound(
      moduleCards,
      learned,
      unlearned,
      DEFAULT_STUDY_SETTINGS.order,
      currentCardId,
    );

    // Отложенные карточки без «Осталось» — след круга, который закончился
    // удалением его последней карточки: новый круг тогда начался только на
    // экране, а отметки «не выучена» остались в базе. Читаем такой прогресс
    // как новый круг, иначе экран показал бы «Модуль пройден!» при ненулевом
    // «Не изучено».
    const startsNewRound = round.length === 0 && unlearned.size > 0;

    if (startsNewRound) {
      unlearned.clear();
      round = buildRound(
        moduleCards,
        learned,
        unlearned,
        DEFAULT_STUDY_SETTINGS.order,
        currentCardId,
      );
    }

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
      await setCurrentCard(targetModuleId, round[0]!.id, startsNewRound);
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
    setIsOwner(cachedModule?.isOwner ?? false);
    setLanguages(
      cachedModule === null
        ? null
        : { source: cachedModule.sourceLanguageCode, target: cachedModule.targetLanguageCode },
    );

    let outcome: Awaited<ReturnType<typeof ensureCardsLoaded>>;

    try {
      outcome = await ensureCardsLoaded(moduleId);
    } catch (loadError) {
      // Ошибка локальной базы: показать карточки не получится — сообщаем тостом.
      toastRef.current?.show(describeError(loadError, t('study.loadCardsError')));
      setError(describeError(loadError, t('study.loadCardsError')));
      setPhase('error');
      return;
    }

    if (!outcome.ok) {
      // Карточек на устройстве нет, а сервер их не отдал (обычно нет сети):
      // сообщаем тостом и работаем так, будто в модуле просто нет карточек —
      // без экрана ошибки и без кнопки «Повторить».
      toastRef.current?.show(describeError(outcome.error, t('study.loadCardsError')));
      await showCards(moduleId, []);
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

  // Сессия определяется наличием токена на устройстве, поэтому сеть экрану
  // изучения не нужна: после «Выйти» экран закрыт до входа (это видно по
  // статусу прямо в рендере — `shownPhase`), вошёл — читаем SQLite.
  useEffect(() => {
    if (status === 'authenticated') {
      void load();
    }
  }, [status, load]);

  /**
   * Читаем залипание кнопки «Обратная сторона». Значение нужно и нижнему меню:
   * таб-бар не знает открытый модуль, поэтому экран публикует флаг в `studyEvents`.
   * Сначала отдаём то, что уже знаем из кэша (`null` — модуль ещё не открывали),
   * затем уточняем по SQLite. На выходе состояние очищаем: иначе следующий модуль
   * с отжатой кнопкой сначала показал бы плашку прошлого модуля и «отжал» её.
   */
  useEffect(() => {
    if (moduleId === undefined) {
      return;
    }

    // Кэш в памяти помнит прошлый выбор: плашка появляется сразу, без ожидания базы.
    setStudyShowBackFirst(cachedShowBackFirst(moduleId));

    let cancelled = false;

    void readShowBackFirst(moduleId)
      .catch(() => false)
      .then((value) => {
        if (cancelled) {
          return;
        }

        setShowBackFirst(value);
        setStudyShowBackFirst(value);
      });

    return () => {
      cancelled = true;
      resetStudyShowBackFirst();
    };
  }, [moduleId]);

  /**
   * Режим «Письмо» читаем при каждом показе экрана: настройка задаётся на
   * вкладке «Настройки», а экран изучения из вкладок не размонтируется, поэтому
   * изменение подхватывается при возвращении. Выключили режим — стираем ввод.
   */
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      void readWritingEnabled()
        .catch(() => false)
        .then((value) => {
          if (cancelled) {
            return;
          }

          setWritingEnabled(value);

          if (!value) {
            setWritingDraft((current) =>
              current.value === '' ? current : { ...current, value: '' },
            );
          }
        });

      return () => {
        cancelled = true;
      };
    }, []),
  );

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
          toastRef.current?.show(describeError(saveError, t('study.saveAnswerError')));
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

  /**
   * Удаляет текущую карточку свайпом влево — как в вебе, но без подтверждения.
   *
   * Экран сразу убирает карточку из списка и из локальной базы, а удаление на
   * сервере уходит в фон. Успех и ошибку показываем тостом. Если сервер карточку
   * не удалил, она возвращается в локальную базу выученной: пользователь уже
   * убрал её свайпом, и второй раз отвечать по ней не нужно.
   */
  const deleteCurrent = useCallback(() => {
    if (moduleId === undefined || !isOwner || isDeletingRef.current) {
      return;
    }

    const card = queue[index];

    if (card === undefined) {
      return;
    }

    isDeletingRef.current = true;
    stopSpeech();

    const previousCards = cards;
    const previousLearned = learnedIds;
    const previousUnlearned = unlearnedIds;
    const previousQueue = queue;
    const previousIndex = index;

    const nextLearned = new Set(learnedIds);
    nextLearned.delete(card.id);
    const nextUnlearned = new Set(unlearnedIds);
    nextUnlearned.delete(card.id);
    const remainingCards = cards.filter((item) => item.id !== card.id);

    let nextQueue = queue.filter((item) => item.id !== card.id);
    let nextIndex = index;
    let startsNewRound = false;

    // Удалили последнюю карточку круга: отложенные возвращаются в новый круг,
    // иначе изучение модуля закончено.
    if (nextIndex >= nextQueue.length) {
      nextIndex = 0;
      startsNewRound = nextUnlearned.size > 0;

      if (startsNewRound) {
        nextUnlearned.clear();
        nextQueue = buildRound(
          remainingCards,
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

    if (nextCard === null) {
      setJustFinished(true);
    }

    if (startsNewRound) {
      setRound((value) => value + 1);
    }

    setViewKey((value) => value + 1);
    setCards(remainingCards);
    setLearnedIds(nextLearned);
    setUnlearnedIds(nextUnlearned);
    setQueue(nextQueue);
    setIndex(nextIndex);
    setStep(0);
    setPhase(nextCard === null ? 'finished' : 'study');

    /** Возвращает экран к состоянию до удаления: локальная база карточку не отдала. */
    const rollback = () => {
      setViewKey((value) => value + 1);
      setJustFinished(false);
      setCards(previousCards);
      setLearnedIds(previousLearned);
      setUnlearnedIds(previousUnlearned);
      setQueue(previousQueue);
      setIndex(previousIndex);
      setPhase('study');
    };

    /** Возвращает карточку в список выученной: сервер её не удалил. */
    const restoreAsLearned = () => {
      setCards((current) => {
        if (current.some((item) => item.id === card.id)) {
          return current;
        }

        // Порядок — как в локальной базе: по позиции в модуле, затем по id.
        return [...current, card].sort(
          (first, second) =>
            first.position - second.position || first.id.localeCompare(second.id),
        );
      });
      setLearnedIds((current) => {
        const next = new Set(current);
        next.add(card.id);
        return next;
      });
    };

    const run = async () => {
      try {
        await removeCardLocally(card.id);
      } catch (removeError) {
        rollback();
        toastRef.current?.show(describeError(removeError, t('study.deleteCardError')));
        isDeletingRef.current = false;
        return;
      }

      try {
        // Переносим «текущую» карточку на следующую: при следующем входе
        // изучение продолжится с неё. Если удаление закончило круг, тем же
        // запросом сбрасываем «Не изучено», иначе при следующем входе экран
        // покажет «Модуль пройден!».
        await setCurrentCard(moduleId, nextCard?.id ?? null, startsNewRound);
      } catch {
        // Карточка уже удалена: позиция «текущей» не критична.
      }

      try {
        await deleteCard(card.id);
        toastRef.current?.show(t('study.cardDeleted'));
      } catch (deleteError) {
        try {
          await restoreCardAsLearned(card);
          restoreAsLearned();
        } catch {
          // Локальная база недоступна: карточка вернётся при следующем
          // перечитывании снимка модуля с сервера.
        }

        toastRef.current?.show(describeError(deleteError, t('study.deleteCardError')));
      } finally {
        isDeletingRef.current = false;
      }
    };

    void run();
  }, [cards, index, isOwner, learnedIds, moduleId, queue, t, unlearnedIds]);

  // Колбэки PanResponder читают ref'ы только во время жестов, а не при рендере,
  // но правило react-hooks/refs разбирает useMemo целиком и ругается на них.
  /* eslint-disable react-hooks/refs */
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dy) > 8 || Math.abs(gesture.dx) > 8,
        onPanResponderGrant: () => {
          // Режим жеста решается на первом движении: в grant у PanResponder
          // gesture.dy ещё всегда 0, по нему нельзя понять направление.
          gestureModeRef.current = null;
          scrollModeRef.current = null;
          lastDyRef.current = 0;
        },
        onPanResponderMove: (_event, gesture) => {
          if (gestureModeRef.current === null) {
            if (Math.abs(gesture.dx) > Math.abs(gesture.dy)) {
              // Влево по своей карточке — удаление, вправо — не жест карточки.
              gestureModeRef.current = isOwner && gesture.dx < 0 ? 'delete' : 'ignored';
            } else {
              gestureModeRef.current = 'vertical';
              // Жест листает текст, только если в эту сторону есть что прокручивать;
              // у края текста тот же жест становится свайпом-ответом.
              scrollModeRef.current = cardRef.current?.canScroll(gesture.dy) ?? false;
            }
          }

          if (gestureModeRef.current === 'ignored') {
            return;
          }

          if (gestureModeRef.current === 'delete') {
            // Карточка уезжает только влево: палец дальше края не тащит.
            pan.setValue({ x: Math.min(gesture.dx, 0), y: 0 });
            return;
          }

          if (scrollModeRef.current) {
            cardRef.current?.scrollBy(gesture.dy - lastDyRef.current);
            lastDyRef.current = gesture.dy;
            return;
          }

          pan.setValue({ x: gesture.dx * 0.15, y: gesture.dy });
        },
        onPanResponderRelease: (_event, gesture) => {
          const mode = gestureModeRef.current;
          gestureModeRef.current = null;

          if (mode === 'delete') {
            pan.setValue({ x: 0, y: 0 });

            if (gesture.dx < -SWIPE_THRESHOLD) {
              deleteCurrent();
            }

            return;
          }

          if (mode === 'ignored') {
            return;
          }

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
          const mode = gestureModeRef.current;
          gestureModeRef.current = null;

          // Удаление и игнор прерываются без ответа по карточке.
          if (mode === 'delete' || mode === 'ignored') {
            Animated.spring(pan, {
              toValue: { x: 0, y: 0 },
              friction: 6,
              useNativeDriver: true,
            }).start();
            return;
          }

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
    [deleteCurrent, isOwner, pan, swipe],
  );
  /* eslint-enable react-hooks/refs */

  const goBackToModules = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  }, [router]);

  /**
   * Выгружает локальный прогресс открытого модуля: сначала дожидается ответов,
   * нажатых секунду назад (они могут быть ещё не записаны), затем отправляет
   * только закоммиченные отметки и текущую карточку.
   */
  const uploadLocalProgress = useCallback(async () => {
    if (moduleId === undefined) {
      return;
    }

    await waitForWrites();
    const progress = await loadModuleProgress(moduleId);
    const currentCardId = await findCurrentCardId(moduleId);
    await uploadModuleProgress(moduleId, progress, currentCardId);
  }, [moduleId]);

  /**
   * Кнопка «Отправить» на экране финала: сразу возвращает к списку модулей,
   * а прогресс выгружает в фоне. О результате сообщает глобальный тост — он
   * виден уже в списке, поэтому ждать ответа сервера на экране финала не нужно.
   *
   * Первым делом показываем «Отправляем…»: выгрузка — это запрос на каждую
   * карточку, и без мгновенного отклика нажатие выглядело как «ничего не
   * произошло», а итоговый тост приходил заметно позже и его легко пропустить.
   */
  const sendProgress = useCallback(() => {
    if (moduleId === undefined || isSendingProgressRef.current) {
      return;
    }

    isSendingProgressRef.current = true;
    showGlobalToast(t('trophy.progressSending'));
    goBackToModules();

    void (async () => {
      try {
        await uploadLocalProgress();
        showGlobalToast(t('trophy.progressSent'));
      } catch (error) {
        showGlobalToast(describeError(error, t('trophy.progressSendError')));
      } finally {
        // Экран изучения — вкладка и после возврата к списку не размонтируется.
        // Снимаем защиту по завершении выгрузки: если переход к списку не
        // случился, повторное нажатие «Отправить» не должно молчать.
        isSendingProgressRef.current = false;
      }
    })();
  }, [goBackToModules, moduleId, t, uploadLocalProgress]);

  /**
   * Экран изучения живёт внутри вкладок и при возврате к списку не
   * размонтируется. Поэтому при каждом показе сбрасываем защиту от двойного
   * нажатия (иначе следующее «Отправить» молча игнорировалось бы) и признак
   * «только что завершил» (иначе салют повторялся бы при повторном открытии
   * пройденного модуля).
   */
  useFocusEffect(
    useCallback(() => {
      isSendingProgressRef.current = false;
      setJustFinished(false);
    }, []),
  );

  /**
   * Кнопка «Начать заново» (нижнее меню и экран пройденного модуля): сброс
   * прогресса. Работает только с SQLite, сеть не нужна.
   */
  const resetProgress = useCallback(() => {
    if (moduleId === undefined) {
      return;
    }

    const clear = async () => {
      try {
        await resetModuleProgress(moduleId);
        await load();
      } catch (error) {
        toastRef.current?.show(describeError(error, t('study.resetErrorDetail')));
      }
    };

    void clear();
  }, [load, moduleId, t]);

  useEffect(() => onStudyProgressResetRequested(resetProgress), [resetProgress]);

  /**
   * Кнопка «Перечитать с сервера»: скачивает свежий снимок карточек модуля.
   * Новые и изменённые карточки возвращаются в «Осталось», остальные карточки
   * и их прогресс не меняются.
   *
   * Ни один исход не остаётся без отклика: кнопка в нижнем меню на время запроса
   * подписана «Перечитываем…», а результат приходит тостом. Тост, а не `Alert`:
   * в вебе react-native-web `Alert` не показывает текст, и нажатие выглядело
   * как «ничего не произошло».
   */
  const refreshCards = useCallback(() => {
    if (moduleId === undefined) {
      return;
    }

    // Без сессии экран закрыт до входа, но кнопка в меню остаётся нажимаемой —
    // объясняем тостом, иначе нажатие молчит.
    if (status === 'anonymous') {
      toastRef.current?.show(t('study.guestText'));
      return;
    }

    if (isRefreshingRef.current) {
      toastRef.current?.show(t('study.refreshing'));
      return;
    }

    const run = async () => {
      isRefreshingRef.current = true;
      setStudyCardsRefreshing(true);
      toastRef.current?.show(t('study.refreshing'));

      try {
        const outcome = await refreshCardsFromServer(moduleId);

        if (!outcome.ok) {
          toastRef.current?.show(describeError(outcome.error, t('study.refreshCardsError')));
          return;
        }

        await showCards(moduleId, outcome.cards);
        toastRef.current?.show(t('study.cardsRefreshed'));
      } catch (error) {
        toastRef.current?.show(describeError(error, t('study.refreshCardsError')));
      } finally {
        isRefreshingRef.current = false;
        setStudyCardsRefreshing(false);
      }
    };

    void run();
  }, [moduleId, showCards, status, t]);

  useEffect(() => onStudyCardsRefreshRequested(refreshCards), [refreshCards]);

  /**
   * Кнопка «Отправить прогресс» в нижнем меню: запускает выгрузку текущего
   * прогресса открытого модуля в фоне, не меняя вид кнопки. Успех и ошибка
   * приходят тостом.
   *
   * У чужого модуля серверного прогресса нет — объясняем это тостом, как на
   * экране финала. Без сессии сообщаем то же, что и «Перечитать с сервера».
   */
  const uploadProgress = useCallback(() => {
    if (moduleId === undefined) {
      return;
    }

    if (status === 'anonymous') {
      toastRef.current?.show(t('study.guestText'));
      return;
    }

    if (!isOwner) {
      toastRef.current?.show(t('trophy.sendUnavailable'));
      return;
    }

    // Повторный тап во время выгрузки молча игнорируем: второй запрос не нужен.
    if (isUploadingProgressRef.current) {
      return;
    }

    const run = async () => {
      isUploadingProgressRef.current = true;
      // Кнопка не меняет вид, поэтому о начале выгрузки сообщает тост:
      // иначе до ответа сервера нажатие выглядело бы как «ничего не произошло».
      toastRef.current?.show(t('study.progressSending'));

      try {
        await uploadLocalProgress();
        toastRef.current?.show(t('study.progressSent'));
      } catch (error) {
        toastRef.current?.show(describeError(error, t('study.progressSendError')));
      } finally {
        isUploadingProgressRef.current = false;
      }
    };

    void run();
  }, [isOwner, moduleId, status, t, uploadLocalProgress]);

  useEffect(() => onStudyProgressSendRequested(uploadProgress), [uploadProgress]);

  /**
   * Кнопка «Обратная сторона» в нижнем меню: сторона меняется местами, а текущая
   * карточка сразу возвращается к первой поверхности — сторона, которую только
   * что читали, становится лицевой, поэтому переключение видно немедленно.
   */
  const toggleShowBackFirst = useCallback(() => {
    if (moduleId === undefined) {
      return;
    }

    const next = !showBackFirst;

    setShowBackFirst(next);
    setStudyShowBackFirst(next);
    stopSpeech();
    setStep(0);
    setViewKey((value) => value + 1);

    // Ошибка записи не мешает смотреть карточку: выбор проживёт до выхода.
    void storeShowBackFirst(moduleId, next).catch(() => {});
  }, [moduleId, showBackFirst]);

  useEffect(() => onStudyShowBackFirstToggleRequested(toggleShowBackFirst), [toggleShowBackFirst]);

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

  // Свайп влево: бейдж «Удалить» проявляется тем ярче, чем ближе порог удаления.
  const deleteOpacity = pan.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Залипшая «Обратная сторона» меняет сторону местами: первой показываем сторону
  // перевода, а исходный термин остаётся на обороте.
  const firstSide = resolveStudySide(showBackFirst);
  const frontTerm =
    firstSide === 'source' ? (card?.termSource ?? '') : (card?.termTarget ?? '');
  const backTerm =
    firstSide === 'source' ? (card?.termTarget ?? '') : (card?.termSource ?? '');
  // Язык каждой стороны совпадает с языком модуля; null — модуль ещё не прочитан.
  const frontLanguage =
    firstSide === 'source' ? (languages?.source ?? null) : (languages?.target ?? null);
  const backLanguage =
    firstSide === 'source' ? (languages?.target ?? null) : (languages?.source ?? null);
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
  }, [lastStep]);

  /**
   * Режим «Письмо»: введённый текст сверяется с обратной стороной карточки,
   * и при совпадении карточка листается дальше. Проверка идёт по мере ввода,
   * поэтому Enter нажимать не нужно. Обратная сторона зависит от залипшей
   * кнопки «Обратная сторона» — сравниваем с тем, что откроется при перевороте.
   * На уже открытой обратной стороне ввод разрешён, но ничего не переворачивает.
   */
  const handleWritingChange = useCallback(
    (value: string) => {
      setWritingDraft({ viewKey, value });

      if (phase !== 'study' || card === null || step >= lastStep) {
        return;
      }

      const expected = firstSide === 'source' ? card.termTarget : card.termSource;

      if (isAnswerMatch(value, expected)) {
        flipCard();
      }
    },
    [card, firstSide, flipCard, lastStep, phase, step, viewKey],
  );

  // Без сессии экран закрыт до входа, какой бы ни была фаза загрузки.
  const shownPhase: Phase = status === 'anonymous' ? 'login' : phase;

  return (
    /*
      Корень — KeyboardAvoidingView: в edge-to-edge на Android окно под
      клавиатуру не сжимается, и без `behavior` открытая клавиатура накрывает
      поле «Письмо» вместе с нижними кнопками — набранного не видно. С
      `behavior="padding"` (он нужен на обеих платформах) сжимается область под
      шапкой: карточка становится ниже, а поле ввода остаётся прямо над
      клавиатурой.
    */
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[styles.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border }]}>
        <Text numberOfLines={1} style={[styles.headerTitle, { color: colors.text }]}>
          {title ?? t('study.title')}
        </Text>
      </View>

      {shownPhase === 'loading' && (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.tint} />
          <Text style={[styles.text, { color: colors.muted }]}>{t('study.loading')}</Text>
        </View>
      )}

      {shownPhase === 'login' && (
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

      {/* Ошибка здесь только локальная (база недоступна): сетевые сбои
          показываются тостом поверх обычного экрана, без кнопки «Повторить». */}
      {shownPhase === 'error' && (
        <View style={styles.centered}>
          <Text style={[styles.title, { color: colors.text }]}>{t('study.openError')}</Text>
          <Text style={[styles.text, { color: colors.muted }]}>{error}</Text>
        </View>
      )}

      {shownPhase === 'empty' && (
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

      {shownPhase === 'finished' && (
        <View style={styles.study}>
          <StudyCounters
            unlearned={unlearnedCount}
            remaining={remainingCount}
            learned={learnedCount}
          />

          {/*
            Кубок и салют — только когда модуль завершён в этом сеансе.
            Кнопки одни и те же, поэтому отправить прогресс можно и позже,
            когда пройденный модуль открыли заново.
          */}
          <TrophyView
            learned={learnedCount}
            total={cards.length}
            celebrate={justFinished}
            canSend={isOwner}
            onClose={goBackToModules}
            onSend={sendProgress}
          />
        </View>
      )}

      {shownPhase === 'study' && card !== null && (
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

            {isOwner && (
              // Бейдж держится у правого края: карточка уезжает влево и открывает
              // именно правую часть — так же, как в вебе.
              <Animated.View
                pointerEvents="none"
                style={[styles.deleteBadge, { opacity: deleteOpacity }]}>
                <View style={[styles.badge, styles.badgeDelete]}>
                  <Text style={styles.badgeText}>{t('study.badgeDelete')}</Text>
                </View>
              </Animated.View>
            )}

            {/* Режим «Письмо»: поле под карточкой. Оно вне карточки, поэтому не
                перехватывает её свайпы; переворот ввод не блокирует. */}
            {writingEnabled && (
              <TextInput
                value={writingValue}
                onChangeText={handleWritingChange}
                placeholder={t('study.writingPlaceholder')}
                placeholderTextColor={colors.muted}
                accessibilityLabel={t('study.writingAria')}
                // Подсказки клавиатуры тут мешают: ответ студент должен вспомнить
                // сам. На Android `autoCorrect={false}` выставляет флаг
                // NO_SUGGESTIONS — клавиатура просьбу не показывать слова
                // получает; на iOS то же делают `autoCorrect={false}` и
                // `spellCheck={false}`. Саму полосу рисует клавиатура, и
                // `keyboardType="visible-password"` её убирает, но в «парольном»
                // режиме IME отключает переключение на русский — поэтому так
                // нельзя.
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                spellCheck={false}
                textContentType="none"
                style={[
                  styles.writing,
                  {
                    backgroundColor: colors.surface,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
              />
            )}
          </View>
        </View>
      )}

      {round > 0 && (
        <Animated.View pointerEvents="none" style={[styles.roundFlash, { opacity: roundFlash }]} />
      )}

      <Toast ref={toastRef} />
    </KeyboardAvoidingView>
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
  /* Поле режима «Письмо» под карточкой: введённый перевод переворачивает карточку. */
  writing: {
    width: '100%',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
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
  /* Бейдж удаления: правый край по центру — его открывает уезжающая влево карточка. */
  deleteBadge: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    right: 0,
  },
  badgeDelete: {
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
