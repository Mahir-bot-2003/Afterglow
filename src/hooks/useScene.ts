import { useEffect, useState } from 'react';
import { SCENE_LENGTH_MS, sceneIndexAt, sceneProgressAt } from '../shared/scene';

/**
 * Aligns updates to scene boundaries shared across all display windows.
 */
export function useScene(sceneEpoch: number, offset = 0): { scene: number; now: number; progress: number } {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timer: number | undefined;
    let cancelled = false;

    const schedule = () => {
      if (cancelled) return;
      const current = Date.now();
      setNow(current);
      const elapsed = Math.max(0, current - sceneEpoch);
      const within = elapsed % SCENE_LENGTH_MS;
      const wait = Math.min(SCENE_LENGTH_MS, SCENE_LENGTH_MS - within + 24);
      timer = window.setTimeout(schedule, wait);
    };

    schedule();
    const interval = window.setInterval(() => setNow(Date.now()), 4000);

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [sceneEpoch]);

  return {
    scene: sceneIndexAt(sceneEpoch, now, offset),
    now,
    progress: sceneProgressAt(sceneEpoch, now)
  };
}
