export type AnimationPresetId =
  | 'soft-reveal'
  | 'cinematic-zoom'
  | 'impact-word'
  | 'floating-text'
  | 'blur-exit'
  | 'word-crossfade';

export type EasingName = 'easeOutCubic' | 'easeOutQuint' | 'easeInOutSine' | 'easeOutExpo';

export type PresetTimingConfig = {
  entryDuration: number;
  exitDuration: number;
  blurAmount: number;
  scaleRange: [number, number];
  opacityRange: [number, number];
  easing: EasingName;
};

export const ANIMATION_PRESETS: Record<AnimationPresetId, PresetTimingConfig> = {
  'soft-reveal': {
    entryDuration: 750,
    exitDuration: 650,
    blurAmount: 14,
    scaleRange: [0.96, 1],
    opacityRange: [0, 1],
    easing: 'easeOutCubic'
  },
  'cinematic-zoom': {
    entryDuration: 1100,
    exitDuration: 750,
    blurAmount: 18,
    scaleRange: [0.72, 1.04],
    opacityRange: [0, 1],
    easing: 'easeOutQuint'
  },
  'impact-word': {
    entryDuration: 420,
    exitDuration: 600,
    blurAmount: 22,
    scaleRange: [0.65, 1],
    opacityRange: [0, 1],
    easing: 'easeOutExpo'
  },
  'floating-text': {
    entryDuration: 900,
    exitDuration: 850,
    blurAmount: 10,
    scaleRange: [0.98, 1.02],
    opacityRange: [0, 0.96],
    easing: 'easeInOutSine'
  },
  'blur-exit': {
    entryDuration: 600,
    exitDuration: 800,
    blurAmount: 24,
    scaleRange: [0.95, 1],
    opacityRange: [0, 1],
    easing: 'easeOutCubic'
  },
  'word-crossfade': {
    entryDuration: 650,
    exitDuration: 650,
    blurAmount: 12,
    scaleRange: [0.92, 1.01],
    opacityRange: [0, 1],
    easing: 'easeOutCubic'
  }
};

export function applyEasing(t: number, easing: EasingName): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeOutCubic':
      return 1 - Math.pow(1 - x, 3);
    case 'easeOutQuint':
      return 1 - Math.pow(1 - x, 5);
    case 'easeInOutSine':
      return -(Math.cos(Math.PI * x) - 1) / 2;
    case 'easeOutExpo':
      return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  }
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
