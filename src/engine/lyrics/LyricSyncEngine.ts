import type { LyricsLine } from '../../shared/schema';

export type LyricSyncFrame = {
  activeIndex: number;
  positionInLine: number; // 0.0 to 1.0
  beatProgress: number; // 0.0 to 1.0
};

/**
 * Maps current playback position (ms) to the active lyric line,
 * normalized PositionInLine (0..1), and BeatProgress (0..1).
 */
export function computeLyricSyncFrame(lines: LyricsLine[], positionMs: number, bpm = 112): LyricSyncFrame {
  const beatMs = 60_000 / Math.max(40, bpm);
  const beatProgress = ((positionMs % beatMs) + beatMs) % beatMs / beatMs;

  if (lines.length === 0) {
    return { activeIndex: -1, positionInLine: 0, beatProgress };
  }

  let activeIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    const lineStart = lines[i].startMs ?? i * 3000;
    if (lineStart <= positionMs) {
      activeIndex = i;
    } else {
      break;
    }
  }

  const current = lines[activeIndex];
  const next = lines[activeIndex + 1];
  const start = current.startMs ?? activeIndex * 3000;
  const end = current.endMs ?? (next ? (next.startMs ?? start + 4000) : start + 4000);
  const span = Math.max(250, end - start);
  const positionInLine = Math.max(0, Math.min(1, (positionMs - start) / span));

  return {
    activeIndex,
    positionInLine,
    beatProgress
  };
}
