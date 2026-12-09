import type { VisualSettings } from '../../shared/schema';

export type MotionProfile = {
  duration: number;
  stagger: number;
  blur: number;
  distance: number;
  amplitude: number;
  sceneDuration: number;
  reduced: boolean;
};

export function motionProfile(settings: VisualSettings, reduced: boolean): MotionProfile {
  if (reduced) {
    return {
      duration: 0.25,
      stagger: 0,
      blur: 0,
      distance: 0,
      amplitude: 0,
      sceneDuration: 0.4,
      reduced: true
    };
  }

  const presets = {
    low: { duration: 1.9, stagger: 0.2, blur: 10, distance: 24, amplitude: 0.5 },
    medium: { duration: 1.25, stagger: 0.11, blur: 18, distance: 36, amplitude: 0.8 },
    high: { duration: 0.92, stagger: 0.065, blur: 28, distance: 54, amplitude: 1.15 }
  } as const;

  const preset = presets[settings.motion];
  const speed = Math.min(2, Math.max(0.5, settings.animationSpeed));

  return {
    duration: preset.duration / speed,
    stagger: preset.stagger / speed,
    blur: preset.blur,
    distance: preset.distance,
    amplitude: preset.amplitude,
    sceneDuration: 1.15 / speed,
    reduced: false
  };
}

export function staggerDelay(profile: MotionProfile, index: number, extra = 0): number {
  return extra + index * profile.stagger;
}
