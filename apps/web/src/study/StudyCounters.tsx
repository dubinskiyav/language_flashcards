import { useI18n } from '../i18n/I18nContext';

interface StudyCountersProps {
  /** Сколько карточек отмечено как «не выучена» свайпом вниз. */
  unlearned: number;
  /** Сколько карточек ещё не оценено ни вверх, ни вниз. */
  remaining: number;
  /** Сколько карточек изучено. */
  learned: number;
  /** Подсветка начала нового круга: отложенные карточки вернулись в «Осталось». */
  flash?: boolean;
  /** Идёт сохранение предыдущего ответа — кнопки-счётчики временно неактивны. */
  busy?: boolean;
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
  /** Пока идёт сохранение, ответ второй раз не отправляем. */
  disabled?: boolean;
}

/** Один счётчик: цифра и подпись, при нажатии — кнопка с ответом. */
function Counter({ value, label, className, accessibilityLabel, onPress, disabled }: CounterProps) {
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
      disabled={disabled}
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
  flash = false,
  busy = false,
  onUnlearnedPress,
  onLearnedPress,
}: StudyCountersProps) {
  const { t } = useI18n();

  return (
    <div className={`study-counters${flash ? ' is-round-flash' : ''}`}>
      <Counter
        value={unlearned}
        label={t('study.unlearned')}
        className="study-counter-unlearned"
        accessibilityLabel={t('study.unlearnedAria')}
        onPress={onUnlearnedPress}
        disabled={busy}
      />
      <Counter value={remaining} label={t('study.remaining')} />
      <Counter
        value={learned}
        label={t('study.learned')}
        className="study-counter-learned"
        accessibilityLabel={t('study.learnedAria')}
        onPress={onLearnedPress}
        disabled={busy}
      />
    </div>
  );
}
