import { useEffect, useRef } from 'react';
import type { StageRole } from '../../shared/schema';
import { evaluateSegmentAtTime, type TextSegment } from '../timeline/TextTimeline';
import { WordAnimator } from './WordAnimator';

type Props = {
  segments: TextSegment[];
  totalDuration: number;
  role: StageRole;
  isPlaying: boolean;
  /** Epoch timestamp (ms) when playback started or resumed, adjusted for seek. */
  startedAt: number;
  /** Current position (ms) when paused. */
  pausedAt: number;
  speed: number;
  textScale: number;
  blurMultiplier: number;
  reducedMotion: boolean;
  loop?: boolean;
};

/**
 * High-performance kinetic typography engine driven by requestAnimationFrame
 * and a shared deterministic timestamp-based timeline.
 */
export function TypographyEngine({
  segments,
  totalDuration,
  role,
  isPlaying,
  startedAt,
  pausedAt,
  speed,
  textScale,
  blurMultiplier,
  reducedMotion,
  loop = true
}: Props) {
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    let rafId = 0;

    const renderFrame = () => {
      const now = Date.now();
      const rawElapsed = isPlaying ? (now - startedAt) * speed : pausedAt;
      const timeMs = loop && totalDuration > 0 ? ((rawElapsed % totalDuration) + totalDuration) % totalDuration : rawElapsed;

      for (const segment of segments) {
        const el = itemRefs.current.get(segment.id);
        if (!el) continue;

        const evaluated = evaluateSegmentAtTime(segment, timeMs, reducedMotion);
        if (!evaluated.active || evaluated.opacity <= 0.005) {
          el.style.opacity = '0';
          continue;
        }

        // Apply distinct dual-monitor composition offsets
        const roleXOffset = role === 'secondary' ? 8 : 0;
        const roleYOffset = role === 'secondary' ? 6 : 0;
        const tx = evaluated.x + roleXOffset;
        const ty = evaluated.y + roleYOffset;
        const blurPx = Math.max(0, evaluated.blur * blurMultiplier);

        el.style.opacity = evaluated.opacity.toFixed(3);
        el.style.transform = `translate3d(calc(-50% + ${tx}cqw), calc(-50% + ${ty}cqh), 0) scale(${evaluated.scale.toFixed(4)}) rotate(${evaluated.rotation}deg)`;
        el.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
        el.style.letterSpacing = `${evaluated.letterSpacing}em`;
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [segments, totalDuration, role, isPlaying, startedAt, pausedAt, speed, blurMultiplier, reducedMotion, loop]);

  return (
    <div
      className={`typography-engine typography-engine--${role}`}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        pointerEvents: 'none'
      }}
    >
      {segments.map((segment) => (
        <WordAnimator
          key={segment.id}
          segment={segment}
          role={role}
          textScale={textScale}
          ref={(node) => {
            if (node) itemRefs.current.set(segment.id, node);
            else itemRefs.current.delete(segment.id);
          }}
        />
      ))}
    </div>
  );
}
