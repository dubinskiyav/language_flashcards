import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { deleteCard, fetchCards } from '../api/cards';
import { fetchImage } from '../api/files';
import { ApiError } from '../api/http';
import { fetchModule } from '../api/modules';
import {
  fetchModuleProgress,
  resetModuleProgress,
  saveCardAnswer,
  setCurrentCard,
} from '../api/progress';
import { fileKeys, moduleKeys } from '../api/queryKeys';
import type { Card, CardProgress, Module, ModuleProgress } from '../api/types';
import { CardImage } from '../components/CardImage';
import { SpeechButton } from '../components/SpeechButton';
import { useI18n } from '../i18n/I18nContext';
import { FlashCard } from '../study/FlashCard';
import type { SwipeDirection } from '../study/FlashCard';
import { isAnswerMatch } from '../study/answer';
import { buildRound } from '../study/queue';
import {
  DEFAULT_STUDY_SETTINGS,
  readShowBackFirst,
  readWritingEnabled,
  resolveStudySide,
  storeShowBackFirst,
  storeWritingEnabled,
} from '../study/settings';
import { StudyCounters } from '../study/StudyCounters';
import { TrophyView } from '../study/TrophyView';
import { stopSpeech } from '../speech/speech';
import { describeError } from '../utils/errors';

/**
 * Очередь сохранения прогресса по модулям. Она общая для всех сеансов экрана:
 * если студент быстро вышел и снова открыл модуль, новые запросы не обгонят
 * ещё не отправленные ответы предыдущего сеанса.
 */
const progressSaveChains = new Map<string, Promise<void>>();

function enqueueProgressSave(moduleId: string, task: () => Promise<void>): Promise<void> {
  const previous = progressSaveChains.get(moduleId) ?? Promise.resolve();
  const next = previous.then(task);
  const safeNext = next.catch(() => undefined);

  progressSaveChains.set(moduleId, safeNext);

  void safeNext.then(() => {
    if (progressSaveChains.get(moduleId) === safeNext) {
      progressSaveChains.delete(moduleId);
    }
  });

  return next;
}

async function waitForProgressSaves(moduleId: string): Promise<void> {
  let pending = progressSaveChains.get(moduleId);

  // Пока ждём, в очередь может добавиться ещё один ответ — ждём и его тоже.
  while (pending !== undefined) {
    await pending;
    const latest = progressSaveChains.get(moduleId);

    if (latest === pending) {
      return;
    }

    pending = latest;
  }
}

/**
 * Сколько карточек вперёд подгружаем изображения. Байты идут отдельным
 * запросом, и без предзагрузки картинка появлялась бы уже после переворота.
 */
const PREFETCH_IMAGE_COUNT = 3;

