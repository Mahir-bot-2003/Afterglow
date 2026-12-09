import { useEffect, useState } from 'react';

type PaletteResult = {
  colors: string[];
  ready: boolean;
};

const cache = new Map<string, string[]>();

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Best-effort palette extraction from Spotify artwork. The CSS fallback is
 * always available, and a tainted canvas never breaks the scene.
 */
async function extract(url: string): Promise<string[]> {
  const cached = cache.get(url);
  if (cached) return cached;

  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.decoding = 'async';
  image.src = url;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = 36;
  canvas.height = 36;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(image, 0, 0, 36, 36);
  const data = context.getImageData(0, 0, 36, 36).data;

  const buckets: { r: number; g: number; b: number; score: number }[] = [];
  for (let index = 0; index < data.length; index += 16) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    const value = max / 255;
    if (value < 0.12 || value > 0.98) continue;
    const score = saturation * 0.72 + value * 0.28;
    buckets.push({ r, g, b, score });
  }

  buckets.sort((a, b) => b.score - a.score);
  const chosen: { r: number; g: number; b: number }[] = [];
  for (const bucket of buckets) {
    if (chosen.length >= 3) break;
    const farEnough = chosen.every((entry) => {
      const distance =
        Math.abs(entry.r - bucket.r) + Math.abs(entry.g - bucket.g) + Math.abs(entry.b - bucket.b);
      return distance > 70;
    });
    if (farEnough) chosen.push(bucket);
  }

  const colors = chosen.map((entry) => toHex(entry.r, entry.g, entry.b));
  if (colors.length > 0) cache.set(url, colors);
  return colors;
}

export function useArtworkPalette(url: string | null): PaletteResult {
  const [state, setState] = useState<PaletteResult>(() => ({
    colors: url ? (cache.get(url) ?? []) : [],
    ready: url ? cache.has(url) : true
  }));

  useEffect(() => {
    if (!url) {
      setState({ colors: [], ready: true });
      return;
    }
    if (cache.has(url)) {
      setState({ colors: cache.get(url) ?? [], ready: true });
      return;
    }
    let cancelled = false;
    extract(url)
      .then((colors) => {
        if (!cancelled) setState({ colors, ready: true });
      })
      .catch(() => {
        if (!cancelled) setState({ colors: [], ready: true });
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return state;
}
