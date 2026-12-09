import { forwardRef } from 'react';
import type { StageRole } from '../../shared/schema';
import type { TextSegment } from '../timeline/TextTimeline';

type Props = {
  segment: TextSegment;
  role: StageRole;
  textScale: number;
};

/**
 * Renders a single kinetic word segment with GPU-accelerated transforms,
 * blur-to-focus filtering, and subtle readability shadows.
 */
export const WordAnimator = forwardRef<HTMLDivElement, Props>(function WordAnimator({ segment, role, textScale }, ref) {
  // Secondary (landscape) monitor uses a slightly different scale & offset for coordinated dual-monitor depth
  const roleScale = role === 'secondary' ? 0.88 : 1.05;
  const computedSize = `${(segment.fontSize * textScale * roleScale).toFixed(2)}cqmin`;

  return (
    <div
      ref={ref}
      className={`kinetic-word kinetic-word--${segment.emphasis}`}
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        fontSize: computedSize,
        fontWeight: segment.fontWeight,
        fontFamily: "'Sora', 'Inter', 'Manrope', system-ui, sans-serif",
        color: segment.emphasis === 'context' ? 'rgba(255, 244, 236, 0.82)' : '#ffffff',
        textShadow:
          segment.emphasis === 'hero'
            ? '0 12px 48px rgba(0, 0, 0, 0.72), 0 2px 12px rgba(0, 0, 0, 0.55)'
            : '0 6px 24px rgba(0, 0, 0, 0.65)',
        lineHeight: 0.96,
        whiteSpace: 'nowrap',
        userSelect: 'none',
        pointerEvents: 'none',
        willChange: 'transform, opacity, filter',
        opacity: 0,
        transform: 'translate3d(-50%, -50%, 0)'
      }}
    >
      {segment.text}
    </div>
  );
});
