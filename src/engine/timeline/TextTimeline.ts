import { ANIMATION_PRESETS, applyEasing, lerp, type AnimationPresetId } from '../animation/AnimationPresets';

export type WordEmphasis = 'hero' | 'support' | 'context';

export type SegmentPosition = {
  /** Normalized X offset in percentage (-40 to 40) from center. */
  x: number;
  /** Normalized Y offset in percentage (-40 to 40) from center. */
  y: number;
};

export type TextSegment = {
  id: string;
  text: string;
  startTime: number;
  duration: number;
  position: SegmentPosition;
  fontSize: number; // in vw/vmin units, e.g. 12 = 12vmin
  fontWeight: number;
  preset: AnimationPresetId;
  entryDuration: number;
  exitDuration: number;
  blurAmount: number;
  scaleRange: [number, number];
  opacityRange: [number, number];
  letterSpacing?: number; // em
  rotation?: number; // deg
  emphasis: WordEmphasis;
};

export type EvaluatedSegment = {
  segment: TextSegment;
  active: boolean;
  opacity: number;
  scale: number;
  blur: number;
  x: number;
  y: number;
  letterSpacing: number;
  rotation: number;
  progress: number;
};

export function evaluateSegmentAtTime(segment: TextSegment, timeMs: number, reducedMotion = false): EvaluatedSegment {
  const localTime = timeMs - segment.startTime;
  const endTime = segment.duration;

  if (localTime < 0 || localTime > endTime) {
    return {
      segment,
      active: false,
      opacity: 0,
      scale: segment.scaleRange[0],
      blur: segment.blurAmount,
      x: segment.position.x,
      y: segment.position.y,
      letterSpacing: segment.letterSpacing ?? 0,
      rotation: segment.rotation ?? 0,
      progress: localTime < 0 ? 0 : 1
    };
  }

  if (reducedMotion) {
    return {
      segment,
      active: true,
      opacity: segment.opacityRange[1],
      scale: 1,
      blur: 0,
      x: segment.position.x,
      y: segment.position.y,
      letterSpacing: segment.letterSpacing ?? 0,
      rotation: 0,
      progress: localTime / Math.max(1, endTime)
    };
  }

  const presetCfg = ANIMATION_PRESETS[segment.preset];
  const entryDur = Math.min(segment.entryDuration, endTime * 0.55);
  const exitDur = Math.min(segment.exitDuration, endTime * 0.45);
  const exitStart = Math.max(entryDur, endTime - exitDur);

  const progress = localTime / Math.max(1, endTime);
  let opacity = segment.opacityRange[1];
  let scale = segment.scaleRange[1];
  let blur = 0;
  let yOffset = 0;

  if (localTime < entryDur) {
    const t = applyEasing(localTime / Math.max(1, entryDur), presetCfg.easing);
    opacity = lerp(segment.opacityRange[0], segment.opacityRange[1], t);
    scale = lerp(segment.scaleRange[0], segment.scaleRange[1], t);
    blur = lerp(segment.blurAmount, 0, t);
    if (segment.preset === 'soft-reveal' || segment.preset === 'floating-text') {
      yOffset = lerp(18, 0, t);
    }
  } else if (localTime > exitStart) {
    const t = applyEasing((localTime - exitStart) / Math.max(1, exitDur), 'easeOutCubic');
    opacity = lerp(segment.opacityRange[1], 0, t);
    if (segment.preset === 'blur-exit') {
      scale = lerp(segment.scaleRange[1], segment.scaleRange[0] * 0.88, t);
      blur = lerp(0, segment.blurAmount * 1.25, t);
    } else if (segment.preset === 'cinematic-zoom') {
      scale = lerp(segment.scaleRange[1], segment.scaleRange[1] * 1.08, t);
      blur = lerp(0, segment.blurAmount * 0.65, t);
    } else {
      scale = lerp(segment.scaleRange[1], segment.scaleRange[1] * 0.96, t);
      blur = lerp(0, segment.blurAmount * 0.7, t);
    }
  } else if (segment.preset === 'floating-text') {
    const midT = (localTime - entryDur) / Math.max(1, exitStart - entryDur);
    yOffset = Math.sin(midT * Math.PI) * -6;
  }

  return {
    segment,
    active: true,
    opacity,
    scale,
    blur,
    x: segment.position.x,
    y: segment.position.y + yOffset * 0.15,
    letterSpacing: segment.letterSpacing ?? 0,
    rotation: segment.rotation ?? 0,
    progress
  };
}

const DEFAULT_PHRASES = [
  'His yeah',
  'feel the afterglow',
  'slowly into focus',
  'burn in the dark',
  'every word remains'
];

const HERO_PRESETS: AnimationPresetId[] = ['impact-word', 'cinematic-zoom', 'word-crossfade'];
const SUPPORT_PRESETS: AnimationPresetId[] = ['soft-reveal', 'floating-text', 'blur-exit'];

/**
 * Deterministically converts any text string into a kinetic timeline of overlapping
 * word segments with varied hierarchy (context, support, hero) and presets.
 */
export function buildTimelineFromText(rawText: string): { segments: TextSegment[]; totalDuration: number } {
  const cleaned = rawText.trim() || DEFAULT_PHRASES.join('\n');
  const lines = cleaned
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const segments: TextSegment[] = [];
  let cursorMs = 200;

  lines.forEach((line, lineIdx) => {
    const words = line.split(/\s+/).filter(Boolean);
    if (words.length === 0) return;

    words.forEach((word, wordIdx) => {
      const isLastInLine = wordIdx === words.length - 1;
      const isLongHero = word.length >= 4 && (isLastInLine || wordIdx % 3 === 1);
      const emphasis: WordEmphasis = isLastInLine || isLongHero ? 'hero' : word.length <= 3 ? 'context' : 'support';

      const preset: AnimationPresetId =
        emphasis === 'hero'
          ? HERO_PRESETS[(lineIdx + wordIdx) % HERO_PRESETS.length]
          : SUPPORT_PRESETS[(lineIdx + wordIdx) % SUPPORT_PRESETS.length];

      const cfg = ANIMATION_PRESETS[preset];
      const duration = emphasis === 'hero' ? 2400 : 1850;
      const fontSize = emphasis === 'hero' ? 16 : emphasis === 'support' ? 8.5 : 5.2;
      const fontWeight = emphasis === 'hero' ? 800 : emphasis === 'support' ? 600 : 400;

      // Position context words slightly above hero words, matching the reference composition
      const yPos = emphasis === 'context' ? -14 : emphasis === 'support' ? -4 : 6;
      const xPos = emphasis === 'hero' ? 0 : ((wordIdx % 3) - 1) * 6;

      segments.push({
        id: `seg-${lineIdx}-${wordIdx}`,
        text: word,
        startTime: cursorMs,
        duration,
        position: { x: xPos, y: yPos },
        fontSize,
        fontWeight,
        preset,
        entryDuration: cfg.entryDuration,
        exitDuration: cfg.exitDuration,
        blurAmount: cfg.blurAmount,
        scaleRange: cfg.scaleRange,
        opacityRange: emphasis === 'context' ? [0, 0.78] : cfg.opacityRange,
        letterSpacing: emphasis === 'hero' ? -0.03 : 0.02,
        rotation: 0,
        emphasis
      });

      // Overlap words for fluid cinematic flow
      cursorMs += emphasis === 'hero' ? 1450 : 650;
    });

    cursorMs += 450;
  });

  return {
    segments,
    totalDuration: Math.max(3000, cursorMs + 900)
  };
}