/** Экран изучения модуля: карточки, прогресс и ответы свайпом. */
export function StudyPage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [revision, setRevision] = useState(0);
  const enabled = moduleId !== '';

  const moduleQuery = useQuery({
    queryKey: moduleKeys.detail(moduleId),
    queryFn: () => fetchModule(moduleId),
    enabled,
    staleTime: Infinity,
  });
  const cardsQuery = useQuery({
    queryKey: moduleKeys.cards(moduleId),
    queryFn: () => fetchCards(moduleId),
    enabled,
    staleTime: Infinity,
  });
  const progressQuery = useQuery({
    queryKey: moduleKeys.progress(moduleId),
    // Повторный вход ждёт отправки уже нажатых ответов и читает сервер заново:
    // сервер — источник истины, кэш не должен показывать старый прогресс.
    queryFn: async () => {
      await waitForProgressSaves(moduleId);
      return fetchModuleProgress(moduleId);
    },
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  async function reload(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: moduleKeys.detail(moduleId) }),
      queryClient.invalidateQueries({ queryKey: moduleKeys.cards(moduleId) }),
      queryClient.invalidateQueries({ queryKey: moduleKeys.progress(moduleId) }),
    ]);
    setRevision((value) => value + 1);
  }

  if (!enabled) {
    return (
      <section className="page">
        <h1>{t('study.title')}</h1>
        <p className="form-error" role="alert">
          {t('study.moduleNotFound')}
        </p>
        <p>
          <Link to="/">{t('common.backToModules')}</Link>
        </p>
      </section>
    );
  }

  const error = moduleQuery.error ?? cardsQuery.error ?? progressQuery.error;

  const waitingForProgress = !progressQuery.isFetchedAfterMount && progressQuery.isFetching;

  if (
    moduleQuery.isPending ||
    cardsQuery.isPending ||
    progressQuery.isPending ||
    waitingForProgress
  ) {
    return <p className="muted">{t('study.loading')}</p>;
  }

  if (
    error !== null ||
    moduleQuery.data === undefined ||
    cardsQuery.data === undefined ||
    progressQuery.data === undefined
  ) {
    const notFound = error instanceof ApiError && error.status === 404;

    return (
      <section className="page study-page">
        <p className="breadcrumbs">
          <Link to="/">{t('common.backToModules')}</Link>
        </p>
        <h1>{t('study.title')}</h1>
        <p className="form-error" role="alert">
          {notFound
            ? t('study.moduleNotFoundOrUnavailable')
            : describeError(error, t('study.loadError'))}
        </p>
        <button type="button" className="button" onClick={() => void reload()}>
          {t('common.retry')}
        </button>
      </section>
    );
  }

  const module = moduleQuery.data;
  const cards = cardsQuery.data;
  const progress = progressQuery.data;

  return (
    <section className="page study-page">
      <div className="study-page-header">
        <h1>{module.title}</h1>
      </div>

      {cards.length === 0 ? (
        <div className="study-empty">
          <p className="muted">{t('study.empty')}</p>
          <Link className="button button-secondary" to={`/modules/${module.id}`}>
            {t('study.addCards')}
          </Link>
        </div>
      ) : (
        <StudySession
          key={`${moduleId}:${revision}`}
          module={module}
          cards={cards}
          progress={progress}
          onReload={reload}
        />
      )}
    </section>
  );
}

type Phase = 'study' | 'finished';
type PendingAction = 'reset' | 'refresh' | 'delete' | null;

/**
 * Что сейчас на карточке: изображение, лицевая сторона или обратная.
 *
 * Карточка с картинкой идёт по кругу «картинка → сторона 1 → сторона 2 →
 * картинка → …», карточка без картинки — обычное «сторона 1 ⇄ сторона 2».
 */
type CardStage = 'image' | 'front' | 'back';

interface StudyState {
  learned: ReadonlySet<string>;
  /** Отложенные до следующего круга; в текущей очереди их нет. */
  unlearned: ReadonlySet<string>;
  /** Удалённые карточки: сервер ещё может отдавать их, пока кэш не обновился. */
  deleted: ReadonlySet<string>;
  /** Карточки текущего круга — те, по которым ещё нет ответа. */
  queue: Card[];
  index: number;
  stage: CardStage;
  phase: Phase;
  /**
   * При входе найден незавершённый переход круга: отложенные карточки есть,
   * а «Осталось» пусто. Такой прогресс читаем как новый круг, а отметки
   * «Не изучено» сбрасываются на сервере вместе с текущей карточкой.
   */
  startsNewRound: boolean;
}

/** Собирает прогресс для кэша из текущего состояния экрана. */
function buildProgress(
  moduleId: string,
  cards: readonly Card[],
  learned: ReadonlySet<string>,
  unlearned: ReadonlySet<string>,
  currentCardId: string | null,
): ModuleProgress {
  const updatedAt = new Date().toISOString();
  const items: CardProgress[] = [];

  for (const card of cards) {
    const isLearned = learned.has(card.id);
    const isUnlearned = !isLearned && unlearned.has(card.id);
    const isCurrent = card.id === currentCardId;

    if (!isLearned && !isUnlearned && !isCurrent) {
      continue;
    }

    items.push({ cardId: card.id, isLearned, isUnlearned, isCurrent, updatedAt });
  }

  return { moduleId, currentCardId, cards: items };
}

/**
 * Следующий шаг показа стороны.
 *
 * Карточка с картинкой крутится по кругу из трёх шагов, без картинки —
 * переворачивается туда-обратно.
 */
