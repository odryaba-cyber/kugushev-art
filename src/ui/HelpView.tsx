import { useRef } from 'react';
import type { MouseEvent } from 'react';
import { IconClose } from './icons';
import { useDialogFocus } from './useDialogFocus';

interface HelpViewProps {
  isTouch: boolean;
  onCloseHelp: () => void;
}

interface HelpRow {
  key: string;
  text: string;
}

const DESKTOP_CONTROLS: HelpRow[] = [
  { key: 'W A S D', text: 'Идти по залу. Стрелки работают так же.' },
  { key: 'мышь', text: 'Осматриваться по сторонам.' },
  { key: 'Shift', text: 'Идти быстрее.' },
  { key: 'E', text: 'Рассмотреть картину, на которую смотрите.' },
  { key: 'Esc', text: 'Пауза: список работ, звук и возврат к прогулке.' },
];

const TOUCH_CONTROLS: HelpRow[] = [
  { key: 'Слева', text: 'Коснитесь и ведите пальцем — идти.' },
  { key: 'Справа', text: 'Проведите пальцем — осматриваться.' },
  { key: 'Внизу', text: 'Кнопка «Рассмотреть», когда вы смотрите на картину.' },
  { key: 'Справа вверху', text: 'Звук, список работ и пауза.' },
];

const DESKTOP_TIPS: string[] = [
  'Подойдите ближе к картине — внизу появится её название и подсказка «E — рассмотреть».',
  'В карточке работы листайте стрелками ← → или кнопками у изображения. Esc закроет карточку.',
  'Все работы собраны в списке: нажмите Esc, затем «К списку работ» — и можно сразу перейти к любой картине.',
  'Звук выключается кнопкой с динамиком в правом верхнем углу или переключателем в паузе (Esc).',
];

const TOUCH_TIPS: string[] = [
  'Подойдите ближе к картине — внизу появится название работы и кнопка «Рассмотреть».',
  'В карточке работы листайте кнопками-стрелками по краям изображения.',
  'Список работ — кнопка в правом верхнем углу: оттуда можно сразу перейти к любой картине.',
  'Звук выключается кнопкой с динамиком в любой момент.',
];

export function HelpView({ isTouch, onCloseHelp }: HelpViewProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  useDialogFocus(cardRef);

  const controls = isTouch ? TOUCH_CONTROLS : DESKTOP_CONTROLS;
  const tips = isTouch ? TOUCH_TIPS : DESKTOP_TIPS;

  const onBackdrop = (event: MouseEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) onCloseHelp();
  };

  return (
    <section className="gu-modal gu-help" aria-label="Как это устроено" onClick={onBackdrop}>
      <div
        className="gu-help__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gu-help-title"
        ref={cardRef}
      >
        <header className="gu-help__head">
          <div>
            <p className="gu-eyebrow">Путеводитель</p>
            <h2 className="gu-help__title" id="gu-help-title">
              Как это устроено
            </h2>
          </div>
          <button
            type="button"
            className="gu-close"
            onClick={onCloseHelp}
            aria-label="Закрыть подсказку"
            data-autofocus
          >
            <IconClose />
          </button>
        </header>

        <div className="gu-help__body gu-scroll">
          <section aria-labelledby="gu-help-controls">
            <h3 className="gu-help__h" id="gu-help-controls">
              {isTouch ? 'Жесты' : 'Управление'}
            </h3>
            <ul className="gu-keys">
              {controls.map((row) => (
                <li key={row.key}>
                  <span className="gu-keys__key">
                    <kbd className="gu-kbd gu-keys__kbd">{row.key}</kbd>
                  </span>
                  <span className="gu-keys__desc">{row.text}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="gu-help-tips">
            <h3 className="gu-help__h" id="gu-help-tips">
              В залах
            </h3>
            <ul className="gu-tips">
              {tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="gu-help__foot">
          <p className="gu-help__note">Не торопитесь — картины любят внимание.</p>
          <button type="button" className="gu-btn gu-btn--primary gu-help__ok" onClick={onCloseHelp}>
            Понятно
          </button>
        </footer>
      </div>
    </section>
  );
}
