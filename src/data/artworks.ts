import type { ArtworkDataFile } from '../types';
import data from './artworks.json';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Путь к файлу из public/ с учётом base — чтобы сайт работал и из подпапки (GitHub Pages). */
export function assetUrl(path: string): string {
  return path.startsWith('/') ? `${base}${path}` : path;
}

const raw = data as ArtworkDataFile;

export const galleryData: ArtworkDataFile = {
  ...raw,
  artworks: raw.artworks.map((art) => ({
    ...art,
    image: assetUrl(art.image),
    thumb: assetUrl(art.thumb),
  })),
};

export const artworks = galleryData.artworks;