function nextStage(stage: CardStage, withImage: boolean): CardStage {
  if (stage === 'front') {
    return 'back';
  }

  if (stage === 'back') {
    return withImage ? 'image' : 'front';
  }

  return 'front';
}

/**
 * Собирает состояние экрана из карточек и сохранённого прогресса.
 *
 * @param imagesAvailable показывает ли этому студенту изображения карточек
 */
function createStudyState(
  cards: readonly Card[],
  progress: ModuleProgress,
  imagesAvailable: boolean,
): StudyState {
  const learned = new Set<string>();
  const unlearned = new Set<string>();
  const deleted = new Set<string>();
  const moduleCardIds = new Set(cards.map((card) => card.id));

  for (const item of progress.cards) {
    // В прогрессе могли остаться удалённые карточки — они не участвуют
    // ни в очереди, ни в счётчиках.
    if (!moduleCardIds.has(item.cardId)) {
      continue;
    }

    if (item.isLearned) {
      learned.add(item.cardId);
      continue;
    }

    if (item.isUnlearned) {
      unlearned.add(item.cardId);
    }
  }

  let queue = buildRound(
    cards,
    learned,
    unlearned,
    DEFAULT_STUDY_SETTINGS.order,
    progress.currentCardId,
  );

  // Отложенные карточки без «Осталось» — след круга, который закончился
  // удалением его последней карточки: новый круг тогда начался только на
  // экране, а отметки «Не изучено» остались в сохранённом прогрессе. Читаем
  // такой прогресс как новый круг, иначе экран показал бы «Модуль пройден!»
  // при ненулевом «Не изучено».
  const startsNewRound = queue.length === 0 && unlearned.size > 0;

  if (startsNewRound) {
    unlearned.clear();
    queue = buildRound(
      cards,
      learned,
      unlearned,
      DEFAULT_STUDY_SETTINGS.order,
      progress.currentCardId,
    );
  }

  return {
    learned,
    unlearned,
    deleted,
    queue,
    index: 0,
    stage: firstStage(queue[0], imagesAvailable),
    phase: queue.length === 0 ? 'finished' : 'study',
    startsNewRound,
  };
}

/**
 * Стадия, с которой начинается показ карточки: с картинки, если она есть.
 */
function firstStage(card: Card | undefined, imagesAvailable: boolean): CardStage {
  return card !== undefined && card.fileId !== null && imagesAvailable ? 'image' : 'front';
}

interface StudySessionProps {
  module: Module;
  cards: Card[];
  progress: ModuleProgress;
  /** Перечитывает карточки и прогресс с сервера. */
  onReload: () => Promise<void>;
}

