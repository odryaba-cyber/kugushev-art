import type { FC } from 'react';
import type { GalleryUIProps } from './types';
import './ui.css';
import { LoadingView } from './LoadingView';
import { IntroView } from './IntroView';
import { ExploreHud } from './ExploreHud';
import { PauseView } from './PauseView';
import { IndexView } from './IndexView';
import { HelpView } from './HelpView';
import { ArtworkView } from './ArtworkView';

/**
 * Весь 2D-интерфейс поверх 3D-галереи. Получает состояние только через
 * GalleryUIProps и сам ничего не знает о сцене, звуке и навигации.
 * Разметка рендерится в существующий #ui-root.
 */
export const GalleryOverlay: FC<GalleryUIProps> = ({
  artworks,
  view,
  loadingProgress,
  hall,
  activeArtwork,
  focusedArtwork,
  player,
  soundEnabled,
  isTouch,
  onEnter,
  onResume,
  onOpenIndex,
  onCloseIndex,
  onOpenHelp,
  onCloseHelp,
  onOpenArtwork,
  onCloseArtwork,
  onStepArtwork,
  onTeleport,
  onToggleSound,
  onRestart,
  onPause,
}) => {
  const hud = (
    <ExploreHud
      hall={hall}
      focusedArtwork={focusedArtwork}
      player={player}
      soundEnabled={soundEnabled}
      isTouch={isTouch}
      onOpenIndex={onOpenIndex}
      onOpenArtwork={onOpenArtwork}
      onPause={onPause}
      onToggleSound={onToggleSound}
    />
  );

  return (
    <div
      className={`gallery-ui gallery-ui--${view}`}
      data-view={view}
      data-touch={isTouch ? 'true' : 'false'}
    >
      {view === 'loading' && <LoadingView progress={loadingProgress} />}

      {view === 'intro' && (
        <IntroView
          artworks={artworks}
          soundEnabled={soundEnabled}
          isTouch={isTouch}
          onEnter={onEnter}
          onOpenHelp={onOpenHelp}
          onToggleSound={onToggleSound}
        />
      )}

      {view === 'exploring' && hud}

      {view === 'paused' && (
        <PauseView
          hall={hall}
          soundEnabled={soundEnabled}
          isTouch={isTouch}
          onResume={onResume}
          onOpenIndex={onOpenIndex}
          onOpenHelp={onOpenHelp}
          onRestart={onRestart}
          onToggleSound={onToggleSound}
        />
      )}

      {view === 'index' && (
        <IndexView
          artworks={artworks}
          isTouch={isTouch}
          onCloseIndex={onCloseIndex}
          onTeleport={onTeleport}
        />
      )}

      {view === 'help' && <HelpView isTouch={isTouch} onCloseHelp={onCloseHelp} />}

      {view === 'artwork' &&
        (activeArtwork ? (
          <ArtworkView
            artwork={activeArtwork}
            artworks={artworks}
            onCloseArtwork={onCloseArtwork}
            onStepArtwork={onStepArtwork}
          />
        ) : (
          // Защита от рассогласованного состояния: без activeArtwork
          // показываем HUD, чтобы экран не остался пустым.
          hud
        ))}
    </div>
  );
};

export default GalleryOverlay;
