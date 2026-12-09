import { AnimatePresence, motion } from 'framer-motion';
import type { Theme } from '../themes/themes';
import { hashString } from '../content/verses';
import type { MotionProfile } from '../engine/animation/motion';

type Props = {
  seed: string;
  theme: Theme;
  className?: string;
  animated?: boolean;
  variant?: 'square' | 'wide';
};

/** Original procedural artwork — no third-party album assets. */
export function OriginalArtwork({ seed, theme, className, animated = true, variant = 'square' }: Props) {
  const hash = hashString(seed || 'afterglow');
  const rotation = (hash % 40) - 20;
  const ringLeft = 12 + (hash % 42);
  const ringTop = 8 + ((hash >> 3) % 46);
  const discLeft = 30 + ((hash >> 5) % 48);
  const discTop = 26 + ((hash >> 7) % 52);
  const discSize = 34 + ((hash >> 9) % 30);
  const angle = hash % 360;
  const palette = [theme.atmosphere[0], theme.atmosphere[1], theme.atmosphere[3], theme.accent];

  return (
    <div
      className={`original-art ${variant === 'wide' ? 'original-art--wide' : ''} ${animated ? '' : 'original-art--still'} ${className ?? ''}`}
      style={{
        ['--art-a' as string]: palette[0],
        ['--art-b' as string]: palette[1],
        ['--art-c' as string]: palette[2],
        ['--art-d' as string]: palette[3],
        ['--art-angle' as string]: `${angle}deg`,
        ['--art-rotate' as string]: `${rotation}deg`
      }}
      aria-hidden="true"
    >
      <div className="original-art__wash" />
      <div
        className="original-art__disc"
        style={{ left: `${discLeft}%`, top: `${discTop}%`, width: `${discSize}%` }}
      />
      <div
        className="original-art__ring"
        style={{ left: `${ringLeft}%`, top: `${ringTop}%`, transform: `rotate(${rotation}deg)` }}
      />
      <div className="original-art__hairline" />
      <div className="original-art__mark">
        <span>AFTERGLOW</span>
        <span>STUDY {String((hash % 89) + 10).padStart(2, '0')}</span>
      </div>
      <div className="original-art__grain" />
    </div>
  );
}

type FrameProps = {
  artworkUrl: string | null;
  seed: string;
  theme: Theme;
  profile: MotionProfile;
  className?: string;
  animated?: boolean;
  alt?: string;
};

/** Crossfades artwork without layout shift. */
export function ArtworkFrame({ artworkUrl, seed, theme, profile, className, animated = true, alt = 'Album artwork' }: FrameProps) {
  return (
    <div className={`artwork-frame ${className ?? ''}`}>
      <AnimatePresence initial={false} mode="sync">
        {artworkUrl ? (
          <motion.img
            key={artworkUrl}
            className="artwork-frame__image"
            src={artworkUrl}
            alt={alt}
            draggable={false}
            initial={{ opacity: 0, scale: 1.06, filter: `blur(${profile.reduced ? 0 : 22}px)` }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.985, filter: `blur(${profile.reduced ? 0 : 14}px)` }}
            transition={{ duration: profile.reduced ? 0.2 : profile.sceneDuration * 1.15, ease: [0.22, 1, 0.36, 1] }}
          />
        ) : (
          <motion.div
            key={`original-${seed}`}
            className="artwork-frame__original"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: profile.reduced ? 0.2 : profile.sceneDuration }}
          >
            <OriginalArtwork seed={seed} theme={theme} animated={animated} />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="artwork-frame__sheen" />
      <div className="artwork-frame__edge" />
    </div>
  );
}
