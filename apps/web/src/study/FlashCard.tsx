import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';

import { useI18n } from '../i18n/I18nContext';

/** Смещение, после которого жест считается свайпом (в любую сторону). */
const SWIPE_THRESHOLD = 90;
/** Минимальное смещение, после которого жест перестаёт быть нажатием. */
const MOVE_THRESHOLD = 8;

/** Направление свайпа: вверх — выучил, вниз — не выучил. */
export type SwipeDirection = 'up' | 'down';

interface FlashCardProps {
  /** Текст лицевой стороны. */
  front: string;
  /** Текст обратной стороны. */
  back: string;
  /** Показана ли обратная сторона. */
  flipped: boolean;
  /** Тап по карточке — переворот. */
  onFlip: () => void;
  /** Свайп вверх/вниз — ответ по карточке. */
  onAnswer: (direction: SwipeDirection) => void;
  /**
   * Свайп влево — удалить карточку. Не передан — жест влево игнорируется
   * (например, когда удалять карточку нельзя).
   */
  onDelete?: () => void;
  /**
   * Изображение вместо лицевой стороны: карточка сначала показывает картинку,
   * а термин открывается по нажатию.
   */
  frontImage?: ReactNode;
}

type GestureMode = 'swipe' | 'delete' | 'scroll' | 'ignored' | null;

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  startScrollTop: number;
  scroll: HTMLDivElement | null;
  mode: GestureMode;
}

/**
 * Карточка с переворотом, вертикальным свайпом-ответом и удалением влево.
 *
 * Длинный текст прокручивается тем же пальцем: если в направлении движения
 * есть куда скроллить — жест листает текст, иначе становится ответом.
 */
