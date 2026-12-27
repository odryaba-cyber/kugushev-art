import { useEffect, useRef } from 'react';
import type { MouseEvent } from 'react';
import type { HallId } from '../types';
import { HALLS } from './constants';
import { Monogram } from './Monogram';
import { IconHelp, IconList, IconPlay, IconRestart } from './icons';
import { useDialogFocus } from './useDialogFocus';

interface PauseViewProps {
  hall: HallId;
  soundEnabled: boolean;
  isTouch: boolean;
  onResume: () => void;
  onOpenIndex: () => void;
  onOpenHelp: () => void;
  onRestart: () => void;
  onToggleSound: () => void;
}

function SoundSwitch({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="gu-switch" onClick={onToggle}>
      <span className="gu-switch__label">Звук галереи</span>
      <span className="gu-switch__track" aria-hidden="true">
        <span className="gu-switch__knob" />
      </span>
    </button>
  );
}

export function PauseView({
  hall,
  soundEnabled,
  isTouch,
  onResume,
  onOpenIndex,
  onOpenHelp,
  onRestart,
  onToggleSound,
}: PauseViewProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const meta = HALLS[hall];
  useDialogFocus(cardRef);

  // Esc на паузе возвращает к прогулке (приложение обрабатывает Esc
  // в exploring / index / help, а здесь — свой случай).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onResume();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onResume]);

  const onBackdrop = (event: MouseEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) onResume();
  };

  return (
    <section className="gu-modal gu-pause" aria-label="Пауза" onClick={onBackdrop}>
      <div
        className="gu-pause__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gu-pause-title"
        ref={cardRef}
      >
        <div className="gu-pause__lead">
          <Monogram size="md" />
          <p className="gu-eyebrow gu-pause__eyebrow">Прогулка приостановлена</p>
          <h2 className="gu-pause__title" id="gu-pause-title">
            Пауза
          </h2>
          <p className="gu-pause__hall">
            <span className="gu-pause__hall-num" aria-hidden="true">
              {meta.numeral}
            </span>
            <span>{meta.name}</span>
            <span className="gu-pause__hall-theme">{meta.theme}</span>
          </p>
          <p className="gu-pause__hint">
            {isTouch ? (
              <span>Слева&nbsp;— идти, справа&nbsp;— смотреть</span>
            ) : (
              <>
                <span className="gu-pause__hint-item">
                  <kbd className="gu-kbd">W A S D</kbd>
                  <span>идти</span>
                </span>
                <span className="gu-pause__hint-sep" aria-hidden="true">
                  ·
                </span>
                <span className="gu-pause__hint-item">
                  <kbd className="gu-kbd">мышь</kbd>
                  <span>смотреть</span>
                </span>
                <span className="gu-pause__hint-sep" aria-hidden="true">
                  ·
                </span>
                <span className="gu-pause__hint-item">
                  <kbd className="gu-kbd">Shift</kbd>
                  <span>быстрее</span>
                </span>
              </>
            )}
          </p>
        </div>

        <div className="gu-pause__actions">
          <button type="button" className="gu-btn gu-btn--primary gu-pause__resume" onClick={onResume} data-autofocus>
            <IconPlay />
            <span>Продолжить</span>
          </button>
          <button type="button" className="gu-btn gu-btn--ghost" onClick={onOpenIndex}>
            <IconList />
            <span>К списку работ</span>
          </button>
          <button type="button" className="gu-btn gu-btn--ghost" onClick={onOpenHelp}>
            <IconHelp />
            <span>Как управлять</span>
          </button>

          <div className="gu-pause__meta">
            <SoundSwitch checked={soundEnabled} onToggle={onToggleSound} />
            <button type="button" className="gu-btn gu-btn--text gu-pause__restart" onClick={onRestart}>
              <IconRestart />
              <span>Начать с начала</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
