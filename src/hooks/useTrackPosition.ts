import { useEffect, useState } from 'react';
import type { Track } from '../shared/schema';
import { clamp } from '../utils/format';

/** Interpolates playback position between API updates without extra polling. */
export function useTrackPosition(track: Track | null, intervalMs = 500): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!track?.isPlaying) return;
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [track?.isPlaying, track?.id, track?.updatedAt, intervalMs]);

  if (!track) return 0;
  if (!track.isPlaying) return clamp(track.progressMs, 0, track.durationMs || Number.MAX_SAFE_INTEGER);
  const elapsed = Math.max(0, now - track.updatedAt);
  return clamp(track.progressMs + elapsed, 0, track.durationMs || Number.MAX_SAFE_INTEGER);
}
