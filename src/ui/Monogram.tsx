import { ARTIST_CITY, ARTIST_NAME } from './constants';

export type MonogramSize = 'sm' | 'md' | 'lg';

/**
 * Личный знак галереи: литера «К» в двойном тонком кольце.
 * Декоративный элемент — текстовая подпись всегда идёт рядом.
 */
export function Monogram({ size = 'md' }: { size?: MonogramSize }) {
  return (
    <span className={`gu-mono gu-mono--${size}`} aria-hidden="true">
      <span className="gu-mono__letter">К</span>
    </span>
  );
}

/** Бренд-блок для стартового экрана: знак + «КУГУШЕВ» + подзаголовок. */
export function Brand({ size = 'md', subtitle = true }: { size?: MonogramSize; subtitle?: boolean }) {
  return (
    <div className="gu-brand">
      <Monogram size={size} />
      <div className="gu-brand__text">
        <span className="gu-brand__name">КУГУШЕВ</span>
        {subtitle && (
          <span className="gu-brand__sub">
            {ARTIST_NAME} · {ARTIST_CITY}
          </span>
        )}
      </div>
    </div>
  );
}
