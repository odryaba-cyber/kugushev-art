import type { Artwork, HallId } from '../types';

export type GalleryView =
  | 'loading'
  | 'intro'
  | 'exploring'
  | 'paused'
  | 'index'
  | 'help'
  | 'artwork';

export interface PlayerMarker {
  /** Мировые координаты игрока в метрах (X — восток, Z — юг). */
  x: number;
  z: number;
  /** Курс взгляда в радианах по часовой стрелке от севера: 0 — север, π/2 — восток. */
  yaw: number;
}

export interface GalleryUIProps {
  artworks: Artwork[];
  view: GalleryView;
  /** Загрузка ассетов 0…1. */
  loadingProgress: number;
  hall: HallId;
  activeArtwork: Artwork | null;
  focusedArtwork: Artwork | null;
  player: PlayerMarker;
  soundEnabled: boolean;
  isTouch: boolean;
  onEnter: () => void;
  onResume: () => void;
  onOpenIndex: () => void;
  onCloseIndex: () => void;
  onOpenHelp: () => void;
  onCloseHelp: () => void;
  onOpenArtwork: (id: string) => void;
  onCloseArtwork: () => void;
  onStepArtwork: (direction: -1 | 1) => void;
  onTeleport: (id: string) => void;
  onToggleSound: () => void;
  onRestart: () => void;
  /** Пауза на тач-устройствах (на десктопе паузу даёт Esc / pointer lock). */
  onPause: () => void;
}
