import type { Track } from './schema';

export const SCENE_LENGTH_MS = 19_000;
export const SCENE_COUNT = 4;

/**
 * Timestamp-based scene coordination. Both display windows receive the same
 * `sceneEpoch` from the main process, so they derive an identical scene
 * without running independent timers.
 */
export function sceneIndexAt(sceneEpoch: number, now: number, offset = 0): number {
  const elapsed = Math.max(0, now - sceneEpoch);
  const raw = Math.floor(elapsed / SCENE_LENGTH_MS) + offset;
  const wrapped = ((raw % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT;
  return wrapped;
}

export function sceneProgressAt(sceneEpoch: number, now: number): number {
  const elapsed = Math.max(0, now - sceneEpoch);
  return (elapsed % SCENE_LENGTH_MS) / SCENE_LENGTH_MS;
}

export function scenePhaseAt(sceneEpoch: number, now: number, scene: number): number {
  const elapsed = Math.max(0, now - sceneEpoch);
  return Math.max(0, elapsed - scene * SCENE_LENGTH_MS);
}

/** Identity used to reset the directorial timeline when the song changes. */
export function trackIdentity(track: Track | null): string {
  if (!track) return 'none';
  return `${track.id}:${track.isEpisode ? 'episode' : 'track'}`;
}

export function sceneLabelFor(
  mode: string,
  scene: number,
  track: Track | null
): { eyebrow: string; kind: 'title' | 'artist' | 'verse' | 'clock' } {
  if (!track) {
    if (scene === 0) return { eyebrow: 'AFTERGLOW', kind: 'clock' };
    return { eyebrow: 'AFTERGLOW VERSE · ORIGINAL', kind: 'verse' };
  }
  if (mode === 'lyrics') {
    return { eyebrow: 'AFTERGLOW TEXT', kind: 'verse' };
  }
  switch (scene) {
    case 0:
      return { eyebrow: 'NOW PLAYING', kind: 'title' };
    case 1:
      return { eyebrow: 'THE ARTIST', kind: 'artist' };
    case 2:
      return { eyebrow: 'AFTERGLOW VERSE · ORIGINAL', kind: 'verse' };
    default:
      return { eyebrow: 'LOCAL TIME', kind: 'clock' };
  }
}

export function formatClock(date: Date, use24h: boolean): { time: string; seconds: string; meridiem: string } {
  const hours24 = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');
  if (use24h) {
    return { time: `${hours24.toString().padStart(2, '0')}:${minutes}`, seconds, meridiem: '' };
  }
  const meridiem = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return { time: `${hours12}:${minutes}`, seconds, meridiem };
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