/** Один сеанс изучения модуля; пересоздаётся после перечитывания данных. */
function StudySession({ module, cards, progress, onReload }: StudySessionProps) {
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const progressKey = moduleKeys.progress(module.id);
  const [state, setState] = useState<StudyState>(() =>
    createStudyState(cards, progress, module.isOwner),
  );
  const [viewKey, setViewKey] = useState(0);
  const [pending, setPending] = useState<PendingAction>(null);
  const [error, setError] = useState<string | null>(null);
  /** Номер круга: растёт, когда отложенные карточки возвращаются в «Осталось». */
  const [round, setRound] = useState(0);
  /**
   * Модуль только что пройден в этом сеансе: показываем кубок и салют один раз.
   * При повторном входе в уже пройденный модуль фаза сразу «finished», но флаг
   * остаётся false — тогда вместо кубка показываем кнопку «Начать заново».
   */
  const [justFinished, setJustFinished] = useState(false);
  /**
   * Залипающая кнопка «Обратная сторона»: карточка начинает со стороны
   * перевода. Выбор локальный и свой у каждого модуля, поэтому хранится
   * в браузере под ключом с id модуля и не зависит от прогресса на сервере.
   */
  const [showBackFirst, setShowBackFirst] = useState(() => readShowBackFirst(module.id));
  /**
   * Режим «Письмо»: чекбокс справа от кнопки «Обратная сторона» и поле ввода
   * под карточкой. Настройка локальная для браузера, как и «Обратная сторона»,
   * и переживает перезагрузку страницы.
   */
  const [writingEnabled, setWritingEnabled] = useState(() => readWritingEnabled());
  /** Что студент уже напечатал в поле под карточкой; сбрасывается на новой карточке. */
  const [writingValue, setWritingValue] = useState('');

  const stateRef = useRef(state);
  const pendingRef = useRef<PendingAction>(null);
  const didSyncCurrentRef = useRef(false);

  function commit(next: StudyState): void {
    stateRef.current = next;
    setState(next);
  }

  // Текущую карточку сохраняем один раз при входе, чтобы повторный вход
  // продолжал с того же места. Если при входе найден незавершённый переход
  // круга, тем же запросом сбрасываем на сервере отметки «Не изучено»:
  // иначе после перезагрузки экран снова покажет «Модуль пройден!».
  // Ошибка не мешает учиться дальше.
  useEffect(() => {
    if (didSyncCurrentRef.current) {
      return;
    }

    didSyncCurrentRef.current = true;
    const current = stateRef.current;
    const firstCard = current.queue[0];

    if (firstCard === undefined) {
      return;
    }

    // Держим кэш прогресса в том же состоянии, что и экран: иначе повторный
    // вход покажет устаревший снимок, хотя ответы уже сохранены на сервере.
    queryClient.setQueryData(
      progressKey,
      buildProgress(module.id, cards, current.learned, current.unlearned, firstCard.id),
    );

    enqueueProgressSave(module.id, () =>
      setCurrentCard(module.id, firstCard.id, current.startsNewRound),
    ).catch((saveError: unknown) => {
      void queryClient.invalidateQueries({ queryKey: progressKey });
      setError(describeError(saveError, t('study.saveCurrentError')));
    });
  }, [module.id]);

  // Озвучка принадлежит конкретной карточке: при переходе к следующей и при
  // выходе с экрана чтение останавливаем.
  useEffect(() => stopSpeech, [viewKey]);

  // Поле «Письмо» тоже относится к конкретной карточке: на следующей и после
  // переключения стороны ввод начинается заново.
  useEffect(() => {
    setWritingValue('');
  }, [viewKey]);

  // Изображения текущей и следующих карточек забираем заранее: байты лежат в
  // базе и приходят отдельным запросом, иначе картинка «догоняла» бы карточку.
  useEffect(() => {
    // В чужом модуле байты недоступны — не тратим запросы на 404.
    if (!module.isOwner) {
      return;
    }

    const upcoming = state.queue.slice(state.index, state.index + PREFETCH_IMAGE_COUNT);

    for (const item of upcoming) {
      const fileId = item.fileId;

      if (fileId === null) {
        continue;
      }

      void queryClient.prefetchQuery({
        queryKey: fileKeys.content(fileId),
        queryFn: () => fetchImage(fileId),
        staleTime: Infinity,
      });
    }
  }, [queryClient, module.isOwner, state.queue, state.index]);

  function flip(): void {
    // Озвучка относится к видимой стороне: после переворота она уже не нужна.
    stopSpeech();
    const current = stateRef.current;
    const currentCard = current.queue[current.index];
    const withImage =
      currentCard !== undefined && currentCard.fileId !== null && module.isOwner;

    commit({ ...current, stage: nextStage(current.stage, withImage) });
  }

  /**
   * Режим «Письмо»: введённый текст сверяется с обратной стороной карточки,
   * и при совпадении карточка переворачивается. Проверка идёт по мере ввода,
   * поэтому Enter нажимать не нужно. Обратная сторона зависит от залипшей
   * кнопки «Обратная сторона» — сравниваем с тем, что откроется при перевороте.
   * На уже перевёрнутой карточке ввод разрешён, но ничего не переворачивает.
   */
  function handleWritingChange(value: string): void {
    setWritingValue(value);

    const current = stateRef.current;

    if (current.phase !== 'study' || current.stage === 'back') {
      return;
    }

    const currentCard = current.queue[current.index];

    if (currentCard === undefined) {
      return;
    }

    const expected =
      resolveStudySide(showBackFirst) === 'source'
        ? currentCard.termTarget
        : currentCard.termSource;

    if (isAnswerMatch(value, expected)) {
      flip();
    }
  }

  /**
   * Включает/выключает режим «Письмо». Поле под карточкой появляется и
   * исчезает сразу, а выбор запоминается в браузере.
   */
  function toggleWriting(next: boolean): void {
    setWritingEnabled(next);
    storeWritingEnabled(next);

    if (!next) {
      setWritingValue('');
    }
  }

  /**
   * Переключает залипающую кнопку «Обратная сторона».
   *
   * Текущая карточка сразу возвращается к первой стадии: сторона, которую
   * только что читали, становится лицевой, поэтому переключение видно
   * немедленно, без ожидания следующей карточки.
   */
  function toggleShowBackFirst(): void {
    const next = !showBackFirst;
    storeShowBackFirst(module.id, next);
    setShowBackFirst(next);
    stopSpeech();

    const current = stateRef.current;
    const currentCard = current.queue[current.index];

    commit({ ...current, stage: firstStage(currentCard, module.isOwner) });
    setViewKey((value) => value + 1);
  }

  /** Записывает ответ и переходит к следующей карточке или к новому кругу. */
  function answer(direction: SwipeDirection): void {
    if (pendingRef.current !== null) {
      return;
    }

    const current = stateRef.current;
    const card = current.queue[current.index];

    if (card === undefined) {
      return;
    }

    const isLearned = direction === 'up';
    const nextLearned = new Set(current.learned);
    const nextUnlearned = new Set(current.unlearned);

    if (isLearned) {
      nextLearned.add(card.id);
      nextUnlearned.delete(card.id);
    } else {
      nextLearned.delete(card.id);
      nextUnlearned.add(card.id);
    }

    let nextQueue = current.queue;
    let nextIndex = current.index + 1;
    let startsNewRound = false;

    // Круг закончился. Если в нём были отложенные карточки, начинаем новый:
    // они снова становятся «Осталось», а счётчик «Не изучено» обнуляется.
    // Если отложенных нет, все карточки выучены — показываем кубок.
    if (nextIndex >= current.queue.length) {
      nextIndex = 0;
      startsNewRound = nextUnlearned.size > 0;

      if (startsNewRound) {
        nextUnlearned.clear();
        nextQueue = buildRound(
          cards.filter((item) => !current.deleted.has(item.id)),
          nextLearned,
          nextUnlearned,
          DEFAULT_STUDY_SETTINGS.order,
          null,
        );
        setRound((value) => value + 1);
      } else {
        nextQueue = [];
      }
    }

    const nextCard = nextQueue[nextIndex] ?? null;

    // Кубок — только в момент завершения в этом сеансе. Повторный вход в уже
    // пройденный модуль до сюда не доходит (очередь пустая с самого начала).
    if (nextCard === null) {
      setJustFinished(true);
    }

    setViewKey((value) => value + 1);
    setError(null);
    commit({
      learned: nextLearned,
      unlearned: nextUnlearned,
      deleted: current.deleted,
      queue: nextQueue,
      index: nextIndex,
      stage: firstStage(nextCard ?? undefined, module.isOwner),
      phase: nextCard === null ? 'finished' : 'study',
      startsNewRound: false,
    });

    // Сразу обновляем кэш, чтобы возврат на экран не показал старый прогресс
    // и не ждал повторной загрузки с сервера.
    queryClient.setQueryData(
      progressKey,
      buildProgress(module.id, cards, nextLearned, nextUnlearned, nextCard?.id ?? null),
    );

    // Запросы идут строго по очереди: иначе поздний ответ мог бы перезаписать
    // более новый прогресс на сервере.
    enqueueProgressSave(module.id, () =>
      saveCardAnswer(module.id, {
        cardId: card.id,
        answer: isLearned ? 'learned' : 'unlearned',
        nextCardId: nextCard?.id ?? null,
        startNewRound: startsNewRound,
      }),
    ).catch((saveError: unknown) => {
      void queryClient.invalidateQueries({ queryKey: progressKey });
      setError(describeError(saveError, t('study.saveAnswerError')));
    });
  }

  /**
   * Удаляет текущую карточку без подтверждения: свайп влево.
   *
   * Экран сразу переходит к следующей карточке, а запрос на сервер уходит в
   * общую очередь после уже сохранённых ответов. Если удалить не получилось,
   * состояние откатывается к снимку — пользователь увидит ту же карточку.
   */
  function deleteCurrent(): void {
    if (pendingRef.current !== null || !module.isOwner) {
      return;
    }

    const previous = stateRef.current;
    const card = previous.queue[previous.index];

    if (card === undefined) {
      return;
    }

    pendingRef.current = 'delete';
    setPending('delete');
    setError(null);
    stopSpeech();

    const nextLearned = new Set(previous.learned);
    nextLearned.delete(card.id);
    const nextUnlearned = new Set(previous.unlearned);
    nextUnlearned.delete(card.id);
    const deleted = new Set(previous.deleted);
    deleted.add(card.id);
    const availableCards = cards.filter((item) => !deleted.has(item.id));

    let nextQueue = previous.queue.filter((item) => item.id !== card.id);
    let nextIndex = previous.index;
    let startsNewRound = false;

    // Удалили последнюю карточку круга: отложенные возвращаются в новый круг,
    // иначе изучение модуля закончено.
    if (nextIndex >= nextQueue.length) {
      nextIndex = 0;
      startsNewRound = nextUnlearned.size > 0;

      if (startsNewRound) {
        nextUnlearned.clear();
        nextQueue = buildRound(
          availableCards,
          nextLearned,
          nextUnlearned,
          DEFAULT_STUDY_SETTINGS.order,
          null,
        );
        setRound((value) => value + 1);
      } else {
        nextQueue = [];
      }
    }

    const nextCard = nextQueue[nextIndex] ?? null;

    if (nextCard === null) {
      setJustFinished(true);
    }

    setViewKey((value) => value + 1);
    commit({
      learned: nextLearned,
      unlearned: nextUnlearned,
      deleted,
      queue: nextQueue,
      index: nextIndex,
      stage: firstStage(nextCard ?? undefined, module.isOwner),
      phase: nextCard === null ? 'finished' : 'study',
      startsNewRound: false,
    });

    // В кэше прогресса удалённой карточки быть не должно: сервер удалит её
    // строку каскадом, но экран не должен ждать перечитывания.
    queryClient.setQueryData(
      progressKey,
      buildProgress(module.id, availableCards, nextLearned, nextUnlearned, nextCard?.id ?? null),
    );

    // Сначала дожидаемся ответов, уже поставленных в очередь: удаление должно
    // идти после них. Затем переносим «текущую» карточку на следующую, а если
    // удаление закончило круг — тем же запросом сбрасываем «Не изучено»,
    // иначе при следующем входе экран покажет «Модуль пройден!».
    void enqueueProgressSave(module.id, async () => {
      await deleteCard(card.id);

      try {
        await setCurrentCard(module.id, nextCard?.id ?? null, startsNewRound);
      } catch {
        // Карточка уже удалена: позиция «текущей» не критична — при следующем
        // входе прогресс перечитается с сервера.
      }
    })
      .then(
        () => {
          // Обновление кэша не должно откатывать уже успешное удаление.
          void Promise.all([
            queryClient.invalidateQueries({ queryKey: moduleKeys.cards(module.id) }),
            queryClient.invalidateQueries({ queryKey: moduleKeys.detail(module.id) }),
            queryClient.invalidateQueries({ queryKey: moduleKeys.list() }),
            queryClient.invalidateQueries({ queryKey: progressKey }),
          ]).catch(() => undefined);
        },
        (deleteError: unknown) => {
          // Сервер не удалил карточку — возвращаем очередь и прогресс как было.
          commit(previous);
          setJustFinished(false);
          setViewKey((value) => value + 1);
          queryClient.setQueryData(
            progressKey,
            buildProgress(
              module.id,
              cards,
              previous.learned,
              previous.unlearned,
              previous.queue[previous.index]?.id ?? null,
            ),
          );
          setError(describeError(deleteError, t('study.deleteCardError')));
          void queryClient.invalidateQueries({ queryKey: progressKey });
        },
      )
      .finally(() => {
        pendingRef.current = null;
        setPending(null);
      });
  }

  async function handleReset(): Promise<void> {
    if (pendingRef.current !== null) {
      return;
    }

    pendingRef.current = 'reset';
    setPending('reset');
    setError(null);

    try {
      // Сначала дожидаемся отправленных ответов, чтобы очистка была последней.
      await waitForProgressSaves(module.id);
      await resetModuleProgress(module.id);
      queryClient.setQueryData(progressKey, {
        moduleId: module.id,
        currentCardId: null,
        cards: [],
      });
      await onReload();
    } catch (resetError) {
      setError(describeError(resetError, t('study.resetError')));
    } finally {
      pendingRef.current = null;
      setPending(null);
    }
  }

  async function handleRefresh(): Promise<void> {
    if (pendingRef.current !== null) {
      return;
    }

    pendingRef.current = 'refresh';
    setPending('refresh');
    setError(null);

    try {
      await waitForProgressSaves(module.id);
      await onReload();
    } catch (reloadError) {
      setError(describeError(reloadError, t('study.refreshError')));
    } finally {
      pendingRef.current = null;
      setPending(null);
    }
  }

  const card = state.queue[state.index] ?? null;
  const studying = state.phase === 'study' && card !== null;
  const busy = pending !== null;

  // Считаем только карточки модуля: в прогрессе могли остаться удалённые.
  // Только что удалённые свайпом не ждут перечитывания списка с сервера.
  const visibleCards = cards.filter((item) => !state.deleted.has(item.id));
  const learnedCount = visibleCards.reduce(
    (count, item) => (state.learned.has(item.id) ? count + 1 : count),
    0,
  );
  const unlearnedCount = visibleCards.reduce(
    (count, item) => (state.unlearned.has(item.id) ? count + 1 : count),
    0,
  );
  const remainingCount = Math.max(visibleCards.length - learnedCount - unlearnedCount, 0);

  // Залипшая «Обратная сторона» меняет сторону местами: первой показываем
  // сторону перевода, а исходный термин остаётся на обороте.
  const firstSide = resolveStudySide(showBackFirst);

  const frontTerm =
    card === null ? '' : firstSide === 'source' ? card.termSource : card.termTarget;
  const backTerm =
    card === null ? '' : firstSide === 'source' ? card.termTarget : card.termSource;

  // Видимая сторона и её язык: озвучиваем именно то, что сейчас на карточке.
  const frontLanguageCode =
    firstSide === 'source' ? module.sourceLanguageCode : module.targetLanguageCode;
  const backLanguageCode =
    firstSide === 'source' ? module.targetLanguageCode : module.sourceLanguageCode;
  const flipped = state.stage === 'back';
  const shownSide = flipped ? 'back' : 'front';
  const shownTerm = flipped ? backTerm : frontTerm;
  const shownLanguageCode = flipped ? backLanguageCode : frontLanguageCode;

  // Карточка с изображением начинает с картинки: термин (и его озвучка)
  // открывается по нажатию, а после обратной стороны круг начинается заново.
  // Байты изображений отдаются только загрузившему, поэтому в чужом модуле
  // картинки нет — и ждать нажатия на пустой карточке незачем.
  const termHidden = state.stage === 'image';
  const frontImage =
    termHidden && card !== null && card.fileId !== null ? (
      <CardImage
        fileId={card.fileId}
        alt={t('study.imageAlt')}
        className="study-flashcard-image"
        placeholder={<span className="study-flashcard-image-skeleton" aria-hidden="true" />}
      />
    ) : undefined;

  // Чекбокс «Письмо» стоит справа от кнопки «Обратная сторона» и в панели
  // управления, и на экране пройденного модуля.
  const writingToggle = (
    <label className="checkbox-field study-writing-toggle" title={t('study.writingHint')}>
      <input
        type="checkbox"
        checked={writingEnabled}
        onChange={(event) => toggleWriting(event.target.checked)}
      />
      <span>{t('study.writing')}</span>
    </label>
  );

  return (
    <>
      {/* Начало нового круга: весь экран коротко вспыхивает чёрным. Ключ по
          номеру круга перезапускает анимацию при каждом новом круге. */}
      {round > 0 && state.phase === 'study' && (
        <div key={round} className="study-round-blackout" aria-hidden="true" />
      )}

      <StudyCounters
        unlearned={unlearnedCount}
        remaining={remainingCount}
        learned={learnedCount}
        busy={busy}
        onUnlearnedPress={studying ? () => answer('down') : undefined}
        onLearnedPress={studying ? () => answer('up') : undefined}
      />

      {state.phase === 'study' && card !== null ? (
        <>
          <div className="study-deck">
            <FlashCard
              key={`${card.id}-${viewKey}`}
              front={frontTerm}
              back={backTerm}
              flipped={flipped}
              onFlip={flip}
              onAnswer={answer}
              onDelete={module.isOwner ? deleteCurrent : undefined}
              frontImage={frontImage}
            />
            {!termHidden && (
              <SpeechButton
                className="speech-button-overlay"
                speechKey={`study:${card.id}:${shownSide}`}
                text={shownTerm}
                languageCode={shownLanguageCode}
              />
            )}
          </div>
          {/* Режим «Письмо»: поле под карточкой. Оно вне карточки, поэтому не
              мешает её свайпам; переворот ввод не блокирует. */}
          {writingEnabled && (
            <input
              className="study-writing"
              type="text"
              value={writingValue}
              onChange={(event) => handleWritingChange(event.target.value)}
              placeholder={t('study.writingPlaceholder')}
              aria-label={t('study.writingAria')}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          )}
        </>
      ) : justFinished ? (
        // Завершили модуль только что: кубок + салют, экран сам уходит к списку.
        <TrophyView learned={learnedCount} total={visibleCards.length} />
      ) : (
        // Уже пройденный модуль: кубок больше не показываем, а даём начать заново.
        <div className="study-trophy">
          <h2>{t('trophy.title')}</h2>
          <p className="muted">
            {t('trophy.summary', { learned: learnedCount, total: visibleCards.length })}
          </p>
          <div className="study-trophy-actions">
            <button
              type="button"
              className="button study-reset-button"
              onClick={() => void handleReset()}
              disabled={busy}
            >
              {pending === 'reset' ? t('study.resetting') : t('study.reset')}
            </button>
            {/* Настройка первого языка доступна и до нового круга: она
                переживает сброс прогресса. */}
            <button
              type="button"
              className={`button button-secondary study-side-button${
                showBackFirst ? ' is-active' : ''
              }`}
              onClick={toggleShowBackFirst}
              aria-pressed={showBackFirst}
              title={t('study.showBackFirstHint')}
            >
              {t('study.showBackFirst')}
            </button>
            {writingToggle}
          </div>
        </div>
      )}

      {error !== null && (
        <div className="form-error study-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="link-button"
            onClick={() => void handleRefresh()}
            disabled={busy}
          >
            {t('study.refreshProgress')}
          </button>
        </div>
      )}

      {/* На экране финала кнопок нет: после салюта экран сам уходит к списку
          модулей, поэтому «Начать заново» показываем только во время учёбы. */}
      {state.phase === 'study' && (
        <div className="study-controls">
          <button
            type="button"
            className="button button-secondary study-reset-button"
            onClick={() => void handleReset()}
            disabled={busy}
          >
            {pending === 'reset' ? t('study.resetting') : t('study.reset')}
          </button>
          {/* Залипающая кнопка: нажатое состояние остаётся до повторного
              нажатия и переживает перезагрузку страницы. */}
          <button
            type="button"
            className={`button button-secondary study-side-button${
              showBackFirst ? ' is-active' : ''
            }`}
            onClick={toggleShowBackFirst}
            aria-pressed={showBackFirst}
            title={t('study.showBackFirstHint')}
          >
            {t('study.showBackFirst')}
          </button>
          {writingToggle}
        </div>
      )}
    </>
  );
}
