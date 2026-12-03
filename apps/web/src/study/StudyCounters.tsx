interface StudyCountersProps {
  /** Сколько карточек отмечено как «не выучена» свайпом вниз. */
  unlearned: number;
  /** Сколько карточек ещё не оценено ни вверх, ни вниз. */
  remaining: number;
  /** Сколько карточек изучено. */
  learned: number;
  /** Нажатие на «Не изучено»: то же, что свайп вниз. */
  onUnlearnedPress?: () => void;
  /** Нажатие на «Изучено»: то же, что свайп вверх. */
  onLearnedPress?: () => void;
}

interface CounterProps {
  value: number;
  label: string;
  className?: string;
  accessibilityLabel?: string;
  onPress?: () => void;
}

/** Один счётчик: цифра и подпись, при нажатии — кнопка с ответом. */
function Counter({ value, label, className, accessibilityLabel, onPress }: CounterProps) {
  const content = (
    <>
      <span className="study-counter-value">{value}</span>
      <span className="study-counter-label">{label}</span>
    </>
  );

  if (onPress === undefined) {
    return <div className={`study-counter ${className ?? ''}`}>{content}</div>;
  }

  return (
    <button
      type="button"
      className={`study-counter ${className ?? ''}`}
      aria-label={accessibilityLabel}
      onClick={onPress}
    >
      {content}
    </button>
  );
}

/** Верхняя строка модуля: «Не изучено — Осталось — Изучено». */
export function StudyCounters({
  unlearned,
  remaining,
  learned,
  onUnlearnedPress,
  onLearnedPress,
}: StudyCountersProps) {
  return (
    <div className="study-counters">
      <Counter
        value={unlearned}
        label="Не изучено"
        className="study-counter-unlearned"
        accessibilityLabel="Не изучено, отметить карточку как невыученную"
        onPress={onUnlearnedPress}
      />
      <Counter value={remaining} label="Осталось" />
      <Counter
        value={learned}
        label="Изучено"
        className="study-counter-learned"
        accessibilityLabel="Изучено, отметить карточку как выученную"
        onPress={onLearnedPress}
      />
    </div>
  );
}
