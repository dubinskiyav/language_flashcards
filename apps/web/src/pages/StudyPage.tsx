import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { fetchCards } from '../api/cards';
import { ApiError } from '../api/http';
import { fetchModule } from '../api/modules';
import {
  fetchModuleProgress,
  resetModuleProgress,
  saveCardAnswer,
  setCurrentCard,
} from '../api/progress';
import { moduleKeys } from '../api/queryKeys';
import type { Card, Module, ModuleProgress } from '../api/types';
import { FlashCard } from '../study/FlashCard';
import type { SwipeDirection } from '../study/FlashCard';
import { buildRound } from '../study/queue';
import { DEFAULT_STUDY_SETTINGS } from '../study/settings';
import { StudyCounters } from '../study/StudyCounters';
import { TrophyView } from '../study/TrophyView';
import { describeError } from '../utils/errors';
import { cardsCountLabel } from '../utils/plural';

/** Экран изучения модуля: карточки, прогресс и ответы свайпом. */
export function StudyPage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const queryClient = useQueryClient();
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
    queryFn: () => fetchModuleProgress(moduleId),
    enabled,
    staleTime: Infinity,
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
        <h1>Изучение</h1>
        <p className="form-error" role="alert">
          Модуль не найден
        </p>
        <p>
          <Link to="/">← Ко всем модулям</Link>
        </p>
      </section>
    );
  }

  const error = moduleQuery.error ?? cardsQuery.error ?? progressQuery.error;

  if (moduleQuery.isPending || cardsQuery.isPending || progressQuery.isPending) {
    return <p className="muted">Загружаем карточки…</p>;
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
          <Link to="/">← Ко всем модулям</Link>
        </p>
        <h1>Изучение</h1>
        <p className="form-error" role="alert">
          {notFound
            ? 'Модуль не найден или недоступен'
            : describeError(error, 'Не удалось загрузить модуль')}
        </p>
        <button type="button" className="button" onClick={() => void reload()}>
          Повторить
        </button>
      </section>
    );
  }

  const module = moduleQuery.data;
  const cards = cardsQuery.data;
  const progress = progressQuery.data;

  return (
    <section className="page study-page">
      <p className="breadcrumbs">
        <Link to="/">← Ко всем модулям</Link>
      </p>

      <div className="study-page-header">
        <div>
          <h1>{module.title}</h1>
          <p className="study-page-subtitle">
            {cardsCountLabel(cards.length)} · прогресс сохраняется на сервере
          </p>
        </div>
        <Link className="button button-secondary" to={`/modules/${module.id}`}>
          К модулю
        </Link>
      </div>

      {cards.length === 0 ? (
        <div className="study-empty">
          <p className="muted">В модуле пока нет карточек.</p>
          <Link className="button button-secondary" to={`/modules/${module.id}`}>
            Добавить карточки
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
type PendingAction = 'reset' | 'refresh' | null;

interface StudyState {
  learned: ReadonlySet<string>;
  unlearned: ReadonlySet<string>;
  queue: Card[];
  index: number;
  flipped: boolean;
  phase: Phase;
}

/** Собирает состояние экрана из карточек и сохранённого прогресса. */
function createStudyState(cards: readonly Card[], progress: ModuleProgress): StudyState {
  const learned = new Set<string>();
  const unlearned = new Set<string>();

  for (const item of progress.cards) {
    if (item.isLearned) {
      learned.add(item.cardId);
      continue;
    }

    if (item.isUnlearned) {
      unlearned.add(item.cardId);
    }
  }

  const queue = buildRound(cards, learned, DEFAULT_STUDY_SETTINGS.order, progress.currentCardId);

  return {
    learned,
    unlearned,
    queue,
    index: 0,
    flipped: false,
    phase: queue.length === 0 ? 'finished' : 'study',
  };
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
  const [state, setState] = useState<StudyState>(() => createStudyState(cards, progress));
  const [viewKey, setViewKey] = useState(0);
  const [pending, setPending] = useState<PendingAction>(null);
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef(state);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const pendingRef = useRef<PendingAction>(null);
  const didSyncCurrentRef = useRef(false);

  function commit(next: StudyState): void {
    stateRef.current = next;
    setState(next);
  }

  // Текущую карточку сохраняем один раз при входе, чтобы повторный вход
  // продолжал с того же места. Ошибка не мешает учиться дальше.
  useEffect(() => {
    if (didSyncCurrentRef.current) {
      return;
    }

    didSyncCurrentRef.current = true;
    const firstCard = stateRef.current.queue[0];

    if (firstCard === undefined) {
      return;
    }

    saveChainRef.current = saveChainRef.current
      .then(() => setCurrentCard(module.id, firstCard.id))
      .catch((saveError: unknown) => {
        setError(describeError(saveError, 'Не удалось сохранить текущую карточку'));
      });
  }, [module.id]);

  function flip(): void {
    const current = stateRef.current;
    commit({ ...current, flipped: !current.flipped });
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

    // Круг закончился: следующий собирается только из невыученных, а счётчик
    // «Не изучено» начинается заново с нуля — его цифры уходят в «Осталось».
    if (nextIndex >= current.queue.length) {
      nextQueue = buildRound(cards, nextLearned, DEFAULT_STUDY_SETTINGS.order, null);
      nextIndex = 0;
      nextUnlearned.clear();
      startsNewRound = true;
    }

    const nextCard = nextQueue[nextIndex] ?? null;

    setViewKey((value) => value + 1);
    setError(null);
    commit({
      learned: nextLearned,
      unlearned: nextUnlearned,
      queue: nextQueue,
      index: nextIndex,
      flipped: false,
      phase: nextCard === null ? 'finished' : 'study',
    });

    // Запросы идут строго по очереди: иначе поздний ответ мог бы перезаписать
    // более новый прогресс на сервере.
    saveChainRef.current = saveChainRef.current
      .then(() =>
        saveCardAnswer(module.id, {
          cardId: card.id,
          answer: isLearned ? 'learned' : 'unlearned',
          nextCardId: nextCard?.id ?? null,
          startNewRound: startsNewRound,
        }),
      )
      .catch((saveError: unknown) => {
        setError(describeError(saveError, 'Не удалось сохранить ответ'));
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
      await resetModuleProgress(module.id);
      await onReload();
    } catch (resetError) {
      setError(describeError(resetError, 'Не удалось очистить прогресс'));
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
      await onReload();
    } catch (reloadError) {
      setError(describeError(reloadError, 'Не удалось перечитать данные'));
    } finally {
      pendingRef.current = null;
      setPending(null);
    }
  }

  const card = state.queue[state.index] ?? null;
  const studying = state.phase === 'study' && card !== null;
  const busy = pending !== null;

  // Считаем только карточки модуля: в прогрессе могли остаться удалённые.
  const learnedCount = cards.reduce(
    (count, item) => (state.learned.has(item.id) ? count + 1 : count),
    0,
  );
  const unlearnedCount = cards.reduce(
    (count, item) => (state.unlearned.has(item.id) ? count + 1 : count),
    0,
  );
  const remainingCount = Math.max(cards.length - learnedCount - unlearnedCount, 0);

  const frontTerm =
    card === null
      ? ''
      : DEFAULT_STUDY_SETTINGS.side === 'ru'
        ? card.termRu
        : card.termEn;
  const backTerm =
    card === null
      ? ''
      : DEFAULT_STUDY_SETTINGS.side === 'ru'
        ? card.termEn
        : card.termRu;

  return (
    <>
      <StudyCounters
        unlearned={unlearnedCount}
        remaining={remainingCount}
        learned={learnedCount}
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
              flipped={state.flipped}
              onFlip={flip}
              onAnswer={answer}
            />
          </div>

          <div className="study-answer-actions">
            <button
              type="button"
              className="study-answer-button study-answer-button-unlearned"
              onClick={() => answer('down')}
              disabled={busy}
            >
              Не выучено
            </button>
            <button
              type="button"
              className="study-answer-button study-answer-button-learned"
              onClick={() => answer('up')}
              disabled={busy}
            >
              Выучено
            </button>
          </div>

          <p className="study-hint muted">
            Свайп вверх — «выучено», вниз — «не выучено». Нажмите на карточку, чтобы перевернуть.
          </p>
        </>
      ) : (
        <TrophyView learned={learnedCount} total={cards.length} />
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
            Перечитать прогресс
          </button>
        </div>
      )}

      <div className="study-controls">
        <button
          type="button"
          className="link-button link-danger"
          onClick={() => void handleReset()}
          disabled={busy}
        >
          {pending === 'reset' ? 'Очищаем…' : 'Очистить прогресс'}
        </button>
        <button
          type="button"
          className="link-button"
          onClick={() => void handleRefresh()}
          disabled={busy}
        >
          {pending === 'refresh' ? 'Обновляем…' : 'Перечитать с сервера'}
        </button>
      </div>
    </>
  );
}