export function FlashCard({
  front,
  back,
  flipped,
  onFlip,
  onAnswer,
  onDelete,
  frontImage,
}: FlashCardProps) {
  const { t } = useI18n();
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);

  /**
   * На телефоне браузер запускает нативную прокрутку раньше первого
   * `pointermove`: жест обрывается `pointercancel`, и свайп не доживает до
   * порога. Поэтому во время касания внутри карточки гасим нативный скролл
   * сами. `touchmove` из JSX не годится — React вешает его пассивным, и
   * `preventDefault` из него не действует; нужен свой слушатель с
   * `passive: false`.
   */
  useEffect(() => {
    const element = rootRef.current;

    if (element === null) {
      return;
    }

    const blockNativeScroll = (event: TouchEvent): void => {
      // Прокрутку текста карточка делает сама, по scrollTop.
      if (gestureRef.current !== null) {
        event.preventDefault();
      }
    };

    element.addEventListener('touchmove', blockNativeScroll, { passive: false });

    return () => {
      element.removeEventListener('touchmove', blockNativeScroll);
    };
  }, []);

  function activeScroll(): HTMLDivElement | null {
    return flipped ? backRef.current : frontRef.current;
  }

  function canScroll(scroll: HTMLDivElement | null, dy: number): boolean {
    if (scroll === null) {
      return false;
    }

    const maxScroll = scroll.scrollHeight - scroll.clientHeight;

    if (maxScroll <= 1) {
      return false;
    }

    if (dy > 0) {
      return scroll.scrollTop > 1;
    }

    if (dy < 0) {
      return scroll.scrollTop < maxScroll - 1;
    }

    return false;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) {
      return;
    }

    const scroll = activeScroll();
    // На iOS Safari захват может бросить, если палец уже оторван: жест от
    // этого не должен разваливаться — события и так идут в эту карточку.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Захват не критичен: без него доставку держит сам контейнер карточки.
    }

    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScrollTop: scroll?.scrollTop ?? 0,
      scroll,
      mode: null,
    };
    setDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const gesture = gestureRef.current;

    if (gesture === null || gesture.pointerId !== event.pointerId) {
      return;
    }

    const dy = event.clientY - gesture.startY;
    const dx = event.clientX - gesture.startX;

    if (gesture.mode === null) {
      if (Math.abs(dy) < MOVE_THRESHOLD && Math.abs(dx) < MOVE_THRESHOLD) {
        return;
      }

      if (Math.abs(dy) < Math.abs(dx)) {
        // Влево — удаление, вправо — не жест карточки: не мешаем нажатию.
        gesture.mode = dx < 0 && onDelete !== undefined ? 'delete' : 'ignored';
        return;
      }

      gesture.mode = canScroll(gesture.scroll, dy) ? 'scroll' : 'swipe';
    }

    if (gesture.mode === 'ignored') {
      return;
    }

    event.preventDefault();

    if (gesture.mode === 'scroll') {
      const scroll = gesture.scroll;

      if (scroll !== null) {
        const maxScroll = Math.max(scroll.scrollHeight - scroll.clientHeight, 0);
        scroll.scrollTop = Math.min(Math.max(gesture.startScrollTop - dy, 0), maxScroll);
      }

      return;
    }

    if (gesture.mode === 'delete') {
      setDragX(dx);
      setDragY(0);
      return;
    }

    setDragX(0);
    setDragY(dy);
  }

  function finishGesture(event: ReactPointerEvent<HTMLDivElement>): void {
    const gesture = gestureRef.current;

    if (gesture === null || gesture.pointerId !== event.pointerId) {
      return;
    }

    gestureRef.current = null;
    setDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (gesture.mode === 'delete') {
      const dx = event.clientX - gesture.startX;
      setDragX(0);
      setDragY(0);

      if (dx < -SWIPE_THRESHOLD) {
        onDelete?.();
      }

      return;
    }

    if (gesture.mode === 'swipe') {
      const dy = event.clientY - gesture.startY;
      setDragY(0);

      if (dy < -SWIPE_THRESHOLD) {
        onAnswer('up');
        return;
      }

      if (dy > SWIPE_THRESHOLD) {
        onAnswer('down');
      }

      return;
    }

    if (gesture.mode === null) {
      const dy = event.clientY - gesture.startY;
      const dx = event.clientX - gesture.startX;

      if (Math.abs(dy) < MOVE_THRESHOLD && Math.abs(dx) < MOVE_THRESHOLD) {
        onFlip();
      }
    }
  }

  function cancelGesture(): void {
    gestureRef.current = null;
    setDragging(false);
    setDragX(0);
    setDragY(0);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      onFlip();
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      onAnswer('up');
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onAnswer('down');
    }
  }

  const learnedOpacity = Math.min(Math.max(-dragY / SWIPE_THRESHOLD, 0), 1);
  const unlearnedOpacity = Math.min(Math.max(dragY / SWIPE_THRESHOLD, 0), 1);
  const deleteOpacity = Math.min(Math.max(-dragX / SWIPE_THRESHOLD, 0), 1);

  return (
    <div
      ref={rootRef}
      className={`study-flashcard${dragging ? ' is-dragging' : ''}`}
      style={{ transform: `translate(${dragX}px, ${dragY}px)` }}
      role="button"
      tabIndex={0}
      aria-label={t('study.cardAria')}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishGesture}
      onPointerCancel={cancelGesture}
      onKeyDown={handleKeyDown}
    >
      {onDelete !== undefined && (
        <span
          className="study-swipe-badge study-swipe-badge-delete"
          style={{ opacity: deleteOpacity }}
          aria-hidden="true"
        >
          {t('study.swipeDelete')}
        </span>
      )}
      <span
        className="study-swipe-badge study-swipe-badge-learned"
        style={{ opacity: learnedOpacity }}
        aria-hidden="true"
      >
        {t('study.swipeLearned')}
      </span>
      <span
        className="study-swipe-badge study-swipe-badge-unlearned"
        style={{ opacity: unlearnedOpacity }}
        aria-hidden="true"
      >
        {t('study.swipeUnlearned')}
      </span>

      <div className={`study-flashcard-inner${flipped ? ' is-flipped' : ''}`}>
        <div
          className={`study-flashcard-face study-flashcard-front${
            flipped ? ' is-hidden-face' : ''
          }`}
        >
          <div ref={frontRef} className="study-flashcard-scroll">
            <div
              className={`study-flashcard-content${
                frontImage === undefined ? '' : ' study-flashcard-content-image'
              }`}
            >
              {frontImage === undefined ? (
                <span className="study-flashcard-term">{front}</span>
              ) : (
                frontImage
              )}
            </div>
          </div>
        </div>

        <div
          className={`study-flashcard-face study-flashcard-back${
            flipped ? '' : ' is-hidden-face'
          }`}
        >
          <div ref={backRef} className="study-flashcard-scroll">
            <div className="study-flashcard-content">
              <span className="study-flashcard-term">{back}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
