import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';

import { useI18n } from '../i18n/I18nContext';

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
    offsetX: (Math.random() - 0.5) * 420,
    offsetY: -80 - Math.random() * 260,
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
}

/** Финал модуля: кубок, салют и кнопка возврата. */
export function TrophyView({ learned, total }: TrophyViewProps) {
  const pieces = useMemo(createConfetti, []);
  const { t } = useI18n();

  return (
    <div className="study-trophy">
      <div className="study-confetti" aria-hidden="true">
        {pieces.map((piece, index) => (
          <span
            key={index}
            className="study-confetti-piece"
            style={
              {
                backgroundColor: piece.color,
                width: `${piece.size}px`,
                height: `${piece.size}px`,
                animationDelay: `${piece.delay}ms`,
                '--confetti-x': `${piece.offsetX}px`,
                '--confetti-y': `${piece.offsetY}px`,
                '--confetti-rotate': `${piece.rotation}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="study-trophy-icon" aria-hidden="true">
        🏆
      </div>
      <h2>{t('trophy.title')}</h2>
      <p className="muted">{t('trophy.summary', { learned, total })}</p>
      <Link className="button" to="/">
        {t('trophy.toModules')}
      </Link>
    </div>
  );
}
