import { useCallback, useEffect, useRef, useState } from 'react';

/** Shows the stage HUD on pointer movement, then lets it dissolve. */
export function useStageHud(enabled: boolean, timeoutMs = 3400) {
  const [visible, setVisible] = useState(enabled);
  const timerRef = useRef<number | null>(null);

  const reveal = useCallback(() => {
    if (!enabled) return;
    setVisible(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setVisible(false), timeoutMs);
  }, [enabled, timeoutMs]);

  const hide = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    reveal();
    const onMove = () => reveal();
    const onKey = () => reveal();
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKey);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [enabled, reveal]);

  return { visible, reveal, hide };
}
